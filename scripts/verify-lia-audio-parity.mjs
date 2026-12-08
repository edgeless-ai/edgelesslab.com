import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, rm, cp } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import { pathToFileURL } from 'node:url';

const git = path => execFileSync('git', ['show', `HEAD:${path}`], { encoding: 'utf8' });
for (const path of ['content/lia/LIA.md', 'public/lia/founding-text/LIA.md', 'content/lia/lia-longform-v2.md']) {
  const result = execFileSync('cmp', ['-', path], { input: git(path), encoding: 'utf8' });
  console.log(`cmp HEAD:${path} ${path}: exit 0, output ${JSON.stringify(result)}`);
}
const temp = await mkdtemp(join(process.env.TMPDIR || resolve('.next'), 'lia-audio-parity-'));
try {
  const outputs = [];
  for (const baseline of [true, false]) {
    const out = join(temp, baseline ? 'before' : 'after');
    await mkdir(join(out, 'lia/read'), { recursive: true });
    await cp('public/lia/read', join(out, 'lia/read'), { recursive: true });
    await writeFile(join(out, 'lia/index.html'), await readFile('public/lia/index.html'));
    let script = baseline ? git('scripts/build-lia-longform.mjs') : await readFile('scripts/build-lia-longform.mjs', 'utf8');
    const template = baseline ? git('scripts/lia-longform.html') : await readFile('scripts/lia-longform.html', 'utf8');
    script = script.replace('await readFile(new URL("lia-longform.html", import.meta.url), "utf8")', JSON.stringify(template));
    script = script.replaceAll('import.meta.url', JSON.stringify(pathToFileURL(resolve('scripts/build-lia-longform.mjs')).href));
    for (const module of ['../src/lib/lia-longform-source.mjs', './lia-plates.mjs', './lia-audio.mjs']) {
      script = script.replace(`from "${module}"`, `from "${pathToFileURL(resolve('scripts', module)).href}"`);
    }
    execFileSync(process.execPath, ['--input-type=module', '-e', script], { env: { ...process.env, LIA_OUT_DIR: out }, stdio: 'pipe' });
    const html = await readFile(join(out, 'lia/read/index.html'), 'utf8');
    outputs.push(html.slice(html.indexOf('<div class="manuscript"'), html.indexOf('</article>')));
  }
  assert.equal(outputs[0], outputs[1]);
  console.log('Generated manuscript, endnotes and appendix: byte-identical to HEAD renderer');
} finally { await rm(temp, { recursive: true, force: true }); }
