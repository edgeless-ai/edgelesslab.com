import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { contentModified, blogAnswer } from '../src/lib/content-dates.server.ts';

const run = (cwd, args, env = {}) => execFileSync('git', args, { cwd, encoding: 'utf8', env: {...process.env, ...env}, stdio: ['ignore','pipe','pipe'] }).trim();
test('real git depth-1 versus full-history date comparison (isolated fixture)', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'aeo-dates-'));
  try {
    const full = path.join(root, 'full'); mkdirSync(full);
    run(full, ['init']); run(full, ['config','user.email','fixture@example.invalid']); run(full, ['config','user.name','Date fixture']);
    writeFileSync(path.join(full,'old.md'),'old'); run(full,['add','.']);
    run(full,['commit','-m','first content'], {GIT_AUTHOR_DATE:'2020-01-01T00:00:00Z',GIT_COMMITTER_DATE:'2020-01-01T00:00:00Z'});
    writeFileSync(path.join(full,'new.md'),'new'); run(full,['add','.']);
    run(full,['commit','-m','new content'], {GIT_AUTHOR_DATE:'2021-01-01T00:00:00Z',GIT_COMMITTER_DATE:'2021-01-01T00:00:00Z'});
    const shallow = path.join(root,'shallow');
    run(root,['clone','--depth','1',`file://${full}`,shallow]);
    const date = (dir, file) => run(dir,['log','-1','--format=%cI','--',file]);
    const before = [date(shallow,'old.md'),date(shallow,'new.md')];
    assert.equal(new Set(before).size,1);
    run(shallow,['fetch','--unshallow']);
    const after = [date(shallow,'old.md'),date(shallow,'new.md')];
    assert.equal(new Set(after).size,2);
    assert.deepEqual(after,[date(full,'old.md'),date(full,'new.md')]);
    console.log(JSON.stringify({fixture:true,depth1:before,fullHistory:after}));
  } finally { rmSync(root,{recursive:true,force:true}); }
});
test('resolver uses max of declared dates and real source history, never the clock', () => {
  const previous = process.cwd();
  const root = mkdtempSync(path.join(os.tmpdir(), 'aeo-resolver-'));
  try {
    run(root,['init']); run(root,['config','user.email','fixture@example.invalid']); run(root,['config','user.name','Date fixture']);
    writeFileSync(path.join(root,'post.md'),'content'); run(root,['add','.']); run(root,['commit','-m','content'], {GIT_AUTHOR_DATE:'2020-01-01T00:00:00Z',GIT_COMMITTER_DATE:'2020-01-01T00:00:00Z'});
    process.chdir(root);
    assert.equal(contentModified('post.md','2000-01-01'),'2020-01-01T00:00:00.000Z');
    assert.equal(contentModified('post.md','2099-01-01','2100-01-01'),'2100-01-01T00:00:00.000Z');
    assert.equal(contentModified('no-such-content','2000-01-01'),'2000-01-01T00:00:00.000Z');
    assert.equal(contentModified('no-such-content'),undefined);
  } finally { process.chdir(previous); rmSync(root,{recursive:true,force:true}); }
});
test('exactly seven answer-only edits: original Markdown survives byte-for-byte', () => {
  // Pin the seven reviewed answers; unrelated publications may be added or
  // removed since the historical baseline and must not enter this fixture.
  const answerFiles = [
    'building-ai-agent-infrastructure-solo', 'generative-art-pen-plotters',
    'how-claude-code-memory-works', 'mcp-servers-unix-pipes-of-ai',
    'one-file-memory-system', 'the-7-second-duplicate',
    'writing-prompts-that-survive-production',
  ].map(slug => `content/blog/${slug}.md`);
  assert.equal(answerFiles.length,7);
  for (const file of answerFiles) {
    const current = readFileSync(file,'utf8');
    const original = run(process.cwd(),['show',`86c28debc:${file}`]);
    const answer = blogAnswer(path.basename(file,'.md'));
    assert.ok(answer); assert.ok(answer.split(/\s+/).length <= 60);
    assert.equal(current.replace(/\n<!-- aeo-answer -->[\s\S]*?<!-- \/aeo-answer -->\n/,'').trimEnd(),original);
    assert.match(current,/# [^\n]+\n\n<!-- aeo-answer -->/);
    console.log(`${file}: ${answer.split(/\s+/).length} words, original unchanged`);
  }
});
