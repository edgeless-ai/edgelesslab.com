import { readFileSync } from 'node:fs';

// The hosting handoff replaces baseUrl (and clears pending) in this one manifest.
export const audioEdition = JSON.parse(readFileSync(new URL('../content/lia/audio.json', import.meta.url), 'utf8'));

export function renderAudioEdition(escape, edition = audioEdition) {
  const total = edition.parts.reduce((sum, part) => sum + part.minutes, 0);
  const rows = edition.parts.map(({ part, file, minutes, bytes }, index) => {
    const title = index === 0 ? `${part} + front matter` : part;
    const url = new URL(file, new URL(edition.baseUrl, 'https://edgelesslab.com'));
    const sameOrigin = url.origin === 'https://edgelesslab.com';
    const href = escape(sameOrigin ? url.pathname : url.href);
    return `<li>
      <h3 id="audio-part-${index}">${escape(title)}</h3>
      <p class="audio-meta">${minutes.toFixed(1)} min · ${(bytes / 1000000).toFixed(1)} MB</p>
      <audio controls preload="none" aria-labelledby="audio-part-${index}"><source src="${href}" type="audio/mpeg">Your browser does not support native audio. Use the download link below.</audio>
      <a href="${href}"${sameOrigin ? ' download' : ''}>Download MP3 <span class="visually-hidden">— ${escape(title)}</span></a>
    </li>`;
  }).join('\n');
  return `<section class="audio-edition" id="audio" aria-labelledby="audio-title" tabindex="-1" data-pagefind-ignore>
    <h2 id="audio-title">Audio edition</h2>
    <p class="audio-meta">AI-narrated (Spero TTS, voice spero-f1)</p>
    <p>Main text, Prologue through Coda, including front matter. Endnotes and Appendix A are not narrated.</p>
    <p class="audio-meta">6 parts · Total duration: ${total.toFixed(0)} min (${Math.floor(total / 60)} hr ${Math.round(total % 60)} min). File sizes in decimal MB.</p>
    ${edition.pending ? '<p class="audio-meta">Preview: audio and download URLs are placeholders pending hosting. Playback is not available yet.</p>' : ''}
    <ol class="audio-parts">${rows}</ol>
  </section>`;
}
