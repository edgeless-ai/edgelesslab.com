#!/usr/bin/env python3
"""Rebuild R1 from the pinned record. No network access is required."""
import argparse
from collections import Counter, defaultdict
from contextlib import contextmanager
import json
import math
from pathlib import Path
import sys
from xml.sax.saxutils import quoteattr

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parent))
from plate import ACCENT, INK, INK_FAINT, PAPER, RULE, Plate, rasterize, width, wrap


CLASSES = ('Archival', 'Relational', 'Inferential', 'Contextual', 'Representational')
CLASS_IDS = tuple(name.lower() for name in CLASSES)
TYPES = ('example', 'counterfactual', 'submission', 'rediscovery', 'practice')
STATUSES = ('candidate', 'corroborated', 'validated', 'rediscovered', 'rejected', 'unresolved')


def class_ids(node):
    values = node['latency_class']
    values = values.split(', ') if isinstance(values, str) else values
    if not values or len(set(values)) != len(values) or set(values).difference(CLASS_IDS):
        raise ValueError(f"Invalid latency_class on {node['id']}: {values!r}")
    return values


def read_record(path):
    data = json.loads(path.read_text(encoding='utf-8'))
    entries = json.loads((HERE.parents[2] / 'public/lia/data/entries.json').read_text())
    live_ids = {node['id'] for node in entries}
    board_ids = [node['id'] for node in data.get('pending_entries', [])]
    if len(set(board_ids)) != len(board_ids):
        raise ValueError('Duplicate node ID in pending_entries')
    pending = set()
    lineage = list(data['lineage'])
    for node in data.get('pending_entries', []):
        if node.get('kind') == 'lineage':
            lineage.append(node)
        elif node['id'] not in live_ids:
            entries.append(node)
            pending.add(node['id'])
    experiments = data['experiments']
    ids = [n['id'] for n in entries + experiments + lineage]
    if len(set(ids)) != len(ids):
        raise ValueError('Duplicate node ID')
    for node in entries:
        class_ids(node)
        # Practice examples make no §8 finding and carry no status.
        allowed = ('',) if node['type'] == 'practice' else STATUSES
        if node['type'] not in TYPES or node['status'] not in allowed:
            raise ValueError(f"Invalid entry type or status on {node['id']}")
    for node in lineage:
        class_ids(node)
        if 'status' in node:
            raise ValueError(f"Lineage node {node['id']} has a record status")
    entry_ids = {e['id'] for e in entries}
    if any(ex['entry_id'] not in entry_ids for ex in experiments):
        raise ValueError('Experiment refers to a missing entry')
    return entries, pending, sorted(lineage, key=lambda n: (n['year'], n['id'])), experiments


def attributes(**attrs):
    return ''.join(f' {key}={quoteattr(str(val))}' for key, val in attrs.items())


@contextmanager
def group(p, **attrs):
    p.add('<g' + attributes(**attrs) + '>')
    yield
    p.add('</g>')


def heading(p, x, y, label):
    p.text(x, y, label.upper(), 'mono', 11, INK_FAINT, track=0.08)


def entry_mark(p, x, y, node):
    status, kind = node['status'], node['type']
    if kind == 'practice':
        # No status ring: a faint dotted outline around an open square.
        p.circle(x, y, 10, PAPER, INK_FAINT, 1.2, dash='1 2.5')
        p.rect(x-3.2, y-3.2, 6.4, 6.4, PAPER, INK, 1)
        return
    solid = status in ('corroborated', 'validated')
    foreground = PAPER if solid else INK
    p.circle(x, y, 10, INK if solid else PAPER, INK, 1.5, dash='3 2' if status == 'unresolved' else None)
    if status == 'rediscovered':
        p.circle(x, y, 7.7, 'none', INK, 0.8)
    if kind == 'example':
        p.rect(x-3.2, y-3.2, 6.4, 6.4, foreground, foreground, 0.6)
    elif kind == 'counterfactual':
        p.path(f'M{x} {y-5} l4.4 5 -4.4 5 -4.4 -5 Z', foreground, foreground, 0.6)
    elif kind == 'submission':
        p.circle(x, y, 3.6, foreground, foreground, 0.6)
    else:
        p.path(f'M{x} {y-4.8} l4.6 8.2 h-9.2 Z', foreground, foreground, 0.6)
    if status == 'rejected':
        p.line(x-8.6, y+8.6, x+8.6, y-8.6, INK, 1.8)


def entry_layout(entries, experiments, top, label_width, mobile):
    """Measure each block including its experiment nodes before placing edges."""
    by_entry = defaultdict(list)
    for experiment in experiments:
        by_entry[experiment['entry_id']].append(experiment)
    rows = []
    for index, node in enumerate(entries, 1):
        title = wrap(node['title'], label_width, 'serif-md', 19 if mobile else 24)
        step = 23 if mobile else 28
        baseline = top + 33
        meta_y = baseline + step * (len(title)-1) + 23
        row = dict(node=node, number=index, top=top, title=title, title_y=baseline,
                   step=step, meta_y=meta_y, port_y=baseline-6, experiments=[])
        bottom = meta_y
        for ex in by_entry[node['id']]:
            lines = wrap(ex['title'], label_width-20, 'serif', 16)
            start = bottom + 28
            row['experiments'].append((ex, start, lines))
            bottom = start + len(lines)*20
        row['bottom'] = bottom + 14
        rows.append(row)
        top = row['bottom'] + 19
    return rows, top


