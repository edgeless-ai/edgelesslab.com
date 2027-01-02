#!/usr/bin/env python3
"""Serialize the complete local build lifecycle across checkouts on this Mac.

flock is kernel-owned: never unlink the lock file (that would split the queue).
The pipeline shell inherits the lock descriptor, so even SIGKILL of this runner
cannot unlock a still-running build. Normal cancellation terminates its process
group and waits for it before releasing the lock. CI keeps the original pipeline.
"""
from __future__ import annotations

import fcntl
import os
from pathlib import Path
import signal
import stat
import subprocess
import sys

LOCK_PATH = Path("/Users/Shared/edgelesslab-build.lock") if sys.platform == "darwin" else Path("/var/tmp/edgelesslab-build.lock")


def acquire_lock(path: Path = LOCK_PATH) -> int:
    # O_NOFOLLOW and the regular-file check fail closed on unsafe lock paths.
    fd = os.open(path, os.O_CREAT | os.O_RDONLY | os.O_NOFOLLOW, 0o666)
    try:
        if not stat.S_ISREG(os.fstat(fd).st_mode):
            raise RuntimeError(f"Build lock is not a regular file: {path}")
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print(f"[build] Waiting for another edgelesslab.com build: {path}", flush=True)
            fcntl.flock(fd, fcntl.LOCK_EX)
        return fd
    except BaseException:
        os.close(fd)
        raise


def run_build(root: Path, args: list[str], lock_path: Path = LOCK_PATH) -> int:
    fd = None if os.environ.get("CI") else acquire_lock(lock_path)
    if fd is not None:
        print(f"[build] Lock acquired for {root} (runner PID {os.getpid()})", flush=True)
    child = None
    cancelled = None

    def cancel(signum, _frame):
        nonlocal cancelled
        cancelled = signum
        if child is not None:
            try:
                os.killpg(child.pid, signal.SIGTERM)
            except (ProcessLookupError, PermissionError):
                pass

    previous = {sig: signal.signal(sig, cancel) for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP)}
    try:
        if cancelled:
            return 128 + cancelled
        # Pass arguments only to Next's existing core pipeline, not prepare/finish.
        # The shell keeps the inherited descriptor until all three stages finish.
        command = 'npm run build:prepare && npm run build:core -- "$@" && npm run build:finish'
        child = subprocess.Popen(["/bin/sh", "-c", command, "build", *args], cwd=root,
                                 start_new_session=True, pass_fds=() if fd is None else (fd,))
        if cancelled:
            cancel(cancelled, None)
        while True:
            try:
                code = child.wait(timeout=0.2)
                break
            except subprocess.TimeoutExpired:
                if cancelled:
                    try:
                        code = child.wait(timeout=10)
                    except subprocess.TimeoutExpired:
                        try:
                            os.killpg(child.pid, signal.SIGKILL)
                        except (ProcessLookupError, PermissionError):
                            # macOS can report EPERM for a zombie-only group.
                            pass
                        code = child.wait()
                    break
        if cancelled:
            # The shell may exit before its workers; stop the entire group before
            # dropping our copy of the lock. This also covers stubborn children.
            try:
                os.killpg(child.pid, signal.SIGKILL)
            except (ProcessLookupError, PermissionError):
                pass
        return 128 + cancelled if cancelled else (128 - code if code < 0 else code)
    finally:
        for sig, handler in previous.items():
            signal.signal(sig, handler)
        if fd is not None:
            os.close(fd)


if __name__ == "__main__":
    sys.exit(run_build(Path(__file__).resolve().parents[1], sys.argv[1:]))
