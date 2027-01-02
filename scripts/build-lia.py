"""Render the cleared public Markdown inputs as standalone Field Sheets.

Run: python3 scripts/build-lia.py
No private research manifests or receipts are read or published.
"""
import html
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content/lia'
OUT = ROOT / 'public/lia'
TITLE = 'Building an Instrument That Can Say No'
SLUG = 'building-an-instrument-that-can-say-no'

DEFINITION_BLOCK = ('<section class="intro reading" aria-labelledby="lia-definition-title">'
                    '<h2 id="lia-definition-title">What LIA is</h2>'
                    '<p>Latent Information Archaeology is the systematic identification, reconstruction, and validation of previously '
                    'unrecognized information, relationships, implications, and opportunities latent within existing '
                    'informational artifacts (also written <em>archeology</em>). '
                    '<a href="/lia/">Part of Latent Information Archaeology</a>.</p></section>')


def inline(text):
    text = html.escape(text, quote=False)
    code = []
    def protect_code(match):
        code.append('<code>' + match[1] + '</code>')
        return f'\x00{len(code) - 1}\x00'
    text = re.sub(r'`([^`]+)`', protect_code, text)
    text = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', lambda m: '<a href="' + html.escape(html.unescape(m[2]), quote=True) + '">' + m[1] + '</a>', text)
    text = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', text)
    text = re.sub(r'\*(.+?)\*', r'<em>\1</em>', text)
    return re.sub(r'\x00(\d+)\x00', lambda m: code[int(m[1])], text)


def markdown(source):
    source = re.sub(r'^---\n.*?\n---\n', '', source, flags=re.S)
    fences = []
    def protect_fence(match):
        fences.append('<pre><code>' + html.escape(match[1], quote=False) + '</code></pre>')
        return f'\n\n\x00{len(fences) - 1}\x00\n\n'
    source = re.sub(r'^```[^\n]*\n(.*?)\n```', protect_fence, source, flags=re.M | re.S)
    parts = []
    for block in source.strip().split('\n\n'):
        if not block.strip():
            continue
        if re.fullmatch(r'\x00\d+\x00', block):
            parts.append(fences[int(block[1:-1])])
        elif block == '---':
            parts.append('<hr>')
        elif block.startswith('# '):
            parts.append('<h1>' + inline(block[2:]) + '</h1>')
        elif block.startswith('| '):
            rows = [line.strip('|').split('|') for line in block.splitlines()]
            parts.append('<div class="table-scroll"><table><thead><tr>' + ''.join('<th scope="col">' + inline(cell.strip()) + '</th>' for cell in rows[0]) + '</tr></thead><tbody>' + ''.join('<tr>' + ''.join('<td>' + inline(cell.strip()) + '</td>' for cell in row) + '</tr>' for row in rows[2:]) + '</tbody></table></div>')
        elif re.match(r'^\d+\. ', block):
            parts.append('<ol>' + ''.join('<li>' + inline(re.sub(r'^\d+\. ', '', line)) + '</li>' for line in block.splitlines()) + '</ol>')
        elif block.startswith('### '):
            parts.append('<h3>' + inline(block[4:]) + '</h3>')
        elif block.startswith('## '):
            label = block[3:]
            anchor = re.sub(r'[^a-z0-9]+', '-', label.lower()).strip('-')
            parts.append(f'<h2 id="{anchor}">' + inline(label) + '</h2>')
        elif block.startswith('> '):
            parts.append('<blockquote><p>' + inline(block[2:]) + '</p></blockquote>')
        elif block.startswith('- '):
            parts.append('<ul>' + ''.join('<li>' + inline(line[2:]) + '</li>' for line in block.splitlines()) + '</ul>')
        else:
            parts.append('<p>' + inline(block) + '</p>')
    return '\n'.join(parts)


