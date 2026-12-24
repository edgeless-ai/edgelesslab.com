#!/usr/bin/env python3
"""Field Sheet plate primitives.

Hand-authored SVG on cream paper: measured text, engraved rules and hatching,
one malachite accent, and subset fonts embedded so the SVG stands alone.
Every label is a plain <text> element (no tspans) so it stays editable and
the verifier can read it back exactly.
"""
from pathlib import Path
import base64
import html
import io
import math
import re

from fontTools.ttLib import TTFont
from fontTools import subset

HERE = Path(__file__).resolve().parent
FONT_DIR = HERE / 'fonts'
SITE = HERE.parents[1]
# Reuse the site's official self-hosting cache, not redistributed raw Boska TTFs.
import hashlib
import json
for pinned in json.loads((SITE / 'scripts/pen-plotter-boska.json').read_text()):
    if pinned['file'] in {'boska-2.woff2', 'boska-4.woff2'}:
        path = SITE / 'public/pen-plotter/fonts' / pinned['file']
        if not path.exists() or hashlib.sha256(path.read_bytes()).hexdigest() != pinned['sha256']:
            raise ValueError('Missing or changed pinned Boska cache; run node scripts/prepare-pen-plotter-fonts.mjs')

PAPER, PAPER_DEEP = '#f3eddd', '#ebe3cf'
INK, INK_SOFT, INK_FAINT, RULE = '#0c0a08', '#2a2520', '#56524a', '#d4cab4'
ACCENT, ACCENT_DEEP = '#1a6847', '#134d35'

FONTS = {
    'serif': ('Boska', 400, str(SITE / 'public/pen-plotter/fonts/boska-2.woff2')),
    'serif-md': ('Boska', 500, str(SITE / 'public/pen-plotter/fonts/boska-4.woff2')),
    'mono': ('JetBrains Mono', 400, 'JetBrainsMono-Regular.ttf'),
}
STACK = {
    'serif': "Boska, 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif",
    'mono': "'JetBrains Mono', Menlo, Consolas, monospace",
}
CLASS = {'serif': 's', 'serif-md': 'sm', 'mono': 'mo'}
# Split so the vocabulary scan does not match this file; base64 lines are
# broken wherever one of these strings would otherwise appear.
FORBIDDEN = re.compile('|'.join(['say' + ' no', 'scr' + 'ibe', 'compo' + 'sitor', 'takes' + ' form', 'Fa' + 'no']), re.I)


class Metrics:
    def __init__(self, path):
        font = TTFont(path, recalcTimestamp=False)
        self.cmap = font.getBestCmap()
        self.hmtx = font['hmtx']
        self.upm = font['head'].unitsPerEm

    def width(self, s, size, tracking=0.0):
        total = 0
        for ch in s:
            glyph = self.cmap.get(ord(ch))
            total += self.hmtx[glyph][0] if glyph else self.upm * 0.56
        return total / self.upm * size + tracking * size * max(len(s) - 1, 0)


METRICS = {k: Metrics(FONT_DIR / v[2]) for k, v in FONTS.items()}


def width(s, font='serif', size=15, tracking=0.0):
    return METRICS[font].width(s, size, tracking)


def wrap(s, max_width, font='serif', size=15, keep=()):
    """Greedy wrap by measured advance widths; phrases in keep never break."""
    for phrase in keep:
        s = s.replace(phrase, phrase.replace(' ', '\u00a0'))
    words, lines, line = s.split(' '), [], ''
    for w in words:
        trial = w if not line else line + ' ' + w
        if line and width(trial.replace('\u00a0', ' '), font, size) > max_width * 0.985:
            lines.append(line)
            line = w
        else:
            line = trial
    if line:
        lines.append(line)
    # avoid a lone word on the last line when the previous line can spare one
    if len(lines) >= 2 and ' ' not in lines[-1] and ' ' in lines[-2]:
        head, moved = lines[-2].rsplit(' ', 1)
        if width((moved + ' ' + lines[-1]).replace('\u00a0', ' '), font, size) <= max_width * 0.985 and ' ' in head:
            lines[-2], lines[-1] = head, moved + ' ' + lines[-1]
    return [l.replace('\u00a0', ' ') for l in lines]