def draw_entry(p, row, x, port_x, port_y, pending, mobile):
    n = row['node']
    number = f"#{row['number']}"
    if mobile:
        p.text(x, port_y+4, number, 'mono', 13)
        entry_mark(p, 82, port_y, n)
    p.text(x, row['top']+9, number, 'mono', 11)
    p.text(x+width(number, 'mono', 11)+9, row['top']+9, n['id'], 'mono', 11, INK_FAINT)
    for i, line in enumerate(row['title']):
        p.text(x, row['title_y']+i*row['step'], line, 'serif-md', 19 if mobile else 24)
    y = row['meta_y']
    meta = 'practice example' if n['type'] == 'practice' else n['type'] + '  ·  ' + n['status']
    p.text(x, y, meta, 'mono', 11, INK_FAINT)
    if n['id'] in pending:
        p.text(x+width(meta, 'mono', 11)+12, y, 'pending', 'mono', 11)
    entry_mark(p, port_x, row['port_y'], n)
    p.line(x, row['bottom'], port_x+10, row['bottom'], RULE, 0.7)


def draw_experiments(p, rows, x, port_x):
    with group(p, id='experiments'):
        for row in rows:
            if not row['experiments']:
                continue
            start_y = row['port_y']+10
            for ex, y, lines in row['experiments']:
                ex_id, entry_id = ex['id'], ex['entry_id']
                with group(p, **{'data-id': ex_id}):
                    p.path(f'M{port_x} {start_y} V{y-3} h-12', stroke=INK_FAINT, sw=0.9,
                           attrs=attributes(**{'data-experiment': ex_id, 'data-entry': entry_id}))
                    p.rect(port_x-20, y-7, 8, 8, PAPER, INK, 1)
                    p.text(x+13, y, 'EXPERIMENT', 'mono', 11, INK_FAINT)
                    p.text(x+92, y, ex_id, 'mono', 11)
                    for i, line in enumerate(lines, 1):
                        p.text(x+13, y+20*i, line, 'serif', 16)
                start_y = y-3


def caption(entries, pending, lineage, experiments):
    sentences = []
    for n in entries:
        names = ' and '.join(c.title() for c in class_ids(n))
        state = 'pending ' if n['id'] in pending else ''
        kind = 'practice example, no status' if n['type'] == 'practice' else f"{n['type']}, {n['status']}"
        sentences.append(f"{n['title']} ({state}{kind}) connects to {names}.")
    empty = [c for c in CLASSES if not any(c.lower() in class_ids(n) for n in entries)]
    if empty:
        sentences.append('Empty classes: ' + ', '.join(empty) + '.')
    for n in lineage:
        names = ' and '.join(c.title() for c in class_ids(n))
        sentences.append(f"{n['author']} ({n['year']}) is linked to {names} as lineage.")
    titles = {n['id']: n['title'] for n in entries}
    for ex in experiments:
        sentences.append(f"Experiment {ex['id']}, {ex['title']}, attaches to {titles[ex['entry_id']]}.")
    return ' '.join(sentences)


def draw_lineage(p, lineage, class_centres, class_x, top, mobile):
    """Route dashed branches through the outer gutter, clear of record edges."""
    x = p.M
    heading(p, x, top, 'Intellectual lineage')
    used = [key for key in CLASS_IDS if any(key in class_ids(n) for n in lineage)]
    gutter_x = p.W-x+8
    columns = 2
    col_width = (p.W-2*x)/columns
    body = top+31
    with group(p, id='lineage'):
        for i in range(0, len(lineage), columns):
            band = lineage[i:i+columns]
            max_bottom = body
            for j, n in enumerate(band):
                nx = x+j*col_width+3
                lines = wrap(n['title'], col_width-12, 'serif', 17 if mobile else 20)
                with group(p, **{'data-id': n['id']}):
                    for c in class_ids(n):
                        index = used.index(c)
                        lane = gutter_x + 2*index
                        cy = class_centres[c]
                        bend = cy+25
                        # Travel under the class label before entering the margin.
                        d = f'M{class_x} {cy+6} V{bend} H{lane} V{body} H{nx}'
                        p.path(d, stroke=INK_FAINT, sw=0.8, dash='3 5',
                               attrs=attributes(**{'data-lineage': n['id'], 'data-class': c}))
                    p.circle(nx, body, 3, PAPER, INK, 0.9)
                    p.text(nx-3, body+25, f"{n['author']} {n['year']}", 'serif-md', 18 if mobile else 23)
                    for k, line in enumerate(lines):
                        p.text(nx-3, body+50+k*21, line, 'serif', 17 if mobile else 20)
                max_bottom = max(max_bottom, body+50+(len(lines)-1)*21)
            body = max_bottom + 30
    return body