CSS = '''
:root{color-scheme:light;--paper:#f3eddd;--paper-deep:#ebe3cf;--ink:#0c0a08;--ink-soft:#2a2520;--ink-faint:#56524a;--rule:#d4cab4;--malachite:#1a6847;--accent:var(--malachite);--serif:"Boska","Times New Roman",Georgia,serif;--mono:"JetBrains Mono",ui-monospace,"SF Mono",Menlo,monospace;--gutter:clamp(1.25rem,4.5vw,4rem)}
*{box-sizing:border-box}
body{margin:0;background-color:var(--paper);background-image:radial-gradient(ellipse 80% 50% at 50% -20%,rgba(26,104,71,0.05),transparent 60%),url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='matrix' values='0 0 0 0 0.1  0 0 0 0 0.08  0 0 0 0 0.05  0 0 0 0.04 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>");color:var(--ink);font:400 clamp(1.125rem,.5vw + .95rem,1.25rem)/1.62 var(--serif);font-feature-settings:"liga" on,"kern" on;text-rendering:optimizeLegibility;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration-thickness:1px;text-decoration-color:var(--rule);text-underline-offset:.22em}a:hover{color:var(--accent);text-decoration-color:currentColor}a:focus-visible{outline:2px solid var(--accent);outline-offset:4px}
::selection{background:var(--accent);color:var(--paper)}
.skip{position:absolute;top:-100px;left:20px;font:500 .75rem/1.6 var(--mono)}.skip:focus{top:10px;background:var(--ink);color:var(--paper);padding:10px;z-index:2}
.masthead,footer,.label,.toc,.filing dt{font:400 .6875rem/1.6 var(--mono);letter-spacing:.1em;text-transform:uppercase}
.bar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0 24px;max-width:73rem;margin:auto;padding:0 var(--gutter)}
.masthead{border-bottom:1px solid var(--rule);color:var(--ink-faint)}.wordmark{display:inline-flex;align-items:center;gap:.6rem;min-height:52px;color:var(--ink);font-weight:500;text-decoration:none}.wordmark::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--accent)}.wordmark span{color:var(--ink-faint);font-weight:400}
.masthead nav{display:flex;flex-wrap:wrap;gap:0 24px}.masthead nav a{display:inline-flex;align-items:center;min-height:44px;text-decoration:none}.masthead nav a:hover{color:var(--accent)}.masthead nav a[aria-current]{color:var(--ink);text-decoration:underline;text-decoration-color:var(--accent);text-underline-offset:.5em}
main{max-width:73rem;margin:auto;padding:clamp(2rem,4vw,3.5rem) var(--gutter) 100px}
h1,h2,h3{color:var(--ink);font-weight:400;line-height:1.05;text-wrap:balance}
h1{font-size:clamp(2.75rem,1.4rem + 4.6vw,5.75rem);line-height:.98;letter-spacing:-.01em;margin:18px 0 28px}h1 em{font-style:italic;font-weight:300;color:var(--ink-soft)}
h2{font-size:clamp(1.9rem,1.3rem + 2vw,2.75rem);margin:64px 0 24px}h3{font-size:clamp(1.4rem,1.1rem + 1vw,1.85rem);margin:40px 0 16px}
p{margin:0 0 1.15em}strong{font-weight:500}
.label{color:var(--ink-faint)}
.hero{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(16rem,.6fr);gap:clamp(2rem,6vw,5rem);align-items:end;padding-bottom:48px;border-bottom:1px solid var(--ink)}
.deck{max-width:36ch;color:var(--ink-soft);font-size:clamp(1.2rem,1rem + .6vw,1.4rem);line-height:1.45;font-style:italic}
.deck::before{content:"";display:block;width:2.5rem;height:1px;margin-bottom:1rem;background:var(--accent)}
.strata{margin:0;background:var(--paper-deep);padding:22px 24px 18px}.strata div{border-top:1px solid var(--ink);padding:14px 0;font-size:1.0625rem;line-height:1.35}.strata div em{color:var(--ink-soft)}.strata div:nth-child(2){padding-top:24px}.strata div:nth-child(3){padding-top:36px}
.strata figcaption{margin-top:14px;padding-top:10px;border-top:1px solid var(--rule);font:400 .75rem/1.6 var(--mono);color:var(--ink-soft)}
.reading{max-width:31em}.intro{margin:56px 0 64px}
.longform{margin:0 0 56px;border-top:1px solid var(--ink)}.longform a{display:grid;gap:6px;padding:18px 0 22px;text-decoration:none}.longform .longform-title{font-size:clamp(1.9rem,1.3rem + 2vw,2.75rem);line-height:1.05;text-decoration:underline;text-decoration-thickness:1px;text-decoration-color:var(--rule);text-underline-offset:.18em}.longform a:hover .longform-title{color:var(--accent);text-decoration-color:currentColor}.longform .longform-deck{max-width:46ch;color:var(--ink-soft);font-style:italic}
.index{border-top:1px solid var(--ink);padding-top:12px}.index h2{margin-top:0;font:500 .75rem/1.6 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--ink)}.index h3{margin:36px 0 10px;font:400 .6875rem/1.6 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--ink-faint)}
.index ul{list-style:none;padding:0;max-width:34em;margin:0 0 1.2em}.index li{margin-bottom:18px;color:var(--ink-soft)}.index li a{color:var(--ink);font-size:1.4rem;line-height:1.25}.index p{max-width:34em;color:var(--ink-soft)}
.license{display:flex;flex-wrap:wrap;gap:0 24px;margin:48px 0 0;padding-top:12px;border-top:1px solid var(--rule);font:400 .6875rem/1.6 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--ink-faint)}.license a{display:inline-flex;align-items:center;min-height:44px}
.note-header{max-width:60rem;border-bottom:1px solid var(--ink);padding-bottom:30px}
.note-layout{display:grid;grid-template-columns:clamp(13rem,19vw,16rem) minmax(0,1fr);gap:clamp(2rem,5vw,5rem);margin-top:40px}.founding-layout{margin-top:0}
.toc,.filing-rail{align-self:start;position:sticky;top:24px;color:var(--ink-faint)}.toc nav{display:block}.toc nav>div{border-top:1px solid var(--rule);padding-top:10px;color:var(--ink)}.toc ol{list-style:none;padding:0;margin:10px 0 0}.toc li{margin:0;border-bottom:1px solid var(--rule)}.toc a{display:block;padding:9px 0;min-height:0;text-decoration:none;font:400 .9375rem/1.3 var(--serif);letter-spacing:0;text-transform:none;color:var(--ink-soft)}.toc a:hover{color:var(--accent)}
article{min-width:0}article h2:first-of-type{margin-top:8px}article h2{padding-top:20px;border-top:1px solid var(--ink)}
blockquote{margin:36px 0;padding:4px 0 4px 24px;border-left:1px solid var(--ink);font-size:1.25em;line-height:1.4}blockquote p{margin:0}
code{font:.82em/1.5 var(--mono)}hr{border:0;border-top:1px solid var(--rule);margin:48px 0}
.filing{margin:0}.filing div{display:grid;gap:2px;padding:8px 0 6px;border-top:1px solid var(--rule)}.filing div:last-child{border-bottom:1px solid var(--rule)}.filing dd{margin:0;color:var(--ink);font:400 .8125rem/1.5 var(--mono)}.filing a{display:inline-flex;align-items:center;min-height:28px}
footer{padding:8px 0;border-top:1px solid var(--ink);color:var(--ink-faint)}footer .bar div{display:flex;flex-wrap:wrap;gap:0 24px}footer a{display:inline-flex;align-items:center;min-height:44px;text-decoration:none}footer a:hover{color:var(--accent)}
@media(max-width:760px){.wordmark span{display:none}.masthead nav{gap:0 18px}.filing-rail{position:static}main{padding-top:28px}.hero{grid-template-columns:1fr;gap:28px;padding-bottom:36px}.note-layout{grid-template-columns:1fr;gap:28px}.toc{position:static}.index li a{font-size:1.25rem}}
@media print{body{background:#fff;color:#000}.masthead nav,.skip,.toc,footer{display:none}.note-layout{display:block}}
'''


