# Crumb Run phone balance

Chill widens the crumb pickup radius from 2.4 to 4.5 world units. The halo around each crumb shows how close the ant needs to get. A player can turn back toward the trail sooner, spending less time exposed to the hunter. On the same 300 courses, that cut the casual bot's shot losses from 183 to 141. The patient bot won 72 more courses and the idle control never escaped.

The title screen defaults to Chill on a first visit, stores the selected difficulty locally, and shows it on the HUD during play and replay.

## Before

| Mode | Bot | Wins / 300 | Win rate | Shot losses | Late losses | Median win (s) | Median shots |
|---|---|---:|---:|---:|---:|---:|---:|
| Shipped | casual | 111 | 37.0% | 183 | 6 | 21.8 | 2 |
| Shipped | patient | 178 | 59.3% | 118 | 4 | 26.65 | 2 |
| Shipped | greedy | 63 | 21.0% | 237 | 0 | 17.2 | 1 |
| Shipped | idle | 0 | 0.0% | 4 | 296 | — | 3 |

## After

| Mode | Bot | Wins / 300 | Win rate | Shot losses | Late losses | Median win (s) | Median shots |
|---|---|---:|---:|---:|---:|---:|---:|
| Chill | casual | 157 | 52.3% | 141 | 2 | 19.4 | 1 |
| Chill | patient | 250 | 83.3% | 49 | 1 | 26.1 | 2 |
| Chill | greedy | 95 | 31.7% | 205 | 0 | 16.3 | 1 |
| Chill | idle | 0 | 0.0% | 4 | 296 | — | 3 |
| Hunter | casual | 111 | 37.0% | 183 | 6 | 21.8 | 2 |
| Hunter | patient | 178 | 59.3% | 118 | 4 | 26.65 | 2 |
| Hunter | greedy | 63 | 21.0% | 237 | 0 | 17.2 | 1 |
| Hunter | idle | 0 | 0.0% | 4 | 296 | — | 3 |

Chill met all three requested win-rate bands. Hunter reproduced every baseline aggregate. On a separate tick-by-tick comparison, Hunter matched the shipped engine’s ant positions, heat, aim, shots, targets, collected crumbs and phase through 10 complete patient and greedy rounds.

## Measurement

Each row covers seeds 1000–1299, using a fresh production engine for every run. The casual bot reads cover and suspicion every 10 ticks (0.5 seconds). With crumbs left, it blends above 70% suspicion and taps the nearest crumb when covered or below 40%. In between, it keeps its last command. It heads for the exit once all three crumbs are collected. Idle sends no inputs and follows the trail automatically. The median win time includes completed escapes only. The median shot count includes all 300 runs. A human first-play win rate remains unmeasured.

The baseline uses the engine from `380ac3e5e`, the starting `origin/main` revision. Run the following from the repository root with Node.js 26 or a Node version that supports importing TypeScript.

```sh
baseline_dir=$(mktemp -d)
git show 380ac3e5e:src/app/play/move-like-a-bug/engine.ts > "$baseline_dir/engine.mts"
node scripts/balance-crumb-run.mjs 300 --engine "$baseline_dir/engine.mts"
node scripts/balance-crumb-run.mjs
```

## Verification

The game suite uses fixed seeds 1000–1099 to enforce 45–65 casual wins in Chill, 30–45 in Hunter, and fewer than five idle wins in each. Output from `npm run test:bug` follows.

