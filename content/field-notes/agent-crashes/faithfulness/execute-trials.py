#!/usr/bin/env python3
"""Run only the preregistered nine attempts; never overwrite or rerun failures."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys

BASE = Path(__file__).resolve().parent
ROOT = BASE.parents[3]
PYTHON = Path.home() / 'tools/textfold/bin/python'
WRAPPER = ROOT / 'scripts/field-notes/textfold-wrapper.py'


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write(path, obj):
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + '\n')


def execute(attempt):
    run_id = attempt['run_id']
    destination = BASE / 'evidence' / run_id
    if destination.exists():
        raise RuntimeError(f'Refusing another attempt: {destination}')
    # Wrapper itself exclusively creates destination and records native failures.
    logs = BASE / 'logs'
    command = [str(PYTHON), str(WRAPPER), str(ROOT / attempt['source']), run_id,
               '--model', 'gpt-6.2-sol', '--output-dir', str(destination)]
    start = datetime.now(timezone.utc).isoformat()
    with (logs / f'{run_id}.stdout.json').open('xb') as stdout, \
            (logs / f'{run_id}.stderr.txt').open('xb') as stderr:
        try:
            result = subprocess.run(command, stdout=stdout, stderr=stderr, timeout=2700)
            exit_code, error = result.returncode, None
        except subprocess.TimeoutExpired:
            exit_code, error = 124, 'wrapper exceeded 2700 seconds; no replacement attempt'
        except OSError as exc:
            exit_code, error = 127, f'wrapper launch failed: {type(exc).__name__}: {exc}'
    receipt = dict(attempt, command=command, started_at=start,
                   ended_at=datetime.now(timezone.utc).isoformat(),
                   exit_code=exit_code, error=error)
    raw = destination / 'fold.raw.json'
    if raw.exists():
        receipt['retained_export_sha256'] = digest(raw)
        # A rejected raw fold is retained in evidence but not promoted to scored runs.
        if exit_code == 0:
            target = BASE / 'runs' / f'{run_id}.json'
            with target.open('xb') as stream:
                stream.write(raw.read_bytes())
    write(logs / f'{run_id}.receipt.json', receipt)
    print(f'{run_id}: exit {exit_code}', flush=True)
    return receipt


def main():
    if (BASE / 'protocol.json').exists():
        raise RuntimeError('Protocol already exists: refusing a second batch')
    for name in ('runs', 'logs', 'evidence'):
        destination = BASE / name
        destination.mkdir(exist_ok=True)
        if any(destination.iterdir()):
            raise RuntimeError(f'Refusing nonempty prior batch: {destination}')
    sources = {'essay': 'content/field-notes/agent-crashes/essay.md',
               'floatingpoint': 'content/field-notes/agent-crashes/corpus/floatingpoint.md',
               'modules': 'content/field-notes/agent-crashes/corpus/modules.md'}
    attempts = [dict(text=text, run_id=f'{text}-{i:02}', source=source,
                     source_sha256=digest(ROOT / source))
                for i in range(1, 4) for text, source in sources.items()]
    protocol = dict(version=1, task='t_e82b98c0',
                    declared_at=datetime.now(timezone.utc).isoformat(),
                    predeclaration_comment=25396, model='gpt-6.2-sol', temperature=None,
                    textfold_version='0.10.59', prompt_policy='all-paragraphs-v1',
                    wrapper_sha256=digest(WRAPPER),
                    toolchain_commit='ce303e8c54204effe20030d579bde19cfbda7385',
                    sentence_segmentation='TextFold0.10.59 tokenize_text/split_sentences/plain',
                    fuzzy='difflib.SequenceMatcher; autojunk=False; maximum source-sentence ratio >=0.95',
                    sample='levels3,4 at paragraph floor((2*k+1)*N/10), k=0..4; hand-atomize all selected spans',
                    max_concurrent=3, attempts=attempts)
    write(BASE / 'protocol.json', protocol)
    # Fixed round-robin order, at most three concurrent independent wrapper processes.
    with ThreadPoolExecutor(max_workers=3) as pool:
        futures = [pool.submit(execute, attempt) for attempt in attempts]
        receipts = []
        for attempt, future in zip(attempts, futures):
            try:
                receipts.append(future.result())
            except Exception as exc:
                # Infrastructure errors cannot authorize a new generation attempt.
                receipt = dict(attempt, exit_code=125,
                               error=f'runner infrastructure: {type(exc).__name__}: {exc}')
                write(BASE / 'logs' / f'{attempt["run_id"]}.runner-error.json', receipt)
                receipts.append(receipt)
    write(BASE / 'execution.json', receipts)
    return int(any(r['exit_code'] for r in receipts))


if __name__ == '__main__':
    sys.exit(main())
