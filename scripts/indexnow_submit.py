#!/usr/bin/env python3
"""Submit edgelesslab.com + shop.edgelesslab.com URLs to the IndexNow API.

Re-run after every publish so search engines are told about new/updated URLs.

Usage:
    python scripts/indexnow_submit.py --dry-run    # count URLs, no network writes
    python scripts/indexnow_submit.py --verify     # check both key files are live
    python scripts/indexnow_submit.py --submit     # POST both sitemaps to IndexNow

The key is public by design: IndexNow key files are served from the site root.
"""

import argparse
import json
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

KEY = "464bcde7145ecaf7fd17e9e4d18f5e24"
API = "https://api.indexnow.org/indexnow"
NS = {"ns": "http://www.sitemaps.org/schemas/sitemap/0.9"}

# host -> sitemap URL
TARGETS = [
    ("edgelesslab.com", "https://edgelesslab.com/sitemap.xml"),
    ("shop.edgelesslab.com", "https://shop.edgelesslab.com/sitemap.xml"),
]

# IndexNow accepts up to 10000 URLs per request.
BATCH = 10000


def fetch(url: str, timeout: int = 30) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "EdgelessLab-IndexNow/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def extract_urls(sitemap_url: str) -> list[str]:
    root = ET.fromstring(fetch(sitemap_url))
    urls: list[str] = []
    for node in root.findall("ns:url", NS):
        loc = node.find("ns:loc", NS)
        if loc is not None and loc.text:
            urls.append(loc.text.strip())
    return urls


def key_location(host: str) -> str:
    return f"https://{host}/{KEY}.txt"


def verify(host: str) -> bool:
    try:
        text = fetch(key_location(host), timeout=15).decode().strip()
    except Exception:
        return False
    return text == KEY


def submit(host: str, urls: list[str]) -> list[dict]:
    results = []
    for start in range(0, len(urls), BATCH):
        chunk = urls[start : start + BATCH]
        payload = {
            "host": host,
            "key": KEY,
            "keyLocation": key_location(host),
            "urlList": chunk,
        }
        req = urllib.request.Request(
            API,
            data=json.dumps(payload).encode(),
            headers={
                "Content-Type": "application/json; charset=utf-8",
                "User-Agent": "EdgelessLab-IndexNow/1.0",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                body = resp.read().decode().strip()
                results.append(
                    {"host": host, "urls": len(chunk), "status": resp.status, "body": body[:200]}
                )
        except urllib.error.HTTPError as exc:
            body = exc.read().decode().strip()
            results.append(
                {
                    "host": host,
                    "urls": len(chunk),
                    "status": exc.code,
                    "body": body[:200],
                    "error": True,
                }
            )
    return results


def main() -> int:
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--dry-run", action="store_true")
    group.add_argument("--verify", action="store_true")
    group.add_argument("--submit", action="store_true")
    args = parser.parse_args()

    if args.verify:
        ok = True
        for host, _ in TARGETS:
            good = verify(host)
            ok = ok and good
            print(f"key {host}: {'OK' if good else 'FAIL'} ({key_location(host)})")
        return 0 if ok else 1

    if args.submit:
        all_results = []
        for host, sitemap_url in TARGETS:
            if not verify(host):
                print(f"SKIP {host}: key file not live at {key_location(host)}")
                all_results.append({"host": host, "status": None, "error": "key-not-live"})
                continue
            urls = extract_urls(sitemap_url)
            print(f"submitting {len(urls)} URLs for {host} ...")
            all_results.extend(submit(host, urls))
        print(json.dumps(all_results, indent=2))
        return 0 if all(r.get("status") in (200, 202) for r in all_results) else 1

    counts = {}
    for host, sitemap_url in TARGETS:
        try:
            counts[host] = len(extract_urls(sitemap_url))
        except Exception as exc:
            counts[host] = f"error: {exc}"
    print(json.dumps(counts, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
