import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blogCanary } from '../src/lib/blog-canaries.server.ts';

test('only the three reviewed canaries are rendered, directly from their source sentences',()=>{
 const registry=JSON.parse(readFileSync('docs/projects/blog-pipeline/canaries.json','utf8'));
 assert.equal(registry.length,3);
 for(const entry of registry) {
  const slug=new URL(entry.url).pathname.split('/')[2];
  assert.equal(blogCanary(slug),entry.phrase);
  assert.ok(readFileSync(entry.post_file,'utf8').includes(entry.phrase));
 }
 assert.equal(blogCanary('how-claude-code-memory-works'),undefined);
 assert.equal(blogCanary('unknown-post'),undefined);
 const route=readFileSync('src/app/blog/[slug]/page.tsx','utf8');
 assert.ok(route.includes('const canary = blogCanary(post.slug)'));
 assert.ok(route.includes('data-aeo-canary>{canary}</p>'));
});
