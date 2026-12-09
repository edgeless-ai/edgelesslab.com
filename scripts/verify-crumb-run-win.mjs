// Real-input, deterministic Crumb Run win verification. No browser game-state writes.
// Usage: PLAYWRIGHT_CHANNEL=chrome node scripts/verify-crumb-run-win.mjs URL EVIDENCE_DIR
// Optional --plan-only prints natural offline strategies without launching a browser.
// ffmpeg/ffprobe create a labelled 15s phone MP4 automatically. Existing Next
// sharp is reused; no package dependencies are added. --render-video-only can
// rebuild the MP4 from the retained raw WebM without rerunning gameplay.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { chromium, expect } from '@playwright/test';
import { CrumbRun, patientBot, greedyBot, EXIT } from '../src/app/play/move-like-a-bug/engine.ts';

function plan(seed, bot) {
  const model = new CrumbRun(seed);
  model.start();
  const commands = [];
  while (model.phase === 'playing') {
    const before = JSON.stringify(model.target);
    bot(model);
    if (before !== JSON.stringify(model.target)) commands.push({ tick: model.tick_, target: model.target && { ...model.target } });
    model.tick();
  }
  return { seed, strategy: bot.name, phase: model.phase, collected: model.collected, tick: model.tick_, seconds: model.time, shots: model.shots, commands };
}
const strategies = [patientBot, greedyBot];
if (process.argv.includes('--plan-only')) {
  console.log(JSON.stringify(strategies.map(bot => { const p = plan(1, bot); return { strategy: p.strategy, phase: p.phase, collected: p.collected, tick: p.tick, commands: p.phase === 'won' ? p.commands : p.commands.length }; }), null, 2));
  process.exit(0);
}
async function renderPhoneVideo(directory) {
  const raw = resolve(directory, 'crumb-win-390-raw.webm');
  const probe = file => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=width,height', '-of', 'json', file], { encoding: 'utf8' }));
  const source = probe(raw);
  const seconds = Number(source.format.duration);
  assert(seconds > 0);
  const path = resolve(directory, 'crumb-win-390-15s.mp4');
  const require = createRequire(import.meta.url);
  const sharp = createRequire(require.resolve('next/package.json'))('sharp');
  const label = resolve(directory, 'crumb-win-clock-label.png');
  await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="390" height="36"><rect width="390" height="36" fill="black" fill-opacity="0.9"/><text x="195" y="24" text-anchor="middle" fill="white" font-family="Arial" font-size="14">SIMULATED CLOCK - NOT REALTIME</text></svg>')).png().toFile(label);
  const filter = `[0:v]setpts=${15 / seconds}*(PTS-STARTPTS),fps=30,tpad=stop_mode=clone:stop_duration=1[game];[game][1:v]overlay=0:H-h[video]`;
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-i', label, '-filter_complex', filter, '-map', '[video]', '-t', '15', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path], { stdio: ['ignore', 'pipe', 'pipe'] });
  const output = probe(path);
  assert.equal(Number(output.format.duration), 15, '15-second output recording');
  assert.equal(output.streams[0].width, 390);
  assert.equal(output.streams[0].height, 844);
  const metadata = { path, rawSeconds: seconds, seconds: 15, width: 390, height: 844, label: 'SIMULATED CLOCK - NOT REALTIME' };
  await writeFile(resolve(directory, 'crumb-win-video.json'), JSON.stringify(metadata, null, 2) + '\n');
  return metadata;
}
const [url, directory] = process.argv.slice(2);
if (!url || !directory) throw new Error('Expected static-server URL and evidence directory');
await mkdir(directory, { recursive: true });
if (process.argv.includes('--render-video-only')) {
  console.log(JSON.stringify(await renderPhoneVideo(directory), null, 2));
  process.exit(0);
}
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
const reports = [];
try {
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    const mobile = width === 390;
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: mobile, isMobile: mobile, colorScheme: 'dark',
      ...(mobile ? { recordVideo: { dir: directory, size: { width, height } } } : {}),
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const video = page.video();
    const report = { width, height, input: mobile ? 'touchscreen + real buttons' : 'mouse + real buttons', rounds: [], screenshots: [], clock: 'Playwright clock, fixed 50ms simulation ticks; not realtime', video: null };
    try {
      const epoch = new Date('2030-01-01T00:00:00Z');
      await page.clock.install({ time: epoch });
      await page.goto(new URL('/play/move-like-a-bug/', url).href, { waitUntil: 'networkidle' });
      const reject = page.getByRole('button', { name: 'Reject analytics' });
      if (await reject.isVisible()) await reject.click();
      const game = page.getByRole('region', { name: 'Crumb run game' });
      const board = game.locator('svg');
      await board.scrollIntoViewIfNeeded();
      await expect(game).toHaveAttribute('data-active', 'true');
      await expect(game).toHaveAttribute('data-phase', 'title');
      // Pause before Start. Wall-clock time spent inspecting DOM never advances play.
      await page.clock.pauseAt(new Date('2030-01-01T00:01:00Z'));
      await expect(game).toHaveAttribute('data-tick', '0');
      async function shot(name) {
        const path = resolve(directory, `crumb-win-${width}-${name}.png`);
        // Full-page capture resizes Chrome's screencast surface on mobile and
        // produces a tiny page beside gray padding in the recording. Preserve
        // the actual phone viewport instead; arena and controls remain visible.
        await page.screenshot({ path, fullPage: false });
        report.screenshots.push(path);
      }
      await shot('idle');
      let won = false;
      // First seed is naturally 1. Subsequent seeds are obtained exclusively
      // through the real New course button after naturally completed rounds.
      for (let attempt = 0; attempt < 8 && !won; attempt++) {
        const seed = Number(await game.getAttribute('data-seed'));
        const candidates = strategies.map(bot => plan(seed, bot));
        const chosen = candidates.find(p => p.phase === 'won') ?? candidates[attempt % candidates.length];
        const bot = strategies.find(b => b.name === chosen.strategy);
        const model = new CrumbRun(seed);
        model.start();
        if (attempt === 0) await page.getByRole('button', { name: 'Start crumb run' }).click();
        await expect(game).toHaveAttribute('data-phase', 'playing');
        await expect(game).toHaveAttribute('data-tick', '0');
        const round = { seed, strategy: bot.name, offlinePrediction: { phase: chosen.phase, tick: chosen.tick }, inputs: [], collections: [], guesses: [], ticksCompared: 0, maxPositionError: 0 };
        report.rounds.push(round);
        let capturedCrumb = false, capturedGuess = false, capturedOpen = false;
        while (model.phase === 'playing') {
          assert.equal(Number(await game.getAttribute('data-tick')), model.tick_, 'tick before input');
          const before = JSON.stringify(model.target);
          bot(model);
          if (before !== JSON.stringify(model.target)) {
            const target = model.target && { ...model.target };
            if (target === null) {
              await page.getByRole('button', { name: /Blend into trail/ }).click();
            } else if (target.x === EXIT.x && target.y === EXIT.y && model.open) {
              await page.getByRole('button', { name: 'Exit →', exact: true }).click();
            } else {
              // Button auto-scroll can leave the top of the arena under the
              // sticky site header. Center it before mapping a real pointer.
              await board.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
              const bounds = await board.boundingBox();
              const x = bounds.x + (target.x + 3) / 90 * bounds.width;
              const y = bounds.y + (target.y * 1.5 + 3) / 60 * bounds.height;
              assert(y > 70 && y < height, `target visible, not behind navigation: y=${y}`);
              if (mobile) await page.touchscreen.tap(x, y);
              else await page.mouse.click(x, y);
              // Browser coordinates have finite precision. Read the rendered
              // destination, then apply precisely that real input to our model.
              const transform = await game.getByTestId('destination').getAttribute('transform');
              const [dx, dy] = transform.match(/translate\(([-\d.e+]+) ([-\d.e+]+)\)/).slice(1).map(Number);
              const actual = { x: dx, y: (dy - 3) / 1.5 };
              assert(Math.hypot(actual.x - target.x, actual.y - target.y) < .3, 'real pointer reaches intended destination');
              model.go(actual);
            }
            round.inputs.push({ tick: model.tick_, target: model.target && { ...model.target } });
          }
          await page.clock.runFor(50);
          let tick = Number(await game.getAttribute('data-tick'));
          for (let frame = 0; tick === model.tick_ && frame < 5; frame++) {
            await page.clock.runFor(16);
            tick = Number(await game.getAttribute('data-tick'));
          }
          assert.equal(tick, model.tick_ + 1, 'exactly one natural RAF-driven simulation tick');
          model.tick();
          round.ticksCompared++;
          assert.equal(await game.getAttribute('data-phase'), model.phase, `phase at tick ${tick}`);
          const transform = await game.locator('[data-player="true"]').getAttribute('transform');
          const [px, py] = transform.match(/translate\(([-\d.e+]+) ([-\d.e+]+)\)/).slice(1).map(Number);
          const error = Math.hypot(px - model.ants[model.player].x, (py - 3) / 1.5 - model.ants[model.player].y);
          round.maxPositionError = Math.max(error, round.maxPositionError);
          assert(error < .01, `browser/model position at tick ${tick}: ${error}`);
          const collected = await game.locator('[data-crumb][data-got="true"]').count();
          assert.equal(collected, model.collected, `collection at tick ${tick}`);
          const guesses = await game.getByTestId('hunter-guess').count();
          assert.equal(guesses, model.shots.length, `hunter guesses at tick ${tick}`);
          if (collected > round.collections.length) {
            round.collections.push({ tick, collected });
            if (!capturedCrumb) { await shot(`attempt${attempt + 1}-playing-collected`); capturedCrumb = true; }
          }
          if (guesses > round.guesses.length) {
            round.guesses.push({ tick, shot: model.shots.at(-1) });
            if (!capturedGuess) { await shot(`attempt${attempt + 1}-guess`); capturedGuess = true; }
          }
          if (model.open && !capturedOpen) {
            await expect(board.getByText('EXIT OPEN →', { exact: true })).toBeVisible();
            await shot(`attempt${attempt + 1}-exit-open`); capturedOpen = true;
          }
        }
        round.phase = model.phase;
        round.collected = model.collected;
        round.tick = model.tick_;
        round.seconds = model.time;
        await shot(`attempt${attempt + 1}-${model.phase}`);
        won = model.phase === 'won';
        if (won) {
          assert.equal(model.collected, 3);
          assert(model.open);
          assert(capturedCrumb && capturedGuess && capturedOpen, 'required natural play states captured');
          await expect(page.getByRole('heading', { name: 'Sugar smuggled.' })).toBeVisible();
          await expect(game.getByTestId('run-path')).toBeVisible();
          // Hold the actual won screen for the video; simulation remains paused.
          if (mobile) await new Promise(done => setTimeout(done, 1500));
          const oldSeed = seed;
          await page.getByRole('button', { name: 'New course', exact: true }).click();
          await expect(game).toHaveAttribute('data-phase', 'playing');
          await expect(game).toHaveAttribute('data-tick', '0');
          const newSeed = Number(await game.getAttribute('data-seed'));
          assert.notEqual(newSeed, oldSeed, 'New course generates a fresh seed naturally');
          assert.equal(await game.locator('[data-crumb][data-got="true"]').count(), 0);
          assert.equal(await game.getByTestId('hunter-guess').count(), 0);
          assert.equal(await game.getByTestId('run-path').count(), 0);
          report.newCourse = { oldSeed, newSeed, phase: 'playing', tick: 0, collected: 0 };
          await shot('new-course');
          await page.clock.runFor(250);
          assert(Number(await game.getAttribute('data-tick')) > 0, 'new course naturally advances');
        } else if (attempt < 7) {
          await page.getByRole('button', { name: 'New course', exact: true }).click();
        }
      }
      assert(won, 'natural win within eight naturally generated courses');
      assert.deepEqual(errors, [], 'no browser exceptions');
      console.log(`${width}x${height}: ${report.rounds.map(r => `seed=${r.seed} ${r.strategy} ${r.phase} ${r.collected}/3 tick=${r.tick} guesses=${r.guesses.length} inputs=${r.inputs.length} maxError=${r.maxPositionError}`).join('; ')}; new course=${report.newCourse.newSeed}, reset+advance passed`);
    } finally {
      await context.close();
      if (video) {
        report.video = resolve(directory, 'crumb-win-390-raw.webm');
        await video.saveAs(report.video);
        await video.delete(); // Delete only Playwright's rebuildable random-name copy.
        if (report.newCourse) report.phoneRecording = await renderPhoneVideo(directory);
      }
      reports.push(report);
      await writeFile(resolve(directory, 'crumb-win-report.json'), JSON.stringify(reports, null, 2) + '\n');
    }
  }
} finally { await browser.close(); }
