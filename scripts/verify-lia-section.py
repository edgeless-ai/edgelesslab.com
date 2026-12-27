#!/usr/bin/env python3
"""Audit the built LIA hub's SEO, index and section backlinks (stdlib only)."""
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.title = ''
        self.description = ''
        self.blocks = []
        self.cards = []
        self.links = []
        self.capture = None
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'title':
            self.capture = 'title'
        if tag == 'meta' and a.get('name') == 'description':
            self.description = a['content']
        if tag == 'script' and a.get('type') == 'application/ld+json':
            self.blocks.append('')
            self.capture = 'json'
        if tag == 'a':
            self.links.append(a.get('href', ''))
            if 'data-lia-card' in a:
                self.cards.append(a['href'])

    def handle_endtag(self, tag):
        if tag in ('title', 'script'):
            self.capture = None

    def handle_data(self, text):
        if self.capture == 'title':
            self.title += text
        elif self.capture == 'json':
            self.blocks[-1] += text


def audit(root):
    root = Path(root)
    hub_source = (root / 'lia/index.html').read_text()
    hub = Page(hub_source)
    assert hub_source.count('archeology') == 1
    assert 'Latent Information Archaeology (also written <em>archeology</em>) is' in hub_source
    assert 'definition-note' not in hub_source
    paths = ['/lia/'] + hub.cards
    rows = []
    for path in paths:
        source = (root / path.strip('/') / 'index.html').read_text()
        page = Page(source)
        blocks = [json.loads(block) for block in page.blocks]
        types = [block['@type'] for block in blocks]
        assert page.description, path
        assert blocks, path
        assert 'BreadcrumbList' in types, path
        if path.startswith('/lia/'):
            expected = 'CollectionPage' if path == '/lia/' else 'ScholarlyArticle'
            assert expected in types, (path, types)
            doc = next(b for b in blocks if b['@type'] == expected)
            assert doc['publisher']['name'] == 'Edgeless Lab'
            if expected == 'CollectionPage':
                assert doc['mainEntity']['@type'] == 'DefinedTermSet'
                terms = doc['mainEntity']['hasDefinedTerm']
                assert len(terms) == 5
                assert all(term['@type'] == 'DefinedTerm' for term in terms)
            if expected == 'ScholarlyArticle':
                assert doc['author']['@type'] == 'Organization'
                assert doc['author']['name'] == 'Edgeless Lab'
        if path != '/lia/':
            assert 'Part of Latent Information Archaeology' in source, path
            assert '/lia/' in page.links, path
            assert 'systematic identification, reconstruction' in source, path
        rows.append(dict(path=path, title=page.title, description=page.description,
                         json_ld_count=len(blocks), types=types,
                         archeology_count=source.count('archeology')))
    assert len({r['title'] for r in rows}) == len(rows), 'duplicate titles'
    assert len({r['description'] for r in rows}) == len(rows), 'duplicate descriptions'
    locations = [e.text for e in ET.parse(root / 'sitemap.xml').iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
    assert locations[0] == 'https://edgelesslab.com/lia/'
    for path in paths:
        assert 'https://edgelesslab.com' + path in locations, path
    print(json.dumps(dict(pages=rows, card_count=len(hub.cards), sitemap_first=locations[0]), indent=2))


if __name__ == '__main__':
    import sys
    audit(sys.argv[1] if len(sys.argv) > 1 else 'out')