CSS += '''
.lia-figure{margin:48px 0;max-width:100%;border-top:1px solid var(--ink);padding-top:16px}.lia-figure img{display:block;width:100%;height:auto}.lia-figure figcaption{padding:16px 0;max-width:42em}.lia-figure figcaption p{margin:10px 0}.lia-figure figcaption a{font-size:1rem}.lia-figure picture{display:block}@media(max-width:600px){#record-graph{margin-left:calc(-1 * var(--gutter));margin-right:calc(-1 * var(--gutter));max-width:none}#record-graph figcaption{padding:16px var(--gutter)}}
.founding-text{min-width:0;max-width:34em;overflow-wrap:anywhere}.founding-text pre{max-width:100%;overflow-x:auto;padding:18px 20px;background:var(--paper-deep);font:.8125rem/1.6 var(--mono)}.table-scroll{max-width:100%;overflow-x:auto;margin:28px 0}table{border-collapse:collapse;font-size:1rem;line-height:1.45}th,td{padding:10px 14px 10px 0;text-align:left;vertical-align:top;border-bottom:1px solid var(--rule)}thead th{font:500 .8125rem/1.5 var(--mono);letter-spacing:.02em;border-bottom-color:var(--ink)}.founding-text li{margin-bottom:10px}.founding-text h1{font-size:clamp(2.5rem,1.4rem + 4vw,4.5rem)}
.start-here{margin:56px 0 0;padding-top:20px;border-top:1px solid var(--ink)}.start-here h2{margin:0 0 12px;font:500 .75rem/1.6 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--ink-faint)}.start-here ol{list-style:none;padding:0;margin:0;max-width:44em}.start-here li{display:grid;gap:4px;padding:16px 0;border-top:1px solid var(--rule)}.start-here a{font-size:1.3rem;line-height:1.25}.start-here li>span:last-child{display:block;color:var(--ink-soft);font-size:.9375rem}
.cards{margin:56px 0 0;padding-top:20px;border-top:1px solid var(--ink)}.cards h2{margin:0 0 12px;font:500 .75rem/1.6 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--ink-faint)}.filters{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px}.filters button{min-height:44px;padding:0 14px;border:1px solid var(--rule);background:transparent;color:var(--ink-soft);font:500 .8125rem/1 var(--mono);letter-spacing:.04em;text-transform:uppercase;cursor:pointer}.filters button:hover{border-color:var(--ink);color:var(--ink)}.filters button.is-active{background:var(--ink);border-color:var(--ink);color:var(--paper)}.cards-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:0;margin-top:8px}.card{display:block;padding:20px 0 22px;border-top:1px solid var(--rule);text-decoration:none;color:var(--ink)}.card:hover .card-title{color:var(--accent)}.card .type{font:500 .6875rem/1.4 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--accent)}.card h3{margin:8px 0 6px;font:400 1.35rem/1.25 var(--serif)}.card p{margin:0;color:var(--ink-soft);font-size:.9375rem;line-height:1.5}.card time{display:block;margin-top:10px;color:var(--ink-faint);font:400 .8125rem/1.5 var(--mono)}.glossary{margin:56px 0 0;padding-top:20px;border-top:1px solid var(--ink)}.glossary h2{margin:0 0 12px;font:500 .75rem/1.6 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--ink-faint)}.glossary ol{list-style:none;padding:0;margin:0;max-width:44em;counter-reset:gloss}.glossary li{counter-increment:gloss;display:grid;gap:2px;padding:14px 0 14px 36px;border-top:1px solid var(--rule);position:relative}.glossary li::before{content:counter(gloss,decimal-leading-zero);position:absolute;left:0;top:14px;color:var(--ink-faint);font:400 .8125rem/1.5 var(--mono)}.glossary strong{color:var(--ink)}.glossary p{margin:0;color:var(--ink-soft);font-size:.9375rem;line-height:1.5}[hidden]{display:none!important}'''