```text
Seeds 1000–1099: patient 61/100, greedy 26/100
✔ idle title and completed rounds do not tick; start is explicit (4.330416ms)
✔ 31 ants and three distinct off-trail crumbs for every sampled seed (9.591791ms)
✔ crumb pickup is proximity-based, unique, and exit stays locked until all three (2.513333ms)
✔ right exit requires all crumbs (controlled boundary fixture) (1.155709ms)
✔ hunter selects highest heat, telegraphs for a full second, then catches (rule fixture) (4.016625ms)
✔ misses spend one of three shots and scatter provides a cover window (rule fixture) (0.888416ms)
✔ deadline loses without collecting; natural no-input strategy cannot win (2613.367125ms)
✔ bounded targets and shared speed/turn limits; invalid input cannot poison state (153.063416ms)
✔ seed and action history deterministically replay; replay resets all round state (134.672459ms)
✔ real bots can win without forcing outcomes; patient and greedy strategies differ (6798.203792ms)
✔ Chill is the first-play default and difficulty stays fixed during a round (0.283041ms)
✔ the same approach can collect a crumb earlier in Chill (0.571292ms)
✔ chill casual and idle win rates across fixed seeds 1000–1099 (11498.325959ms)
✔ hunter casual and idle win rates across fixed seeds 1000–1099 (11687.574959ms)
ℹ tests 14
ℹ suites 0
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 33162.315542
```

`npx tsc --noEmit` exited 0 with no output. The supplied dependency tree was missing six locked packages used by the classic terminal edition. Restoring their lockfile-verified archives in local `node_modules` resolved the initial type errors.

`npm run build` exited 0. Selected lines from the static export and postbuild checks follow. The launch check recorded seven previously catalogued archive references.

```text
✓ Compiled successfully in 17.1s
✓ Generating static pages using 7 workers (149/149) in 2.4s
critters: 504 files inlined, 62 unchanged, 0 empty css removed, 0 failures
{"status":"structural-checks-pass-with-unresolved-archive-blockers","htmlFiles":566,"uniqueRoutes":566,"sitemapRaw":258,"sitemapUnique":258,"metadataExclusions":31,"changedFiles":0,"missingReferenceInstances":7,"knownBlockedInstances":7,"failures":0}
agent-readiness: ok (llms.txt internal links=106, ai-catalog entries=6, head links present)
  Indexed 503 pages
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 92.121958
```

### Browser checks

Both verifiers ran against the production export served locally. The win verifier drove real taps or clicks and compared the browser with the production engine on every simulation tick.

```sh
python3 -m http.server 51799 --bind 127.0.0.1 --directory out
# In another terminal
evidence_dir=$(mktemp -d)
PLAYWRIGHT_CHANNEL=chrome node scripts/verify-move-like-a-bug.mjs http://127.0.0.1:51799 "$evidence_dir"
node scripts/verify-crumb-run-win.mjs http://127.0.0.1:51799 "$evidence_dir"
```

```text
Classic tarball: HTTP 200, byte parity, package 0.2.1; legacy terminal/worker/protocol/fs preserved.
1440x900: 31 ants, idle/start/tap/arrows/WASD/blend/pause/offscreen/hidden/loss/path/replay passed; /var/folders/_7/b9yz2ft92pvd52v5y26rkmjr0000gn/T/mlab-balance-review.l78puiyZ1b/inputs/crumb-run-1440.png
390x844: 31 ants, idle/start/tap/arrows/WASD/blend/pause/offscreen/hidden/loss/path/replay passed; /var/folders/_7/b9yz2ft92pvd52v5y26rkmjr0000gn/T/mlab-balance-review.l78puiyZ1b/inputs/crumb-run-390.png
```

```text
390x844: seed=1 patientBot won 3/3 tick=531 guesses=1 inputs=4 maxError=1.4210854715202004e-14; new course=168966106, reset+advance passed
1440x900: seed=1 patientBot won 3/3 tick=531 guesses=1 inputs=4 maxError=3.552713678800501e-15; new course=140035170, reset+advance passed
```

The phone screenshots show the default selection in a fresh browser context and the HUD after one crumb pickup. The same check selected Hunter, reloaded, and started a round to verify the saved preference.

```text
Hunter HUD after choosing Hunter and reloading: CRUMB RUN · HUNTER 0/3 crumbs HUNTER 3 shots left TIME LEFT 50s
Chill run after tapping a crumb: CRUMB RUN · CHILL 1/3 crumbs HUNTER 3 shots left TIME LEFT 48s
390x844, touch, no horizontal overflow or page exceptions; idle and playing viewport screenshots saved.
```

[Idle screen at 390 × 844](balance-390-idle.png) · [Chill run at 390 × 844](balance-390-playing.png)
