#!/usr/bin/env python3
"""Run the shared raw-HTML AEO crawler against a local export, retaining canonical URLs.

Usage: python3 scripts/crawl-local-export.py http://127.0.0.1:8765 report.json
The shared crawler's audit/scoring is unchanged; only HTTP transport is redirected.
"""
import pathlib
import sys
import urllib.parse
import urllib.request

source = pathlib.Path('/Users/djm/.hermes/skills/research/ai-visibility-audit/scripts/site_aeo_crawl.py')
original_urlopen = urllib.request.urlopen
base = sys.argv[1].rstrip('/')

def local_urlopen(request, *args, **kwargs):
    url = request.full_url if isinstance(request, urllib.request.Request) else request
    parsed = urllib.parse.urlsplit(url)
    if parsed.hostname in ('edgelesslab.com', 'www.edgelesslab.com'):
        request = urllib.request.Request(base + parsed.path, headers={'User-Agent': 'AEOAudit-local-export'})
    return original_urlopen(request, *args, **kwargs)

urllib.request.urlopen = local_urlopen
exec(compile(source.read_text(), str(source), 'exec'), {'__name__': '__main__'})
