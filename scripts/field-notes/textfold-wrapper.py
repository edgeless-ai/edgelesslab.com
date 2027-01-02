#!/usr/bin/env python3
"""Five-level paragraph folds using TextFold's native pipeline and local Codex CLI.

Raw responses and native token ladders are retained, never editorially corrected.
"""
import argparse
from datetime import datetime, timezone
import hashlib
from html import escape
import importlib.metadata
import json
from pathlib import Path
import re
import sys

from bs4 import BeautifulSoup
from markdown_it import MarkdownIt
from textfold import fold, ladder, llm
from textfold.parse import Doc, add_unit
from textfold.tokens import plain, split_sentences, tokenize_text


def parse_markdown(text: str) -> list[dict]:
    """Return prose paragraphs (including list prose), with heading and global index.

    Inline Markdown is flattened; fenced code, tables and HTML blocks are excluded.
    The corpus preparation records this same prose-only adaptation explicitly.
    """
    md = MarkdownIt('commonmark', {'html': False})
    tokens = md.parse(text)
    section = 'Introduction'
    records = []
    for i, token in enumerate(tokens):
        if token.type == 'heading_open':
            section = BeautifulSoup(md.renderer.renderInline(tokens[i + 1].children, md.options, {}), 'html.parser').get_text()
        elif token.type == 'paragraph_open':
            inline = tokens[i + 1]
            rendered = md.renderer.renderInline(inline.children, md.options, {})
            paragraph = BeautifulSoup(rendered, 'html.parser').get_text()
            paragraph = re.sub(r'\s+', ' ', paragraph).strip()
            if paragraph:
                records.append({'section': section, 'paragraph_index': len(records), 'text': paragraph})
    if not records:
        raise ValueError('Markdown has no prose paragraphs')
    return records


def sentences(text: str) -> list[str]:
    """TextFold sentence boundaries, retaining its text rendering semantics."""
    tokens = tokenize_text(text)
    return [plain(tokens[a:b], {}) for a, b in split_sentences(tokens)]


def validate_fold(records: list[dict]) -> None:
    """Reject incomplete levels and Brief sentences not extracted verbatim in order."""
    if not isinstance(records, list) or not records:
        raise ValueError('Expected a nonempty array')
    for index, record in enumerate(records):
        if not isinstance(record, dict) or record.get('paragraph_index') != index:
            raise ValueError(f'Paragraph {index}: nonsequential index')
        if not isinstance(record.get('section'), str) or not record['section'].strip():
            raise ValueError(f'Paragraph {index}: missing section')
        levels = record.get('levels')
        if not isinstance(levels, dict) or set(levels) != set('12345'):
            raise ValueError(f'Paragraph {index}: expected all five levels')
        if any(not isinstance(v, str) or not v.strip() for v in levels.values()):
            raise ValueError(f'Paragraph {index}: empty or nontext level')
        full = re.sub(r'\s+', ' ', levels['1']).strip()
        brief = sentences(levels['2'])
        if not 1 <= len(brief) <= 3:
            raise ValueError(f'Paragraph {index}: Brief must have 1–3 sentences')
        full_sentences = [re.sub(r'\s+', ' ', s).strip() for s in sentences(levels['1'])]
        sentence_cursor = 0
        cursor = 0
        for sentence in brief:
            sentence = re.sub(r'\s+', ' ', sentence).strip()
            try:
                sentence_cursor = full_sentences.index(sentence, sentence_cursor) + 1
            except ValueError:
                raise ValueError(f'Paragraph {index}: non-verbatim Brief sentence') from None
            location = full.find(sentence, cursor)
            if location < 0:
                raise ValueError(f'Paragraph {index}: non-verbatim Brief')
            cursor = location + len(sentence)


def make_document(paragraphs: list[dict], title: str) -> dict:
    """One native TextFold unit per source prose paragraph; no long-paragraph split."""
    doc = Doc({'id': 'comparison', 'title': title, 'lang': 'en'})
    current = None
    for paragraph in paragraphs:
        if current != paragraph['section']:
            current = paragraph['section']
            doc.open_chunk(f'c{len(doc.chunks)}', '', current, escape(current), 2)
        uid = f'p{paragraph["paragraph_index"]}'
        element = BeautifulSoup('<p>' + escape(paragraph['text']) + '</p>', 'html.parser').p
        if add_unit(doc, element, 'para', uid=uid) != uid:
            raise ValueError(f'Could not parse paragraph {uid}')
    return doc.json()


