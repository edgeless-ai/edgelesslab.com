#!/usr/bin/env python3
"""Extract attributed prose-only Python tutorial comparison texts from downloaded HTML."""
import hashlib
import json
import os
import re
from pathlib import Path
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'content/field-notes/agent-crashes/corpus'


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    items = []
    for name in ('floatingpoint', 'modules'):
        html = (Path(os.environ['TMPDIR']) / f'textfold-{name}.html').read_bytes()
        body = BeautifulSoup(html, 'html.parser').select_one('div.body')
        parts = []
        for el in body.find_all(['h1', 'h2', 'h3', 'p']):
            text = re.sub(r'\s+', ' ', el.get_text(' ', strip=True)).replace('¶', '').strip()
            if not text:
                continue
            parts.append(('#' * int(el.name[1]) + ' ' if el.name.startswith('h') else '') + text)
        text = '\n\n'.join(parts) + '\n'
        count = len(re.findall(r"\b\w+(?:[’'-]\w+)*\b", text))
        print(name, count)
        if not 1500 <= count <= 3000:
            raise ValueError(f'{name}: {count} words outside required range')
        (OUT / f'{name}.md').write_text(text)
        items.append(dict(file=f'{name}.md', title=parts[0].lstrip('# '),
                          source_url=f'https://docs.python.org/3.14/tutorial/{name}.html',
                          author='Python Software Foundation and Python documentation contributors',
                          license='PSF-2.0', license_url='https://docs.python.org/3.14/license.html',
                          copyright='Copyright © 2001 Python Software Foundation. All rights reserved.',
                          adaptation='HTML h1/h2/h3 and p elements recursively, in source order, including p elements nested in lists; code blocks and list-item text not wrapped in p omitted; inline markup flattened and whitespace normalized.',
                          word_count=count, word_count_method="regex: \\b\\w+(?:[’'-]\\w+)*\\b",
                          sha256=hashlib.sha256(text.encode()).hexdigest(),
                          source_html_sha256=hashlib.sha256(html).hexdigest()))
    license_html = (Path(os.environ['TMPDIR']) / 'textfold-license.html').read_text()
    license_text = BeautifulSoup(license_html, 'html.parser').select_one('div.body').get_text('\n', strip=True)
    (OUT / 'LICENSE-python.txt').write_text(license_text + '\n')
    (OUT / 'metadata.json').write_text(json.dumps(items, indent=2, ensure_ascii=False) + '\n')


if __name__ == '__main__':
    main()
