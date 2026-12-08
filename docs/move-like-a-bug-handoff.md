# Move Like a Bug — browser crumb run

Implemented approved C on `/play/move-like-a-bug/`. The mint player collects three off-trail crumbs and reaches the right exit within 50 simulation seconds, among 30 workers. Hunter heat, three shots with a one-second committed aim, local forager cover, and scatter windows adapt `lab/c.ts`; SVG attention makes the hunter readable. Blend means follow the trail, not stop.

## Files and boundaries

- `src/app/play/move-like-a-bug/engine.ts`: dependency-free seeded fixed-step simulation, adapted classic geometry/integrator and C rules; visible-state reference bots.
- `engine.test.mjs`: deterministic rules, bounded/invalid movement, replay and real bot trials.
- `crumb-run.tsx`, `crumb-run.module.css`: responsive SVG, pointer/keyboard controls, onboarding, suspicion, aim, guesses, outcomes/path, replay, pause and visibility lifecycle.
- `page.tsx`: main route integration and explicit classic terminal download labeling.
- `scripts/verify-move-like-a-bug.mjs`: current browser checks plus classic asset/baseline checks; old worker/browser verification retained under `--classic` for an archived classic build.

No dependencies/configuration, original terminal source/tests, or classic live-terminal/worker/protocol/browser-fs files changed. Existing `.mlab-shots/` preserved. Local `node_modules` is only a symlink to the existing shared tree; do not stage it.

## Engine API

Import `CrumbRun`, `TICK`, `EXIT`, `patientBot`, `greedyBot` from `engine.ts`. Construct `new CrumbRun(seed)` (title, no ticking), call `start()`, send `go({x,y})` or `go(null)` to blend, and call `tick()` once per 50 ms. `tick()` is inert outside `playing`. `replay()` resets the same seed and starts; `restart(seed)` starts a new seeded course. Targets are bounded; nonfinite coordinates are ignored.

Read `phase`, `outcome`, `time`, `ants[player]`, `crumbs`, `collected`, `open`, `heat`, `suspicion`, `aim`, `fireAt`, `shots`, `path`, `cover`, `scattered`, `mostSuspicious`. State is mutable for deterministic rule fixtures; production UI only uses public input methods. Bots take a model and submit ordinary inputs before each tick, without forcing outcomes. `replay()` resets the course, not an automatic playback of recorded actions; replaying identical seed and actions is deterministic.

## Verification performed

- `node --test src/app/play/move-like-a-bug/engine.test.mjs`: **10 passed**, 0 failed. Seeds 1000–1099: patient **61/100**, greedy **26/100**; scripted bots, not human usability evidence.
- `npm run build`: attempted; default Turbopack rejects the external shared dependency symlink. No configuration workaround committed.
- `npm run build -- --webpack`: **exit 0**, complete prebuild/test chain, TypeScript, **149/149** static pages, postbuild and static export. Existing archive blockers remain known: launch audit 7 known missing-reference instances, 0 failures. Postbuild emits existing unrelated missing stylesheet warnings.
- `node --check scripts/verify-move-like-a-bug.mjs`: passed.
- Static server: `python3 -m http.server 8768 --bind 127.0.0.1 --directory out` (stopped after verification).
- `PLAYWRIGHT_CHANNEL=chrome node scripts/verify-move-like-a-bug.mjs http://127.0.0.1:8768 <scratch-output>`: **exit 0** at **390×844 and 1440×900**. Real tap/mouse and scoped keyboard input, title immobility, start, 31 ants, three crumbs, blend, explicit pause/resume, offscreen and hidden freeze, natural loss, path and same-seed replay all passed; no browser exceptions. Classic download HTTP 200 and local byte parity, manifest version 0.2.1, and preserved legacy files matched baseline `63f655397f561c374b38068c646ccda6ef8d923e`.
- Browser default launch lacked Playwright's downloaded headless-shell; used installed Chrome without downloading/installing anything. A verifier pointer initially hit the sticky site navigation at desktop width; centering the target before clicking fixed the test geometry.
- `git diff --check`: passed.

## Independent verification and retained evidence

Parent independently reran the complete build (`npm run build -- --webpack`, exit 0), original 12 game tests, and 6 lab tests. The classic terminal compiles with TypeScript 5.9.3 and the existing site's `@types` root; a bare global TypeScript 6 build fails on its pre-existing missing `rootDir`. No terminal source changes made. Added `test:bug` to the site build chain so CI cannot omit the 10 engine regressions. Legacy preservation verification now uses baseline SHA-256 constants, not a Git-history lookup, so shallow clones work.

The browser verifier passed again on port 8774 at both widths. Independent read-only review found no blocking gameplay defects. A second real-input verifier, `scripts/verify-crumb-run-win.mjs`, naturally collects all crumbs, opens the exit, wins, and starts a new course at both widths. It reads the seed and calculates reference bot commands offline, then uses real touch/mouse/buttons and a stepped Playwright clock; it checks every tick against the model, without writing browser game state. Initial seed 1 loses for both reference bots, not proof the seed is unwinnable. The phone won on its fourth course (seed 3220829555, 40.15 simulation seconds); desktop on its second (3484338217, 20.8 seconds). Random new courses mean attempts vary; verifier caps at eight courses. This is bot evidence, not human timing/playtesting.

Selected screenshots, exact action trace and a 15-second phone recording live in `docs/evidence/move-like-a-bug-c/`. The recording is accelerated and visibly labelled **SIMULATED CLOCK - NOT REALTIME**. Parent inspected the phone won screenshot: result, path, guesses and replay controls fit without clipping. Fresh screenshot-only model responses and prompts are saved in `comprehension.md` there. All three correctly identified current C's player/objective/hunter/shots, but **0/3 satisfy the superseded indistinguishable-ant premise** because C visibly marks the player's ant. All three used the same model family, so no cross-family claim is made. No human comprehension or real-time ease-of-play result is claimed.

## Explaining hidden-role games on a phone — knowledge note

Separate player visibility from opponent visibility: show the player their own ant, while making clear that the hunter acts on movement, not the mint marker. Put the next decision next to the board: collect one crumb, blend for cover, then choose the next risk. A highlighted exit is insufficient unless its locked/open state follows a visible three-crumb count. A crosshair needs a legible remaining-shot count and an end-of-round explanation. Never count a scripted win or screenshot-model pass as human comprehension; retain input traces and label accelerated recordings.

Reviewer owns canonical merge and post-deploy live verification. Builder does not merge production.
