"""Regression checks for approved catalog pins, not notebook runtime proof."""
import json
from pathlib import Path
import unittest

import package_marimo_pages as p

ROOT = Path(__file__).resolve().parent.parent


class ApprovedCatalogTests(unittest.TestCase):
    def setUp(self):
        self.catalog = json.loads((ROOT / 'scripts/marimo-pages-catalog.json').read_text())
        self.records = {r['mount']: r for r in self.catalog['sources']}

    def test_approved_repository_trees_use_manifest_not_index_hashes(self):
        anchors = {
            '2607.00908-tasa-knapsack': (758, 47482110,
                '0d31b0b6f87c7ba838f000f335d0a5842a9220b80b83a1ac3422857039efe894'),
            '2608.26375-cg4ai-column-generation': (759, 47489692,
                '02bfc49a04b0d90bbe0e77ac3b2041197c022bfc231d09c4386954c7b378663c'),
        }
        for slug, (count, size, index) in anchors.items():
            with self.subTest(slug=slug):
                record = self.records[slug]
                self.assertEqual(record['root'], 'repository')
                hashes, paths = p.inventory(ROOT / record['path'])
                self.assertEqual(len(hashes), count)
                self.assertEqual(record['files'], count)
                self.assertEqual(sum(f.stat().st_size for f in paths.values()), size)
                self.assertEqual(hashes['index.html'], index)
                self.assertNotEqual(record['sha256'], index)
                self.assertEqual(record['sha256'], p.manifest_digest(hashes))
                self.assertFalse(any('.wrangler' in k or 'wrangler-account' in k for k in hashes))
                p.source_inventory(record, {'repository': ROOT})
                changed = dict(hashes, **{'index.html': '0' * 64})
                self.assertNotEqual(p.manifest_digest(changed), record['sha256'])
        tasa = self.records['2607.00908-tasa-knapsack']
        self.assertFalse((ROOT / tasa['path'] / 'CLAUDE.md').exists())
        self.assertEqual(p.digest((ROOT / tasa['path'] / 'assets/state-_Qai_QyX.js').read_bytes()),
                         'a81dd34b672bb2f78f4e2dfe73e2fbec51da9533d2313d789d0ebc2dbffc1b97')

    def test_taylor_mount_and_corrected_asset_owners_are_retained(self):
        self.assertEqual(self.records['2610.20637-taylor-attention-state-economy'], {
            'mount': '2610.20637-taylor-attention-state-economy', 'files': 710,
            'root': 'outputs', 'path': '2610.20637-taylor-attention-state-economy/site',
            'sha256': '7d72a847befcd2123c667f5a866e3171af1ea92d80071801f340f5981e97df0a',
        })
        rules = {src: (dst, status) for src, dst, status in p.rules(self.catalog['redirects'])}
        for slug, owner in {
            '2607.00908-tasa-knapsack': '2605.21545-refusalbench-calibration',
            '2610.20686-rolaq-cache-accounting': '2605.21545-refusalbench-calibration',
            '2608.26375-cg4ai-column-generation': '2607.06560-vision-unified-generation',
        }.items():
            self.assertEqual(rules[f'/{slug}/assets/*'], (f'/{owner}/assets/:splat', '200'))
            source = self.records[slug]
            target = self.records[owner]
            # Output-root owners are exhaustively checked by the full packager;
            # this regression suite remains runnable in a clean checkout.
            if target['root'] != 'repository':
                continue
            left = p.inventory(ROOT / source['path'] / 'assets')[0]
            right = p.inventory(ROOT / target['path'] / 'assets')[0]
            self.assertEqual(left, right)


if __name__ == '__main__':
    unittest.main()