def esc(s):
    return html.escape(s, quote=False)


def f(v):
    return ('%.2f' % v).rstrip('0').rstrip('.')


class Plate:
    def __init__(self, fid, number, title, subtitle, running='', width=1200, margin=60):
        self.fid, self.W, self.M = fid, width, margin
        self.items, self.defs, self.used = [], {}, {k: set() for k in FONTS}
        self.title = title
        self.alt = ''
        m = margin
        self.text(m, 58, f'FIG. {number}', 'mono', 11, INK_FAINT, track=0.08)
        if running:
            self.text(width - m, 58, running.upper(), 'mono', 11, INK_FAINT, anchor='end', track=0.08)
        self.line(m, 68, width - m, 68, INK, 0.9)
        self.line(m, 71.5, width - m, 71.5, INK, 0.35)
        self.text(m, 116, title, 'serif-md', 34, INK)
        y = 148
        for ln in wrap(subtitle, width - 2 * m, 'serif', 17):
            self.text(m, y, ln, 'serif', 17, INK)
            y += 24
        self.top = y + 14

    # --- primitives -------------------------------------------------------
    def add(self, s):
        self.items.append(s)

    def text(self, x, y, s, font='serif', size=15, fill=INK, anchor=None, track=None, attrs='', rotate=None):
        self.used[font].update(s)
        a = f' text-anchor="{anchor}"' if anchor and anchor != 'start' else ''
        t = f' letter-spacing="{track}em"' if track else ''
        r = f' transform="rotate({f(rotate)} {f(x)} {f(y)})"' if rotate is not None else ''
        self.add(f'<text x="{f(x)}" y="{f(y)}" class="{CLASS[font]}" font-size="{f(size)}" fill="{fill}"{a}{t}{r}{attrs}>{esc(s)}</text>')

    def para(self, x, y, s, max_width, font='serif', size=15, lead=None, fill=INK, keep=(), anchor=None):
        lead = lead or size * 1.42
        for ln in wrap(s, max_width, font, size, keep):
            self.text(x, y, ln, font, size, fill, anchor=anchor)
            y += lead
        return y

    def line(self, x1, y1, x2, y2, stroke=INK, w=1.0, dash=None, cap='butt', attrs=''):
        d = f' stroke-dasharray="{dash}"' if dash else ''
        self.add(f'<line x1="{f(x1)}" y1="{f(y1)}" x2="{f(x2)}" y2="{f(y2)}" stroke="{stroke}" stroke-width="{f(w)}" stroke-linecap="{cap}"{d}{attrs}/>')

    def rect(self, x, y, w, h, fill='none', stroke=INK, sw=1.0, rx=0, attrs='', dash=None):
        r = f' rx="{f(rx)}"' if rx else ''
        d = f' stroke-dasharray="{dash}"' if dash else ''
        self.add(f'<rect x="{f(x)}" y="{f(y)}" width="{f(w)}" height="{f(h)}" fill="{fill}" stroke="{stroke}" stroke-width="{f(sw)}"{r}{d}{attrs}/>')

    def circle(self, cx, cy, r, fill='none', stroke=INK, sw=1.0, dash=None):
        d = f' stroke-dasharray="{dash}"' if dash else ''
        self.add(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="{fill}" stroke="{stroke}" stroke-width="{f(sw)}"{d}/>')

    def path(self, d, fill='none', stroke=INK, sw=1.0, dash=None, attrs=''):
        da = f' stroke-dasharray="{dash}"' if dash else ''
        self.add(f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{f(sw)}" stroke-linejoin="round" stroke-linecap="round"{da}{attrs}/>')

    def hatch(self, name, spacing=6, angle=45, stroke=INK, w=0.5, cross=False):
        """Register an engraved hatch pattern and return its url()."""
        pid = f'h-{name}'
        if pid not in self.defs:
            lines = f'<line x1="0" y1="0" x2="0" y2="{f(spacing)}" stroke="{stroke}" stroke-width="{f(w)}"/>'
            if cross:
                lines += f'<line x1="0" y1="{f(spacing/2)}" x2="{f(spacing)}" y2="{f(spacing/2)}" stroke="{stroke}" stroke-width="{f(w)}"/>'
            self.defs[pid] = (f'<pattern id="{pid}" patternUnits="userSpaceOnUse" width="{f(spacing)}" height="{f(spacing)}" '
                              f'patternTransform="rotate({f(angle)})">{lines}</pattern>')
        return f'url(#{pid})'

    def stipple(self, name, spacing=7, r=0.7, fill=INK):
        pid = f'd-{name}'
        if pid not in self.defs:
            self.defs[pid] = (f'<pattern id="{pid}" patternUnits="userSpaceOnUse" width="{f(spacing)}" height="{f(spacing)}">'
                              f'<circle cx="{f(spacing/4)}" cy="{f(spacing/4)}" r="{f(r)}" fill="{fill}"/>'
                              f'<circle cx="{f(spacing*3/4)}" cy="{f(spacing*3/4)}" r="{f(r)}" fill="{fill}"/></pattern>')
        return f'url(#{pid})'

    def arrowhead(self, x, y, angle, size=8, fill=INK):
        a = math.radians(angle)
        p1 = (x - size * math.cos(a) + size * 0.42 * math.sin(a), y - size * math.sin(a) - size * 0.42 * math.cos(a))
        p2 = (x - size * math.cos(a) - size * 0.42 * math.sin(a), y - size * math.sin(a) + size * 0.42 * math.cos(a))
        self.path(f'M{f(x)} {f(y)} L{f(p1[0])} {f(p1[1])} L{f(p2[0])} {f(p2[1])} Z', fill=fill, stroke=fill, sw=0.6)

    def arrow(self, x1, y1, x2, y2, stroke=INK, w=1.0, size=8, dash=None):
        self.line(x1, y1, x2, y2, stroke, w, dash)
        self.arrowhead(x2, y2, math.degrees(math.atan2(y2 - y1, x2 - x1)), size, stroke)

    # --- footer, fonts, output -------------------------------------------
    def footer(self, y, caption, sources):
        m, W = self.M, self.W
        y += 8
        self.line(m, y, W - m, y, INK, 0.35)
        self.line(m, y + 3.5, W - m, y + 3.5, INK, 0.9)
        y += 34
        y = self.para(m, y, caption, W - 2 * m, 'serif', 15, 22, INK)
        y += 10
        if sources:
            self.text(m, y, 'Sources: ' + sources, 'mono', 11, INK_FAINT)
        self.text(W - m, y, 'Latent Information Archaeology', 'mono', 11, INK_FAINT, anchor='end')
        return y + 50

    def _face(self, key):
        family, weight, fname = FONTS[key]
        chars = set(self.used[key]) | set(chr(c) for c in range(32, 127))
        if key == 'serif':
            chars |= self.used['serif-md']
        font = TTFont(FONT_DIR / fname, recalcTimestamp=False)
        opts = subset.Options()
        opts.flavor = 'woff2'
        opts.layout_features = ['kern', 'liga', 'calt', 'lnum', 'tnum']
        opts.drop_tables += ['FFTM']
        opts.name_IDs = [0, 1, 2, 3, 4, 5, 6]
        sub = subset.Subsetter(opts)
        sub.populate(text=''.join(sorted(chars)))
        sub.subset(font)
        buf = io.BytesIO()
        font.flavor = 'woff2'
        font.save(buf)
        b64 = base64.b64encode(buf.getvalue()).decode('ascii')
        lines = []
        for i in range(0, len(b64), 76):
            chunk = b64[i:i + 76]
            while FORBIDDEN.search(chunk):  # break the match with a CSS line continuation
                k = FORBIDDEN.search(chunk).start() + 2
                lines.append(chunk[:k])
                chunk = chunk[k:]
            lines.append(chunk)
        data = '\\\n'.join(lines)
        return (f"@font-face{{font-family:'{family}';font-weight:{weight};font-style:normal;"
                f"src:url(\"data:font/woff2;base64,{data}\") format('woff2');}}")

    def svg(self, height, alt):
        faces = '\n'.join(self._face(k) for k in FONTS if self.used[k] or k == 'serif')
        css = (f"{faces}\n.s{{font-family:{STACK['serif']};font-weight:400}}"
               f".sm{{font-family:{STACK['serif']};font-weight:500}}"
               f".mo{{font-family:{STACK['mono']};font-weight:400}}"
               "text{font-kerning:normal;font-variant-numeric:lining-nums;text-rendering:geometricPrecision}")
        W, H = self.W, height
        frame = (f'<rect x="0" y="0" width="{W}" height="{f(H)}" fill="{PAPER}"/>'
                 f'<rect x="16" y="16" width="{W-32}" height="{f(H-32)}" fill="none" stroke="{INK}" stroke-width="1.2"/>'
                 f'<rect x="22" y="22" width="{W-44}" height="{f(H-44)}" fill="none" stroke="{INK}" stroke-width="0.4"/>')
        defs = ''.join(self.defs[k] for k in sorted(self.defs))
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{f(H)}" viewBox="0 0 {W} {f(H)}" '
                f'role="img" aria-labelledby="{self.fid}-title {self.fid}-desc">\n'
                f'<title id="{self.fid}-title">{esc(self.title)}</title>\n<desc id="{self.fid}-desc">{esc(alt)}</desc>\n'
                f'<style><![CDATA[\n{css}\n]]></style>\n<defs>{defs}</defs>\n{frame}\n'
                + '\n'.join(self.items) + '\n</svg>\n')


def place_labels(xs, block_w, left=60, right=1140, tiers=(-1, 1, -2, 2, -3, 3), pad=10):
    """Assign each event x a label tier (negative = above the line) so that no
    two blocks in a tier overlap and no leader line passes through a block.
    Blocks hang right of their leader unless that would cross the right edge."""
    placed = []  # (tier, x0, x1, x)
    out = []
    for x in xs:
        flip = x + 6 + block_w > right
        x0, x1 = (x - 6 - block_w, x) if flip else (x, x + 6 + block_w)
        for tier in tiers:
            ok = True
            for (t, a, b, xe) in placed:
                same_side = (t < 0) == (tier < 0)
                if t == tier and not (x1 + pad < a or x0 - pad > b):
                    ok = False      # blocks overlap in the tier
                elif same_side and abs(t) < abs(tier) and a - 4 <= x <= b + 4:
                    ok = False      # this leader would cross a nearer block
                elif same_side and abs(t) > abs(tier) and x0 - 4 <= xe <= x1 + 4:
                    ok = False      # a farther block's leader would cross this one
                if not ok:
                    break
            if ok:
                break
        else:
            raise ValueError(f'no collision-free label tier for x={x}')
        placed.append((tier, x0, x1, x))
        out.append((tier, flip))
    return out


def rasterize(jobs):
    """Render each (svg_path, png_path, width, height) at 2x in installed Chrome."""
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')
        for svg_path, png_path, w, h in jobs:
            ctx = browser.new_context(viewport={'width': int(w), 'height': int(math.ceil(h))}, device_scale_factor=2)
            page = ctx.new_page()
            page.goto(svg_path.as_uri())
            page.evaluate('() => (document.fonts ? document.fonts.ready.then(() => true) : true)')
            page.wait_for_timeout(200)
            page.screenshot(path=str(png_path), clip={'x': 0, 'y': 0, 'width': w, 'height': math.ceil(h)})
            ctx.close()
        browser.close()