FONTS = '<link rel="preconnect" href="https://api.fontshare.com"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=boska@300,301,400,401,500,501&amp;display=swap"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:ital,wght@0,400;0,500;0,700;1,400&amp;display=swap">'
LICENSE = '<a href="https://creativecommons.org/licenses/by/4.0/" rel="license">CC BY 4.0</a><a href="/lia/founding-text/LIA.md">Download source Markdown</a>'
CANONICAL_DEFINITION = "Latent Information Archaeology is the systematic identification, reconstruction, and validation of previously unrecognized information, relationships, implications, and opportunities latent within existing informational artifacts."
LIA_ORG = {"@type": "Organization", "name": "Edgeless Lab", "url": "https://edgelesslab.com"}
LIA_TERMS = [
    {"@type": "DefinedTerm", "name": "Archival", "description": "Information explicitly recorded but subsequently forgotten, inaccessible, or overlooked."},
    {"@type": "DefinedTerm", "name": "Relational", "description": "Meaningful connections among artifacts that have not been recognized or documented together."},
    {"@type": "DefinedTerm", "name": "Inferential", "description": "Conclusions or hypotheses obtainable by combining observations, claims, or constraints."},
    {"@type": "DefinedTerm", "name": "Contextual", "description": "Previously known information whose relevance becomes apparent under different conditions or in a different domain."},
    {"@type": "DefinedTerm", "name": "Representational", "description": "Structure or associations encoded in a computational representation, such as an embedding or trained model, that require elicitation and independent verification."},
]


