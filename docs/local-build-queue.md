# Local site build queue

`npm run build` takes a kernel `flock` on
`/Users/Shared/edgelesslab-build.lock` on macOS (all users/checkouts use the
same inode). Other Unix development hosts use `/var/tmp/edgelesslab-build.lock`.
The lock is outside the checkout, does not use `TMPDIR`, and is never deleted.
A queued build prints one waiting line, then blocks without polling.
Stale file contents do not matter: the kernel owns and releases the lock.

The lock covers **prepare, tests, Next, static-export postprocessing, and
Pagefind**, not just page generation. The old npm prebuild/postbuild hooks are
named `build:prepare`/`build:finish` so npm cannot run them outside the lock.
`build:core` retains the original test/Next command unchanged. Extra arguments,
including `npm run build -- --webpack`, go only to that core command.

`SIGTERM`, `SIGINT`, or `SIGHUP` of the Python runner cancels its whole build
process group before unlocking. Its pipeline shell also inherits the descriptor:
`SIGKILL` of just the runner cannot unlock an orphaned, still-active pipeline.
That pipeline retains the lock until it exits; there is no stale lock to remove.
Use graceful cancellation when you want the entire build to stop immediately.
Do **not** unlink a seemingly stale lock file; that creates two independent
queues. Direct `next build` or the internal stage commands bypass the wrapper;
use `npm run build` for local builds, including reviewer baseline builds.
This does not serialize separate browser-test commands.

When `CI` is nonempty, the wrapper skips locking and Next retains its existing
worker policy. Otherwise Next's `experimental.cpus: 3` caps page-generation
worker processes (not every Rust/Node thread). No dependency changes are needed:
Python 3 stdlib `fcntl` is available on the Mac and Ubuntu CI runners already
used by this project.

## Next 16.3 setting verification

The installed `next@16.3.0` includes documentation at
`node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/staticGeneration.md`.
It distinguishes **pages per worker** (`staticGenerationMaxConcurrency`) from
worker count. That page does not document `cpus`, so the supported count option
was additionally checked against this installed version's `ExperimentalConfig`
in `dist/server/config-shared.d.ts` (`cpus?: number`) and `getNumberOfWorkers`
in `dist/build/index.js`: a nondefault `experimental.cpus` takes precedence.
The full build log is the final runtime check for three page workers.

## Regression tests

Run `npm run test:local-build`. The bounded Python tests use lightweight npm
stage fixtures, not full builds. They cover complete-lifecycle serialization,
termination, SIGKILL descriptor inheritance, CI bypass, failure exit codes,
stale files, and fail-closed symlink handling. Node tests load the real Next
config for local/CI values and check the complete npm lifecycle wiring.

Task t_2a31f314 separately records real builds from two Git worktrees, timings,
subprocess counts, page hashes, and the normal site test results. In the tested
current main (`d848f9d67e9bf31c3274400eeb7a8c3e48c9f9fe`) the unmodified build
started `content_dates.py` **zero** times; it is used by the separate AEO audit,
not the page renderer. Accordingly no date-cache/content changes were necessary.
Future content-date wiring should preserve this zero-per-page process budget.
