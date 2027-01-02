"""Bounded lock regression tests; fake npm stages, no Next/browser builds."""
import importlib.util
import json
import os
from pathlib import Path
import select
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from unittest import mock

SCRIPT = Path(__file__).with_name("local-build.py")
spec = importlib.util.spec_from_file_location("local_build", SCRIPT)
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)


class LocalBuildTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="build-lock-", dir=os.environ.get("TMPDIR"))
        self.root = Path(self.temp.name)
        self.lock = self.root / "build.lock"
        self.events = self.root / "events.jsonl"
        self.children = []
        self.env = {**os.environ, "PATH": f"{self.root}:{os.environ['PATH']}", "EVENTS": str(self.events)}
        self.env.pop("CI", None)
        npm = self.root / "npm"
        npm.write_text(f'#!{sys.executable}\n' + '''import json, os, sys, time
with open(os.environ['EVENTS'], 'a') as f:
    f.write(json.dumps({'id': os.environ['LABEL'], 'stage': sys.argv[2], 'args': sys.argv[3:], 'time': time.monotonic()}) + '\\n')
if sys.argv[2] == 'build:core':
    while os.environ.get('RELEASE') and not os.path.exists(os.environ['RELEASE']):
        time.sleep(.02)
    time.sleep(float(os.environ.get('DELAY', '0.1')))
    sys.exit(int(os.environ.get('FAIL', '0')))
''')
        npm.chmod(0o755)
        self.launcher = self.root / "launch.py"
        self.launcher.write_text(f'''import importlib.util, pathlib, sys
spec = importlib.util.spec_from_file_location('build', {str(SCRIPT)!r})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
sys.exit(m.run_build(pathlib.Path(sys.argv[1]), sys.argv[3:], pathlib.Path(sys.argv[2])))
''')

    def tearDown(self):
        for proc in self.children:
            if proc.poll() is None:
                proc.terminate()
            try:
                proc.communicate(timeout=15)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.communicate(timeout=5)
        self.temp.cleanup()

    def start(self, label, **env):
        root = self.root / label
        root.mkdir()
        proc = subprocess.Popen([sys.executable, str(self.launcher), str(root), str(self.lock), '--webpack'],
                                env={**self.env, 'LABEL': label, **env}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        self.children.append(proc)
        return proc

    def records(self):
        return [json.loads(line) for line in self.events.read_text().splitlines()] if self.events.exists() else []

    def wait_stage(self, label, stage):
        until = time.monotonic() + 10
        while time.monotonic() < until:
            if any(e['id'] == label and e['stage'] == stage for e in self.records()):
                return
            time.sleep(.02)
        self.fail(f'{label} did not reach {stage}')

    def test_serializes_complete_lifecycle_between_checkouts(self):
        release = self.root / 'release'
        first = self.start('a', RELEASE=str(release))
        self.wait_stage('a', 'build:core')
        second = self.start('b')
        try:
            ready, _, _ = select.select([second.stdout], [], [], 10)
            self.assertTrue(ready, 'waiter did not report contention')
            waiting = second.stdout.readline()
            self.assertIn('[build] Waiting', waiting)
        finally:
            release.touch()
        self.assertEqual(first.wait(timeout=10), 0)
        output, _ = second.communicate(timeout=10)
        self.assertEqual(second.returncode, 0, output)
        self.assertEqual((waiting + output).count('[build] Waiting'), 1)
        rows = self.records()
        self.assertEqual([(r['id'], r['stage']) for r in rows], [(x, y) for x in ['a', 'b'] for y in ['build:prepare', 'build:core', 'build:finish']])
        self.assertEqual(rows[1]['args'], ['--', '--webpack'])

    def test_termination_releases_lock_and_stops_pipeline(self):
        first = self.start('a', DELAY='30')
        self.wait_stage('a', 'build:core')
        second = self.start('b')
        time.sleep(.2)
        first.send_signal(signal.SIGTERM)
        self.assertEqual(first.wait(timeout=15), 143)
        output, _ = second.communicate(timeout=10)
        self.assertEqual(second.returncode, 0, output)
        self.assertNotIn(('a', 'build:finish'), [(r['id'], r['stage']) for r in self.records()])

    def test_sigkill_runner_cannot_unlock_active_pipeline(self):
        release = self.root / 'release'
        first = self.start('a', RELEASE=str(release))
        self.wait_stage('a', 'build:core')
        first.kill()
        first.wait(timeout=5)
        second = self.start('b')
        try:
            ready, _, _ = select.select([second.stdout], [], [], 10)
            self.assertTrue(ready, 'waiter did not report contention')
            waiting = second.stdout.readline()
            self.assertIn('[build] Waiting', waiting)
        finally:
            release.touch()
        output, _ = second.communicate(timeout=10)
        self.assertEqual(second.returncode, 0, output)
        self.assertEqual((waiting + output).count('[build] Waiting'), 1)
        self.assertEqual([r['id'] for r in self.records()], ['a', 'a', 'a', 'b', 'b', 'b'])

    def test_permission_error_during_cancellation_returns_signal_status(self):
        # macOS returns EPERM for process groups containing only zombies.
        # Inject it separately at forwarding, timeout escalation and final cleanup.
        for failing_call in (1, 2, 3):
            with self.subTest(killpg_call=failing_call):
                handlers = {}
                child = mock.Mock(pid=12345)
                waits = 0

                def install_handler(sig, handler):
                    handlers[sig] = handler
                    return signal.SIG_DFL

                def wait(timeout=None):
                    nonlocal waits
                    waits += 1
                    if waits == 1:
                        handlers[signal.SIGTERM](signal.SIGTERM, None)
                        raise subprocess.TimeoutExpired('fixture', timeout)
                    if waits == 2:
                        raise subprocess.TimeoutExpired('fixture', timeout)
                    return -signal.SIGTERM

                child.wait.side_effect = wait
                failures = [None, None, None]
                failures[failing_call - 1] = PermissionError('zombie-only process group')
                fd = build.acquire_lock(self.lock)
                with mock.patch.object(build, 'acquire_lock', return_value=fd), \
                     mock.patch.dict(os.environ, {'CI': ''}), \
                     mock.patch.object(build.signal, 'signal', side_effect=install_handler), \
                     mock.patch.object(build.subprocess, 'Popen', return_value=child), \
                     mock.patch.object(build.os, 'killpg', side_effect=failures) as killpg:
                    self.assertEqual(build.run_build(self.root, [], self.lock), 143)
                self.assertEqual(killpg.call_args_list, [
                    mock.call(child.pid, signal.SIGTERM),
                    mock.call(child.pid, signal.SIGKILL),
                    mock.call(child.pid, signal.SIGKILL),
                ])
                with self.assertRaises(OSError):
                    os.fstat(fd)
                # The closed descriptor must also have released the queue lock.
                fd = build.acquire_lock(self.lock)
                os.close(fd)

    def test_ci_does_not_touch_lock(self):
        fd = build.acquire_lock(self.lock)
        try:
            proc = self.start('ci', CI='true')
            output, _ = proc.communicate(timeout=10)
            self.assertEqual(proc.returncode, 0, output)
            self.assertNotIn('[build] Waiting', output)
        finally:
            os.close(fd)

    def test_failure_skips_finish_and_releases_lock(self):
        first = self.start('a', FAIL='7')
        self.assertEqual(first.wait(timeout=10), 7)
        second = self.start('b')
        self.assertEqual(second.wait(timeout=10), 0)
        self.assertEqual([r['stage'] for r in self.records() if r['id'] == 'a'], ['build:prepare', 'build:core'])

    def test_stale_file_is_harmless_and_symlink_fails_closed(self):
        self.lock.write_text('old owner died')
        fd = build.acquire_lock(self.lock)
        os.close(fd)
        link = self.root / 'symlink.lock'
        link.symlink_to(self.lock)
        with self.assertRaises(OSError):
            build.acquire_lock(link)


if __name__ == '__main__':
    unittest.main()