def generate_ladders(doc: dict, spec: dict, output_dir: Path) -> None:
    """Native prompt/call/assembly with explicit all-paragraph experiment policy.

    Unlike ladder.build, do not delete invalid responses or silently sanitize
    evidence. The native prompt suppresses short paragraphs; this experiment
    requires written levels for those too. Preserve that prompt change explicitly.
    """
    suppression = '- A unit that is not a passage of the text (a label, a heading read as a line of text, an author\'s note or address, a date), or that is already as short as its takeaway would be, stays as written: give its takeaway, topic and reason as "".'
    all_paragraphs = '- Experiment policy: EVERY unit is a source prose paragraph. Supply a nonempty AI-written takeaway and topic even for short paragraphs or lead-ins; do not add facts from omitted code. Reason may be empty for a short sentence. Never suppress a unit.'
    for chunk in doc['chunks']:
        for part_index, uids in enumerate(ladder.parts(chunk)):
            part = {**chunk, 'units': uids}
            prompt = ladder.prompt_for(doc, part)
            if prompt.count(suppression) != 1:
                raise ValueError('Unsupported TextFold prompt version: suppression rule changed')
            prompt = prompt.replace(suppression, all_paragraphs)
            name = f'{chunk["id"]}-{part_index}'
            prompts = output_dir / 'prompts'
            prompts.mkdir(exist_ok=True)
            (prompts / f'{name}.txt').write_text(prompt, encoding='utf-8')
            (prompts / f'{name}.units.json').write_text(json.dumps(uids) + '\n', encoding='utf-8')
            rec, _ = llm.call(prompt, ladder.SCHEMA, spec, output_dir / 'raw',
                              force=True, system=llm.system_for(doc['meta']))
            units = rec['out'].get('units') if isinstance(rec['out'], dict) else None
            expected = [f'U{i}' for i in range(len(uids))]
            if not isinstance(units, list) or [u.get('id') for u in units] != expected:
                raise ValueError(f'{name}: response must contain every unit once, in order')
            for uid, response in zip(uids, units):
                evidence = response.get('evidence')
                sentence_count = len(doc['units'][uid]['sents'])
                if (not isinstance(evidence, list) or not 1 <= len(evidence) <= 3
                        or any(type(i) is not int or not 0 <= i < sentence_count for i in evidence)
                        or evidence != sorted(set(evidence))):
                    raise ValueError(f'{uid}: invalid raw evidence selection')
                if any(not isinstance(response.get(key), str) or not response[key].strip()
                       for key in ('takeaway', 'topic')):
                    raise ValueError(f'{uid}: missing AI takeaway/topic')
                doc['units'][uid]['lad'] = ladder.assemble(doc['units'][uid], response, doc['atoms'], spec['id'])
            print(f'  ✓ {name}: {len(uids)} AI paragraph ladders', file=sys.stderr)


def fold_markdown(input_path: Path, run_id: str, model: str,
                  temperature: float | None, *, output_dir: Path) -> list[dict]:
    """Generate fresh native TextFold ladders; preserve responses and a metadata sidecar.

    Codex exposes no temperature control: None records provider-default, while numeric
    requests fail rather than claim a setting that was never applied.
    """
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]{0,79}', run_id):
        raise ValueError('run_id must be a safe 1–80 character identifier')
    if temperature is not None:
        raise ValueError('Codex does not expose temperature; omit --temperature (recorded null)')
    if not model or model.strip() != model:
        raise ValueError('An explicit model name is required')
    source = input_path.read_bytes()
    paragraphs = parse_markdown(source.decode('utf-8'))
    doc = make_document(paragraphs, input_path.stem)
    output_dir.mkdir(parents=True, exist_ok=False)
    spec = {'id': f'codex/openai/{model}', 'kind': 'agent', 'runtime': 'codex', 'model': model, 'effort': None}
    metadata = {
        'run_id': run_id, 'model': model, 'provider': 'OpenAI via local authenticated Codex CLI',
        'temperature': temperature, 'temperature_policy': 'provider-default; CLI offers no control',
        'textfold_version': importlib.metadata.version('textfold'),
        'source_file': input_path.name, 'source_sha256': hashlib.sha256(source).hexdigest(),
        'created_at': datetime.now(timezone.utc).isoformat(), 'cache_policy': 'force=True; fresh directory per run',
        'schema': '[{section, paragraph_index, levels:{1,2,3,4,5}}]',
        'author_levels': ['1', '2'], 'ai_levels': ['3', '4', '5'],
        'parsing': 'CommonMark prose only; inline markup flattened; global zero-based paragraph_index',
        'prompt_policy': 'all-paragraphs-v1: native TextFold suppression rule replaced; prompts retained',
        'status': 'running',
    }
    def write(name, data):
        (output_dir / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    write('metadata.json', metadata)
    try:
        # Keep native responses even when validation rejects their evidence.
        generate_ladders(doc, spec, output_dir)
        write('native.json', doc)
        if doc.get('gaps'):
            raise ValueError(f'TextFold returned generation gaps: {doc["gaps"]}')
        result = []
        for paragraph in paragraphs:
            uid = f'p{paragraph["paragraph_index"]}'
            if doc['units'][uid]['lad'].get('model') == 'local':
                raise ValueError(f'{uid}: TextFold used a local extractive fallback, not AI')
            native = fold.unit(doc, uid)
            result.append({'section': paragraph['section'], 'paragraph_index': paragraph['paragraph_index'],
                           'levels': {'1': paragraph['text'], '2': ' '.join(native['brief']),
                                      '3': native['key'], '4': native['takeaway'], '5': native['topic']}})
        # Preserve even a rejected export for honest inspection, never silently repair it.
        write('fold.raw.json', result)
        validate_fold(result)
        metadata.update(status='complete', paragraphs=len(result),
                        fold_sha256=hashlib.sha256((output_dir / 'fold.raw.json').read_bytes()).hexdigest())
        write('metadata.json', metadata)
        return result
    except Exception:
        write('native.json', doc)
        metadata['status'] = 'failed; inspect retained raw responses/native export'
        write('metadata.json', metadata)
        raise


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('markdown', type=Path)
    parser.add_argument('run_id')
    parser.add_argument('--model', required=True)
    parser.add_argument('--temperature', type=float, default=None)
    parser.add_argument('--output-dir', type=Path, required=True, help='New directory; never overwrites previous runs')
    args = parser.parse_args()
    records = fold_markdown(args.markdown, args.run_id, args.model, args.temperature, output_dir=args.output_dir)
    print(json.dumps(records, ensure_ascii=False, indent=2))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
