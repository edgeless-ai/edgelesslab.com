"""Bounded real interruption/resume witness for the link auditor (not a poller)."""
import json
from pathlib import Path
import subprocess
import sys
import time


def main():
    root, state, report, evidence = map(Path, sys.argv[1:])
    if state.exists():
        raise SystemExit('use a fresh state path for the interruption witness')
    command = [sys.executable, str(Path(__file__).with_name('decay.py')), '--root', str(root),
               '--check-links', '--max-links', '100', '--per-host-budget', '25',
               '--min-delay', '0.25', '--link-state', str(state), '--report', str(report)]
    run = subprocess.Popen(command, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    checkpoint = {}
    deadline = time.monotonic() + 180
    while time.monotonic() < deadline and run.poll() is None:
        if state.exists():
            checkpoint = json.loads(state.read_text()).get('results', {})
            if len(checkpoint) >= 3:
                break
        time.sleep(0.1)
    if len(checkpoint) < 3:
        run.terminate()
        _, error = run.communicate(timeout=10)
        raise SystemExit('failed to reach three checkpoints: ' + error)
    run.kill()  # real SIGKILL mid-run, not a graceful successful exit
    _, error = run.communicate(timeout=10)
    saved = json.loads(state.read_text())['results']
    witness = {'command': command, 'interrupted_returncode': run.returncode,
               'checkpoint_urls': sorted(saved), 'checkpoint_count': len(saved)}
    resumed = subprocess.run(command, capture_output=True, text=True, timeout=1800)
    witness['resumed_returncode'] = resumed.returncode
    if resumed.returncode:
        witness['resume_error'] = resumed.stderr
    else:
        witness['resume_summary'] = json.loads(resumed.stdout)
        final = json.loads(state.read_text())['results']
        witness['prior_results_unchanged'] = all(final.get(u) == row for u, row in saved.items())
        witness['completed_after_resume'] = len(final)
    evidence.parent.mkdir(parents=True, exist_ok=True)
    evidence.write_text(json.dumps(witness, indent=2) + '\n')
    print(json.dumps(witness, indent=2))
    return resumed.returncode


if __name__ == '__main__':
    raise SystemExit(main())
