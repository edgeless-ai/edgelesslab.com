import assert from 'node:assert/strict';
import { test } from 'node:test';
import MarkdownIt from 'markdown-it';
import { audioEdition, renderAudioEdition } from './lia-audio.mjs';
const escape = new MarkdownIt().utils.escapeHtml;

test('six accessible native players, disclosure, durations and downloads', () => {
  const html = renderAudioEdition(escape);
  assert.equal((html.match(/<audio controls preload="none" aria-labelledby=/g) || []).length, 6);
  assert.equal((html.match(/ download>/g) || []).length, 0);
  const local = renderAudioEdition(escape, { ...audioEdition, baseUrl: '/lia/audio/' });
  assert.equal((local.match(/ download>/g) || []).length, 6);
  assert.equal(audioEdition.parts.reduce((n, p) => n + p.minutes, 0), 326);
  assert.match(html, /Total duration: 326 min \(5 hr 26 min\)/);
  assert.match(html, /AI-narrated \(Spero TTS, voice spero-f1\)/);
  assert.match(html, /Endnotes and Appendix A are not narrated/);
  assert.match(html, /Prologue \+ front matter/);
  assert.equal(audioEdition.pending, false);
  assert.doesNotMatch(html, /placeholders pending|\.invalid/);
  assert.ok(audioEdition.baseUrl.startsWith('https://github.com/thedavidmurray/latent-information-archaeology/releases/download/audio-spero-f1-v1/'));
  const pending = renderAudioEdition(escape, { ...audioEdition, pending: true });
  assert.match(pending, /placeholders pending hosting/);
  assert.doesNotMatch(html, /autoplay|crossorigin/);
  for (const [i, part] of audioEdition.parts.entries()) {
    assert.match(html, new RegExp(`id="audio-part-${i}"`));
    assert.ok(html.includes(`${part.minutes.toFixed(1)} min`));
    assert.ok(html.includes(`${(part.bytes / 1000000).toFixed(1)} MB`));
    assert.ok(html.includes(part.file));
  }
});

test('cross-origin hosting uses plain links, explicit MP3 sources, no pending notice', () => {
  const html = renderAudioEdition(escape, { ...audioEdition, baseUrl: 'https://example.com/audio/', pending: false });
  assert.doesNotMatch(html, / download>|placeholders pending/);
  assert.equal((html.match(/type="audio\/mpeg"/g) || []).length, 6);
  assert.ok(html.includes('https://example.com/audio/00-prologue.mp3'));
});