def lia_json_ld(payload):
    return '<script type="application/ld+json">' + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "</script>"


def lia_breadcrumbs(name, path):
    return lia_json_ld({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": "https://edgelesslab.com"},
            {"@type": "ListItem", "position": 2, "name": "Latent Information Archaeology", "item": "https://edgelesslab.com/lia/"},
            {"@type": "ListItem", "position": 3, "name": name, "item": "https://edgelesslab.com" + path},
        ],
    })


def page(title, description, path, body, json_ld=None):
    if path in {'/lia/', '/lia/record/', '/lia/changes/'}:
        body = '<nav class="license" aria-label="LIA editions and record"><a href="/lia/read/">Long-form</a><a href="/lia/record/">Excavation record</a><a href="/lia/changes/">Changes</a></nav>' + body
    ld = json_ld if json_ld and json_ld.lstrip().startswith('<script') else ('<script type="application/ld+json">' + json_ld + "</script>" if json_ld else "")
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title} | Edgeless Lab</title><meta name="description" content="{html.escape(description)}"><link rel="canonical" href="https://edgelesslab.com{path}"><meta property="og:type" content="article"><meta property="og:title" content="{title}"><meta property="og:description" content="{html.escape(description)}"><meta property="og:url" content="https://edgelesslab.com{path}"><meta property="og:image" content="https://edgelesslab.com/lia/og-image.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Latent Information Archaeology: finding in the intersections"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://edgelesslab.com/lia/og-image.png">{FONTS}<style>{CSS}</style>{ld}</head>
<body><a class="skip" href="#main-content">Skip to content</a><header class="masthead"><div class="bar"><a class="wordmark" href="/">Edgeless Lab<span>/ Latent Information Archaeology</span></a><nav aria-label="Main navigation"><a href="/field-notes/">Field Notes</a><a href="/lia/"{' aria-current="page"' if path == '/lia/' else ''}>LIA</a><a href="/blog/">Blog</a><a href="https://shop.edgelesslab.com">Shop</a></nav></div></header><main id="main-content" tabindex="-1">{body}</main><footer><div class="bar"><span>Edgeless Lab / public research studio</span><div><a href="/lia/">LIA index</a><a href="/field-notes/">Field Notes</a><a href="/about/">About</a></div></div></footer></body></html>'''


def build():
    import importlib.util
    spec = importlib.util.spec_from_file_location('lia_figures', ROOT / 'scripts/lia-figures.py')
    if spec is None or spec.loader is None:
        raise ImportError('Cannot load LIA figure renderer')
    figures = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(figures)
    OUT.mkdir(parents=True, exist_ok=True)
    intro = (CONTENT / 'lia-section-intro-v0.1.md').read_text()
    index = (CONTENT / 'lia-public-index-v0.1.md').read_text()
    note = (CONTENT / 'field-note-public-draft-v0.3.md').read_text()
    landing = '''<div class="hero"><div><div class="label">LIA / an Edgeless Lab research program</div><h1>Latent Information<br><em>Archaeology.</em></h1><p class="deck">Latent Information Archaeology studies the intersections between fields: useful, defensible connections across bodies of knowledge.</p></div><figure class="strata"><div>Across fields<br><em>Science, humanities, art, engineering</em></div><div>Map the connection<br><em>Prior art and disanalogies</em></div><div>Test it<br><em>A useful consequence, a discriminating test</em></div><figcaption>Evidence precedes assertion. Similarity is a lead, not proof.</figcaption></figure></div>'''
    landing += '<section class="intro reading">' + markdown(intro) + '</section>'
    landing += '''<section class="start-here" aria-labelledby="start-here-title"><h2 id="start-here-title">Start here</h2><ol>