def render(record, mobile):
    entries, pending, lineage, experiments = record
    fid = 'R1-mobile' if mobile else 'R1'
    paper_width, m = (375, 36) if mobile else (1080, 50)
    counts = Counter(c for n in entries for c in class_ids(n))
    links = sum(counts.values())
    subtitle = (f'{len(entries)} record {"entry" if len(entries) == 1 else "entries"}'
                f'  ·  {links} class {"link" if links == 1 else "links"}')
    p = Plate(fid, 'R1', 'The LIA record graph', subtitle, running='Excavation record',
              width=paper_width, margin=m)
    ex = 82 if mobile else 492
    cx = 184 if mobile else 749
    right = paper_width-m
    port_x = right-10 if mobile else ex
    label_width = port_x-m-20
    graph_top = p.top+25
    heading(p, m, p.top, 'Entries')
    heading(p, cx-5, p.top, 'Latency classes')

    if mobile:
        span = max(226, 44*(len(entries)-1))
        class_y = [graph_top+12+i*span/4 for i in range(5)]
        port_ys = [graph_top+12+(i+0.5)*(span+20)/len(entries) for i in range(len(entries))]
        end = max(class_y[-1]+42, max(port_ys, default=graph_top)+24)
    else:
        rows, bottom = entry_layout(entries, experiments, graph_top, label_width, False)
        end = max(bottom, graph_top+296)
        class_y = [graph_top+20+i*(end-graph_top-60)/4 for i in range(5)]
        port_ys = [row['port_y'] for row in rows]
    class_centres = dict(zip(CLASS_IDS, class_y))
    with group(p, id='edges'):
        for n, y in zip(entries, port_ys):
            for c in class_ids(n):
                ty = class_centres[c]
                dx = (cx-ex)*0.48
                d = f'M{ex+10} {y} C{ex+dx} {y} {cx-dx} {ty} {cx-7} {ty}'
                p.path(d, stroke=INK, sw=1.15,
                       attrs=attributes(**{'data-entry': n['id'], 'data-class': c}))
    with group(p, id='classes'):
        for name, y in zip(CLASSES, class_y):
            c, count = name.lower(), counts[name.lower()]
            colour = ACCENT if count else INK_FAINT
            with group(p, **{'data-id': c}):
                p.circle(cx, y, 6.5, colour if count else PAPER, colour, 1.1)
                p.text(cx+16, y+4, name, 'serif-md', 18 if mobile else 26, colour)
                count_label = f'{count} {"entry" if count == 1 else "entries"}'
                p.text(cx+16, y+20, count_label, 'mono', 11, colour)
    p.line(m, end+2, right, end+2, INK, 0.65)
    next_y = draw_lineage(p, lineage, class_centres, cx, end+28, mobile)
    if mobile:
        p.line(m, next_y, right, next_y, INK, 0.65)
        heading(p, m, next_y+25, 'Entry register')
        rows, next_y = entry_layout(entries, experiments, next_y+42, label_width, True)
    with group(p, id='entries'):
        for row, port_y in zip(rows, port_ys):
            n = row['node']
            attrs = {'data-id': n['id'], 'data-type': n['type']}
            if n['type'] != 'practice':
                attrs = {'data-id': n['id'], 'data-status': n['status'], 'data-type': n['type']}
            with group(p, **attrs):
                draw_entry(p, row, m, port_x, port_y, pending, mobile)
    draw_experiments(p, rows, m, port_x)

    key = ('Inner shapes mark entry types. Outer rings mark status; faint dotted rings mark practice examples, '
           'which carry none. Dashed lines trace intellectual lineage.')
    if mobile:
        bottom = p.para(m, next_y+9, key, right-m, size=15, lead=20)
        height = math.ceil(bottom+32)
    else:
        height = math.ceil(p.footer(next_y, key, 'LIA excavation record and lineage references'))
    alt = caption(*record)
    if mobile:
        alt = 'Numbered nodes refer to the entry register below the graph. ' + alt
    return fid, p.svg(height, alt), paper_width, height, alt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=HERE/'record-graph-input.json')
    parser.add_argument('--output-dir', type=Path, default=HERE)
    args = parser.parse_args()
    record = read_record(args.input)
    output = args.output_dir.resolve()
    output.mkdir(parents=True, exist_ok=True)
    jobs, alts = [], {}
    for mobile in (False, True):
        fid, svg, w, h, alt = render(record, mobile)
        path = output/(fid+'.svg')
        path.write_text(svg, encoding='utf-8')
        jobs.append((path, output/(fid+'.png'), w, h))
        alts[fid] = alt
    rasterize(jobs)
    (output/'alt.json').write_text(json.dumps(alts, indent=2, ensure_ascii=False)+'\n', encoding='utf-8')
    for svg, png, w, h in jobs:
        print(f'{svg.name} {w}×{h} · {png.name} {2*w}×{2*h}')


if __name__ == '__main__':
    main()
