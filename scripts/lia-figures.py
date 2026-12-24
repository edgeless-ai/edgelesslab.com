"""Shared accessible Field Sheet figure markup. Assets are pinned, same-origin SVGs."""
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def record_graph():
    alt = json.loads((ROOT / 'public/lia/figures/alt.json').read_text())['R1']
    entries = json.loads((ROOT / 'public/lia/data/entries.json').read_text())
    count = len(entries)
    links = sum(len(e['latency_class'].split(', ')) for e in entries)
    return '<figure class="lia-figure" id="record-graph"><a href="/lia/record/#entries"><picture><source media="(max-width:600px)" srcset="/lia/figures/R1-mobile.svg"><img src="/lia/figures/R1.svg" alt="' + html.escape(alt, quote=True) + '" width="1080" loading="eager"></picture></a><figcaption><span class="label">R1 / excavation record</span><p>' + str(count) + ' record entries, ' + str(links) + ' class links. Dashed lines show intellectual lineage, not additional excavation entries.</p><a href="/lia/figures/R1.svg">Desktop graph full size</a> · <a href="/lia/figures/R1-mobile.svg">Mobile graph full size</a> · <a href="/lia/record/#entries">Read the entries</a></figcaption></figure>'


def reading_figures():
    figures = [('F3', 'Five non-exclusive latency classes and a case-ledger co-classification matrix.', 'Latency classes', 'Definitions are non-exclusive; ledger counts are not frequencies in the world.'), ('F5', 'Fish oil connects through blood viscosity and platelet aggregability to Raynaud’s syndrome. Hypothesis 1986; trial 1989.', 'Swanson’s literature connection', 'The trial reported benefit for primary, not secondary, Raynaud’s; it did not test the two intermediate links.'), ('F7', 'Eight method stages form a cycle from boundary-setting through findings and rejected hypotheses.', 'A method that returns to the record', 'Publication remains subject to rights, privacy, safety and authorization; stage spacing is schematic.')]
    return '<section aria-label="Figures from the long-form edition">' + ''.join('<figure class="lia-figure" id="preview-' + fid.lower() + '"><a href="/lia/read/#figure-' + fid.lower() + '"><img src="/lia/figures/' + fid + '.svg" alt="' + html.escape(alt, quote=True) + '" loading="lazy" width="1200"></a><figcaption><span class="label">' + fid + ' / ' + title + '</span><p>' + caption + '</p><a href="/lia/read/#figure-' + fid.lower() + '">Read this figure in context</a> · <a href="/lia/figures/' + fid + '.svg">Open full size</a></figcaption></figure>' for fid, alt, title, caption in figures) + '</section>'