<li><a href="/blog/latent-information-archaeology/">The short introduction</a><span>The 1986 fish-oil case that made the asymmetry concrete. Read this first.</span></li>
<li><a href="/lia/read/">The full field note</a><span>Case studies, an excavation method, and a research agenda at full length.</span></li>
<li><a href="/lia/building-an-instrument-that-can-say-no/">The methods note</a><span>How to read artifacts without turning a pattern into an unsupported story.</span></li>
</ol></section>
<section class="cards" aria-labelledby="lia-cards-title"><h2 id="lia-cards-title">Every LIA piece</h2>
<div class="filters" data-lia-filter role="group" aria-label="Filter LIA pieces by type">
<button type="button" class="is-active" data-filter="all" aria-pressed="true">All</button>
<button type="button" data-filter="intro" aria-pressed="false">Intro</button>
<button type="button" data-filter="field note" aria-pressed="false">Field note</button>
<button type="button" data-filter="methods" aria-pressed="false">Methods</button>
<button type="button" data-filter="case study" aria-pressed="false">Case study</button>
</div>
<div class="cards-grid">
<a class="card" data-lia-card data-type="field note" href="/lia/founding-text/"><span class="type">Field note</span><h3 class="card-title">LIA founding text, v0.1</h3><p>The short-form statement of the program: definition, thesis, and the boundary of what LIA claims.</p><time datetime="2026-11-25">25 November 2026</time></a>
<a class="card" data-lia-card data-type="field note" href="/lia/read/"><span class="type">Field note</span><h3 class="card-title">Latent Information Archaeology: The Full Field Note</h3><p>Case studies, an excavation method, and a research agenda. The long-form edition of the program.</p><time datetime="2026-11-27">27 November 2026</time></a>
<a class="card" data-lia-card data-type="methods" href="/lia/building-an-instrument-that-can-say-no/"><span class="type">Methods</span><h3 class="card-title">Building an Instrument That Can Say No</h3><p>How to read artifacts without turning a pattern into an unsupported story.</p><time datetime="2026-11-18">18 November 2026</time></a>
<a class="card" data-lia-card data-type="methods" href="/blog/openai-december-31-physics-claims/"><span class="type">Methods</span><h3 class="card-title">OpenAI's December 31 physics claims need receipts, not an agent vote</h3><p>A bounded two-paper source audit separates OpenAI’s physics/PDE claims from correctness, novelty and LIA classification.</p><time datetime="2026-12-31">31 December 2026</time></a>
<a class="card" data-lia-card data-type="intro" href="/blog/latent-information-archaeology/"><span class="type">Intro</span><h3 class="card-title">The Record Already Knows: Latent Information Archaeology</h3><p>A short introduction to the discipline, built around the 1986 fish-oil example.</p><time datetime="2026-12-05">5 December 2026</time></a>
<a class="card" data-lia-card data-type="case study" href="/blog/the-right-definition/"><span class="type">Case study</span><h3 class="card-title">The Right Definition: Forty-One Theorems, No Proofs, and the Excavation That Followed</h3><p>Forty-one claims, no proofs, and the excavation that followed.</p><time datetime="2026-12-09">9 December 2026</time></a>
<a class="card" data-lia-card data-type="case study" href="/blog/the-sky-already-recorded-it/"><span class="type">Case study</span><h3 class="card-title">The Sky Already Recorded It: One Star, Three Public Archives, and a Coupled Filter</h3><p>One star, three public archives, and a coupled filter.</p><time datetime="2026-12-13">13 December 2026</time></a>
<a class="card" data-lia-card data-type="case study" href="/blog/modernize-for-excavability/"><span class="type">Case study</span><h3 class="card-title">Modernize for Excavability: Why Latent Information Archaeology Is a Substrate Problem, Not a Team</h3><p>Why LIA is a substrate problem, not a team.</p><time datetime="2026-12-14">14 December 2026</time></a>
<a class="card" data-lia-card data-type="field note" href="/lia/record/"><span class="type">Field note</span><h3 class="card-title">The excavation record</h3><p>Candidates, evidence, tests, and the next question — updated as entries are added.</p><time datetime="2026-12-09">Updated 9 December 2026</time></a>
<a class="card" data-lia-card data-type="field note" href="/lia/changes/"><span class="type">Field note</span><h3 class="card-title">Revision history</h3><p>Founding text and long-form editions, traced to their published Git history.</p><time datetime="2026-12-08">Updated 8 December 2026</time></a>
</div>
<p class="license"><a href="/lia/record/">Excavation record</a> · <a href="/lia/changes/">Revision history</a> · <a href="/lia/source/">Public source</a></p>
</section>
<section class="glossary" aria-labelledby="glossary-title"><h2 id="glossary-title">Five classes of latent</h2><p>All five are defined in the <a href="/blog/latent-information-archaeology/#five-kinds-of-latent">short introduction</a>.</p><ol>
<li><strong>Archival</strong> — information explicitly recorded but subsequently forgotten, inaccessible, or overlooked.</li>
<li><strong>Relational</strong> — meaningful connections among artifacts that have not been recognized or documented together.</li>
<li><strong>Inferential</strong> — conclusions or hypotheses obtainable by combining observations, claims, or constraints.</li>
<li><strong>Contextual</strong> — previously known information whose relevance becomes apparent under different conditions or in a different domain.</li>
<li><strong>Representational</strong> — structure or associations encoded in a computational representation, such as an embedding or trained model, that require elicitation and independent verification.</li>
</ol></section>
<script>(function(){var f=document.querySelector('[data-lia-filter]');if(!f)return;f.addEventListener('click',function(e){var b=e.target.closest('button[data-filter]');if(!b)return;var v=b.dataset.filter;f.querySelectorAll('button[data-filter]').forEach(function(x){var on=x===b;x.classList.toggle('is-active',on);x.setAttribute('aria-pressed',on?'true':'false')});document.querySelectorAll('[data-lia-card]').forEach(function(c){c.hidden=v!=='all'&&c.dataset.type!==v;c.style.display=c.hidden?'none':''})})})();</script>'''
    # Keep the browsing path ahead of the tall figures on phone-sized screens.
    landing += figures.record_graph() + figures.reading_figures() + '<section class="index" data-lia-index>' + markdown(index) + '</section>'
    landing = landing.replace('https://github.com/thedavidmurray/latent-information-archaeology', '/lia/source/')
    hub_ld = lia_json_ld({"@context": "https://schema.org", "@type": "CollectionPage", "name": "Latent Information Archaeology (LIA)", "description": "A browsable index of Latent Information Archaeology: the founding text, full field note, methods note, excavation record, and posts that show the method in practice.", "url": "https://edgelesslab.com/lia/", "isPartOf": LIA_ORG, "publisher": LIA_ORG, "mainEntity": {"@type": "DefinedTermSet", "name": "Five classes of latent information", "hasDefinedTerm": LIA_TERMS}}) + lia_breadcrumbs("Latent Information Archaeology (LIA)", "/lia/")
    (OUT / 'index.html').write_text(page('Latent Information Archaeology (LIA)', CANONICAL_DEFINITION, '/lia/', landing, hub_ld))
    headings = re.findall(r'^## (.+)$', note, flags=re.M)
    toc = '<aside class="toc"><nav aria-label="In this field note"><div>IN THIS FIELD NOTE<ol>' + ''.join('<li><a href="#' + re.sub(r'[^a-z0-9]+', '-', h.lower()).strip('-') + '">' + html.escape(h) + '</a></li>' for h in headings) + '</ol></div></nav></aside>'
    body = DEFINITION_BLOCK + f'<header class="note-header"><div class="label">Field Notes / methodology / filed 2026.11.18</div><h1>{TITLE}</h1><p class="deck">A research-method field note about reading artifacts without turning a pattern into an unsupported story.</p></header><div class="note-layout">' + toc + '<article class="reading">' + markdown(note) + '</article></div>'
    dest = OUT / SLUG
    dest.mkdir(exist_ok=True)
    (dest / 'index.html').write_text(page(TITLE, 'A research-method field note about reading artifacts without turning a pattern into an unsupported story.', f'/lia/{SLUG}/', body, lia_json_ld({"@context": "https://schema.org", "@type": "ScholarlyArticle", "headline": TITLE, "description": "A research-method field note about reading artifacts without turning a pattern into an unsupported story.", "datePublished": "2026-11-18", "author": LIA_ORG, "publisher": LIA_ORG, "url": f"https://edgelesslab.com/lia/{SLUG}/", "mainEntityOfPage": {"@type": "WebPage", "@id": f"https://edgelesslab.com/lia/{SLUG}/"}}) + lia_breadcrumbs(TITLE, f"/lia/{SLUG}/")))
    founding = (CONTENT / 'LIA.md').read_text()
    filing = ('<aside class="filing-rail"><dl class="filing">'
              '<div><dt>Text</dt><dd>LIA v0.1, short form</dd></div>'
              '<div><dt>License</dt><dd><a href="https://creativecommons.org/licenses/by/4.0/" rel="license">CC BY 4.0</a></dd></div>'
              '<div><dt>Source</dt><dd><a href="/lia/founding-text/LIA.md">Pinned Markdown</a></dd></div>'
              '<div><dt>Markdown</dt><dd><a href="/lia/founding-text/LIA.md" download>Download LIA.md</a></dd></div>'
              '</dl></aside>')
    founding_body = DEFINITION_BLOCK + '<div class="note-layout founding-layout">' + filing + '<article class="reading founding-text">' + markdown(founding) + '</article></div>'
    dest = OUT / 'founding-text'
    dest.mkdir(exist_ok=True)
    (dest / 'index.html').write_text(page('LIA founding text', 'The founding statement of Latent Information Archaeology: definition, thesis, principles, and scope in the canonical v0.1 short form.', '/lia/founding-text/', founding_body, lia_json_ld({"@context": "https://schema.org", "@type": "ScholarlyArticle", "headline": "LIA founding text", "description": CANONICAL_DEFINITION, "datePublished": "2026-11-25", "author": LIA_ORG, "publisher": LIA_ORG, "url": "https://edgelesslab.com/lia/founding-text/", "mainEntityOfPage": {"@type": "WebPage", "@id": "https://edgelesslab.com/lia/founding-text/"}}) + lia_breadcrumbs("LIA founding text", "/lia/founding-text/")))
    (dest / 'LIA.md').write_bytes((CONTENT / 'LIA.md').read_bytes())
    print('Rendered /lia/, methods note and /lia/founding-text/ from four public Markdown inputs')


if __name__ == '__main__':
    build()
    import subprocess
    import sys
    subprocess.run([sys.executable, str(ROOT / 'scripts/build-lia-record.py')], check=True)
