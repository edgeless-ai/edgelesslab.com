import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const configUrl = new URL('../next.config.ts', import.meta.url);

for (const ci of [undefined, '', 'true', '1']) {
  test(`worker override with CI=${JSON.stringify(ci)}`, async () => {
    const previous = process.env.CI;
    try {
      if (ci === undefined) delete process.env.CI;
      else process.env.CI = ci;
      const { default: config } = await import(`${configUrl}?ci=${encodeURIComponent(String(ci))}`);
      if (ci) assert.equal(Object.hasOwn(config.experimental, 'cpus'), false);
      else assert.equal(config.experimental.cpus, 3);
      assert.equal(config.output, 'export');
    } finally {
      if (previous === undefined) delete process.env.CI;
      else process.env.CI = previous;
    }
  });
}

test('one wrapper owns all npm lifecycle stages; old hooks cannot run outside the lock', async () => {
  const { scripts } = JSON.parse(await readFile(new URL('../package.json', import.meta.url)));
  assert.equal(scripts.build, 'python3 scripts/local-build.py');
  assert.equal(scripts.prebuild, undefined);
  assert.equal(scripts.postbuild, undefined);
  assert.match(scripts['build:prepare'], /preserve-standalone.sh save/);
  assert.match(scripts['build:core'], /test:bug.*test:lia.*test:marimo.*check:design-system.*test:font-preloads.*test:launch.*test:plotter.*next build$/);
  assert.match(scripts['build:finish'], /build-lia-longform.*run-critters.*preserve-standalone.sh restore.*pagefind.*test:plotter:export$/);
});
