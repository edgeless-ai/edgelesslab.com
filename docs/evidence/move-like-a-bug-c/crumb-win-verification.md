# Natural Crumb Run browser verification

Target: http://127.0.0.1:8774/play/move-like-a-bug/ (parent-owned static server).
Worktree: /Users/djm/claude-projects/edgelesslab.com/.worktrees/t_8c9ab7a4
Scope: verification only. Added scripts/verify-crumb-run-win.mjs; no gameplay edits, dependency changes, commits, pushes, or server changes.

## Reproduce

```sh
PLAYWRIGHT_CHANNEL=chrome node scripts/verify-crumb-run-win.mjs http://127.0.0.1:8774 /Users/djm/.hermes/profiles/builder/cache/scratch/mlab-c-evidence
node --check scripts/verify-crumb-run-win.mjs
ffprobe -v error -show_entries format=duration:stream=codec_name,width,height,r_frame_rate -of json /Users/djm/.hermes/profiles/builder/cache/scratch/mlab-c-evidence/crumb-win-390-15s.mp4
```

Optional recording-only rebuild from retained raw WebM:

```sh
node scripts/verify-crumb-run-win.mjs http://127.0.0.1:8774 /Users/djm/.hermes/profiles/builder/cache/scratch/mlab-c-evidence --render-video-only
```

## Final actual run (exit 0)

```text
390x844: seed=1 patientBot lost 3/3 tick=520 guesses=2 inputs=4 maxError=7.105427357601002e-15; seed=1369429082 greedyBot lost 3/3 tick=220 guesses=1 inputs=4 maxError=7.32410687763558e-15; seed=2064773877 patientBot lost 3/3 tick=380 guesses=2 inputs=4 maxError=7.105427357601002e-15; seed=3220829555 patientBot won 3/3 tick=803 guesses=2 inputs=4 maxError=2.864289338439558e-14; new course=3180886459, reset+advance passed
1440x900: seed=1 patientBot lost 3/3 tick=520 guesses=2 inputs=4 maxError=3.552713678800501e-15; seed=3484338217 patientBot won 3/3 tick=416 guesses=1 inputs=4 maxError=8.379058453350832e-15; new course=3147834569, reset+advance passed
```

Phone used actual touchscreen taps and buttons; desktop used actual mouse clicks and buttons. Every browser tick, phase, player position, collection count and hunter guess count compared against imported production engine. All wins naturally collected three crumbs and unlocked/reached the exit. New course naturally replaced seed, reset crumbs/guesses/path/tick and advanced afterward. No browser exceptions.

## Evidence

Machine-readable trace: crumb-win-report.json (authoritative list of screenshots from the final run).

- Phone winner: crumb-win-390-attempt4-won.png
- Desktop winner: crumb-win-1440-attempt2-won.png
- Both widths: crumb-win-WIDTH-idle.png, attemptN-playing-collected.png, attemptN-guess.png, attemptN-exit-open.png, attemptN-lost/won.png, crumb-win-WIDTH-new-course.png.
- Phone recording: crumb-win-390-15s.mp4; retained source crumb-win-390-raw.webm.
- Recording metadata: crumb-win-video.json.
- Decoded video proof: crumb-win-390-video-proof-won.png (13 seconds, won) and crumb-win-390-video-proof.png (14 seconds, fresh course).
- ffprobe: H.264, 390x844, 30fps, exactly 15.000000 seconds. Simulation clock is deliberately time-warped and video visibly says SIMULATED CLOCK - NOT REALTIME.
- Visually inspected latest phone/desktop won screenshots and decoded phone video frames. Gray-padding recording defect fixed by avoiding fullPage screenshot resizing.

## Limitations and issues

- Neither tested baseline bot wins seed 1; the verifier honestly retains the natural loss and uses the real New course control. New seeds are random, selected only by the application; bounded at eight courses, so future runs are not guaranteed to win in the same number of rounds or use the same seeds.
- Installed missing Playwright ffmpeg browser component with npx playwright install ffmpeg. No package.json or lockfile dependency edits.
- System FFmpeg lacks drawtext; reused existing Next sharp to make a PNG clock label and overlaid it. No dependency added.
- Harmless Node MODULE_TYPELESS_PACKAGE_JSON warning persists for direct engine.ts import.
- Desktop pointer mapping must center the board to avoid the sticky navigation. Desktop viewport screenshot intentionally crops the page heading; game outcome and controls are visible.
- Targeted browser verification only; canonical tests/build were supplied as already passing by the parent and were not rerun here. No gameplay changes required rebuilding the parent's export.

## Manual auditor pass (JavaScript, no Python scanner applicable)

A1-A5: real application and production engine exercised; no outcome fixtures, engine doubles, seeded browser overrides, or browser game-state writes. DOM reads validate movement and outcomes; browser evaluate only scrolls the real board. Each viewport uses a fresh browser context; shared server remains read-only.
A6 contamination: workspace fresh=no (task worktree); prior-run artifacts read=recording/screenshot review only. Every final browser assertion came from fresh contexts and naturally generated courses, not cached outcome data. Existing unrelated dirty worktree files preserved.
