"""Offline adversarial contracts. Producer doubles represent the reviewed tree.

No model processes, network, build, or repository mutation are used.
"""
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

import cite_test as cite
import target_contracts as tc
from test_cite_test import HTML, URL


def stub(dest='/outside/essay/'):
    absolute = dest if dest.startswith('https:') else tc.ORIGIN + dest
    return (f'<html><head><link rel="canonical" href="{absolute}">'
            f'<meta name="robots" content="noindex, follow">'
            f'<meta http-equiv="refresh" content="0; url={dest}"></head>'
            f'<body><p>Moved to <a href="{dest}">Read the essay</a>.</p></body></html>')


COLLECTION_SOURCE = '''export default function Collection() { return <main>
<JsonLd data={{ "@type": "CollectionPage", mainEntity: { "@type": "ItemList" } }} />
{entries.map((memo) => <article><Link href={`/library/${memo.slug}`}>Read</Link></article>)}
</main> };
const entries = [{slug: "essay"}];'''


class Contracts(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR'))
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.producers = {}
        self.date = {'dateModified': '2026-11-01', 'datePublished': '2026-01-01'}
        self.addCleanup(patch.stopall)
        patch.object(tc, 'committed', side_effect=self.source).start()
        patch.object(tc, 'reviewed_producer', side_effect=self.source).start()
        patch.object(cite, 'resolve_target', return_value=self.date).start()
        patch.object(tc, 'collection_date', return_value={'dateModified': '2026-01-01', 'source': 'fixture/page.tsx'}).start()

    def source(self, repo, path, revision='HEAD'):
        if path not in self.producers:
            raise ValueError('untracked')
        return self.producers[path]

    def put(self, route, raw, producer=False):
        file = self.root / route.strip('/') / 'index.html'
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(raw)
        if producer:
            self.producers['public' + route.rstrip('/') + '/index.html'] = raw
        return file

    def article(self, route='/outside/essay/'):
        url = tc.ORIGIN + route
        return self.put(route, HTML.replace(URL, url)), f'[Essay]({url})'

    def audit(self, route='/alias/', command=None, llms=''):
        return cite.audit_target(str(self.root / route.strip('/') / 'index.html'), llms,
                                 command=command, repo=self.root, export_root=self.root)

    def alias(self, route='/alias/', dest='/outside/essay/'):
        self.put(route, stub(dest), producer=True)

    def collection(self, route='/library/'):
        self.producers['src/app' + route.rstrip('/') + '/page.tsx'] = COLLECTION_SOURCE
        self.put('/library/essay/', '<p>Existing essay export</p>')
        c = {'@type': 'CollectionPage', '@id': tc.ORIGIN + route, 'url': tc.ORIGIN + route,
             'name': 'Library', 'dateModified': '2026-01-01', 'mainEntity': {
                 '@type': 'ItemList', 'numberOfItems': 1, 'itemListElement': [
                     {'@type': 'ListItem', 'position': 1, 'url': tc.ORIGIN + '/library/essay/'}]}}
        raw = (f'<html><head><link rel="canonical" href="{tc.ORIGIN + route}">'
               f'<script type="application/ld+json">{json.dumps(c)}</script></head>'
               '<body><main><h1>Library</h1><p>Read these essays.</p>'
               '<article><h2><a href="/library/essay/">Essay</a></h2></article></main></body></html>')
        self.put(route, raw)
        return raw

    def test_generic_alias_audits_terminal_outside_blog_without_quote_never_passes(self):
        _, llms = self.article()
        self.alias()
        row = self.audit(llms=llms)
        self.assertEqual(row['kind'], 'redirect_alias')
        self.assertEqual(row['source_identity'], '/alias')
        self.assertEqual(row['destination'], '/outside/essay')
        self.assertTrue(row['structural_pass'], row)
        self.assertFalse(row['passed'])
        self.assertFalse(row['checks']['terminal_verified'])
        self.assertIsNone(row['checks']['schema_identity'])
        self.assertEqual(row['terminal']['kind'], 'article')

    def test_valid_terminal_model_quote_is_required_and_propagated(self):
        _, llms = self.article(); self.alias()
        with patch.object(cite, 'model_check', return_value={'model_attempted': True, 'model_quote': True, 'model_status': 'verified'}) as model:
            row = self.audit(command=['offline-double'], llms=llms)
        self.assertTrue(row['passed'], row)
        model.assert_called_once()

    def test_broken_terminal_and_unknown_outside_contract_fail(self):
        self.alias()
        self.put('/outside/essay/', '<h1>Not an audited Article</h1>')
        row = self.audit()
        self.assertFalse(row['checks']['terminal_structural'])
        self.assertFalse(row['passed'])
        self.assertFalse(row['terminal']['checks']['schema_identity'])
        self.assertIsNotNone(row['terminal']['checks']['schema_identity'])

    def test_missing_terminal_fails(self):
        self.alias()
        row = self.audit()
        self.assertFalse(row['checks']['alias_destination'])
        self.assertIn('missing terminal', row['contract_error'])

    def test_malformed_conflicting_encoded_and_external_destinations(self):
        self.article(); self.alias()
        original = stub()
        mutations = [
            original.replace('noindex, follow', 'index, noindex'),
            original.replace('noindex, follow', 'noindex, noindex'),
            original.replace('0; url=', '1; url='),
            original.replace('</head>', '<meta name="robots" content="noindex"></head>'),
            original.replace('</head>', '<meta name="googlebot" content="index"></head>'),
            original.replace('</head>', '<meta http-equiv="refresh" content="0; url=/else/"></head>'),
            original.replace('</head>', '<link rel="canonical" href="https://edgelesslab.com/else/"></head>'),
            original.replace('</body>', '<a href="/else/">Else</a></body>'),
            original.replace('<a href=', '<a hidden href='),
            original.replace('<a href=', '<a style="opacity:0" href='),
            original.replace('<a href=', '<a tabindex="-1" href='),
            original.replace('<body>', '<body inert>'),
            original.replace('Read the essay', '<span hidden>Read the essay</span>'),
            original.replace('<a href=', '<a href="/conflict" href='),
            original.replace('</head>', '<base href="https://evil.test/"></head>'),
            original.replace('</body>', '<script>location.replace("/else/");</script></body>'),
            original.replace('/outside/essay/', '/%2e%2e/private/'),
            original.replace('/outside/essay/', '/%252e%252e/private/'),
            original.replace('/outside/essay/', '/outside/../essay/'),
            original.replace('/outside/essay/', '/outside/essay/?x=1'),
            original.replace('/outside/essay/', '/outside/essay/#x'),
            original.replace(tc.ORIGIN, 'https://evil.test'),
            original.replace('href="/outside/essay/"', 'href="//evil.test/"'),
            original.replace('href="/outside/essay/"', 'href="javascript:alert(1)"'),
            original.replace('href="/outside/essay/"', 'href="/different/"'),
            original.replace('</head>', '<link rel="stylesheet" href="https://cdn.test/style.css"></head>'),
        ]
        for raw in mutations:
            with self.subTest(raw=raw):
                self.put('/alias/', raw)
                row = self.audit()
                self.assertFalse(row['structural_pass'], row)
                self.assertFalse(row['passed'])

    def test_all_agree_but_export_changed_destination_is_rejected(self):
        self.alias(); self.put('/alias/', stub('/different/'))
        self.assertIn('tracked producer', self.audit()['contract_error'])

    def test_cycles_self_redirects_and_chains_are_rejected(self):
        for edges in [('/alias/', '/alias/'), ('/alias/', '/second/'), ('/second/', '/alias/')]:
            self.alias(*edges)
        row = self.audit()
        self.assertFalse(row['passed'])
        self.assertIn('cycle', row['terminal']['terminal']['contract_error'])
        self.producers.clear(); self.alias(dest='/alias/')
        self.assertIn('self redirect', self.audit()['contract_error'])
        self.producers.clear(); self.alias(dest='/second/'); self.alias('/second/')
        self.article()
        row = self.audit()
        self.assertFalse(row['checks']['alias_direct_terminal'])
        self.assertFalse(row['structural_pass'])

    def test_export_symlink_cannot_escape_root(self):
        self.alias(dest='/escape/')
        (self.root / 'escape').symlink_to(self.root.parent, target_is_directory=True)
        self.assertFalse(self.audit()['checks']['alias_destination'])

    def test_article_cannot_self_exempt_by_stub_or_collection_markup(self):
        self.put('/ordinary/', stub())
        row = self.audit('/ordinary/')
        self.assertEqual(row['kind'], 'article')
        self.assertFalse(row['checks']['article_not_redirect'])
        raw = self.collection('/ordinary/')
        self.producers.clear()
        row = self.audit('/ordinary/')
        self.assertEqual(row['kind'], 'article')
        self.assertFalse(row['checks']['schema_identity'])
        self.assertEqual(row['not_applicable'], [])

    def test_existing_article_plus_redirect_never_passes(self):
        file, llms = self.article()
        file.write_text(file.read_text().replace('</head>', '<meta http-equiv="refresh" content="0;url=/else/"></head>'))
        row = self.audit('/outside/essay/', llms=llms)
        self.assertFalse(row['checks']['article_not_redirect'])

    def test_collection_source_identity_items_date_and_explicit_na(self):
        self.collection()
        row = self.audit('/library/')
        self.assertEqual(row['kind'], 'collection')
        self.assertTrue(row['structural_pass'], row)
        self.assertFalse(row['passed'])
        for key in tc.ARTICLE_ONLY:
            self.assertIsNone(row['checks'][key])
        self.assertTrue(row['checks']['collection_items'])

    def test_collection_bad_schema_destinations_dates_identity_and_css_fail(self):
        raw = self.collection()
        for old, new in [
            ('"dateModified": "2026-01-01"', '"dateModified": "2025-01-01"'),
            ('"name": "Library"', '"name": "Wrong"'),
            ('"position": 1', '"position": 2'),
            ('"numberOfItems": 1', '"numberOfItems": 2'),
            ('"@type": "CollectionPage"', '"@type": "Article"'),
            ('"url": "https://edgelesslab.com/library/essay/"', '"url": "https://evil.test/essay/"'),
            ('href="/library/essay/"', 'href="/different/"'),
            ('href="/library/essay/"', 'hidden href="/library/essay/"'),
            ('</head>', '<link rel="stylesheet" href="https://cdn.test/x.css"></head>'),
            ('href="https://edgelesslab.com/library/"', 'href="https://evil.test/library/"'),
            ('</head>', '<link rel="canonical" href="https://edgelesslab.com/library/"></head>'),
        ]:
            with self.subTest(new=new):
                self.put('/library/', raw.replace(old, new))
                row = self.audit('/library/')
                self.assertFalse(row['structural_pass'], row)
                self.assertFalse(row['passed'])
        (self.root / 'library/essay/index.html').unlink()
        self.put('/library/', raw)
        self.assertFalse(self.audit('/library/')['checks']['collection_items'])

    def test_collection_cannot_take_override_or_unresolved_git_date(self):
        self.collection()
        with patch.object(tc, 'collection_date', side_effect=ValueError('history missing')):
            row = cite.audit_target(str(self.root / 'library/index.html'), '', expected_modified='2026-01-01', repo=self.root, export_root=self.root)
        self.assertFalse(row['checks']['content_date_resolved'])
        self.assertFalse(row['structural_pass'])

    def test_alias_to_collection_remains_unpublishable_without_terminal_model(self):
        self.collection(); self.alias(dest='/library/')
        row = self.audit()
        self.assertEqual(row['terminal']['kind'], 'collection')
        self.assertTrue(row['checks']['terminal_structural'])
        self.assertFalse(row['checks']['terminal_verified'])
        self.assertFalse(row['passed'])

    def test_measurement_expansion_keeps_inventory_and_follows_outside_terminal(self):
        self.alias(); self.article()
        targets = [str(self.root / 'alias/index.html')]
        expanded = cite.measurement_targets(targets, self.root, self.root)
        self.assertEqual(len(targets), 1)
        self.assertEqual(len(expanded), 2)
        self.assertTrue(expanded[1].endswith('/outside/essay/index.html'))
        self.alias('/outside/essay/', '/alias/')
        expanded = cite.measurement_targets(targets, self.root, self.root)
        self.assertLessEqual(len(expanded), 3)

    def test_terminal_measurement_facts_are_bound_to_its_route_not_alias(self):
        self.alias(); self.article()
        fact = {'route': '/outside/essay/'}
        with patch.object(cite, 'apply_measured_visibility', return_value=None) as apply:
            cite.audit_target(str(self.root / 'alias/index.html'), '', repo=self.root,
                              export_root=self.root, _measured_routes={'/outside/essay': fact})
        self.assertEqual(apply.call_args.args[1], fact)
        self.assertEqual(apply.call_args.args[2], '/outside/essay/')

    def test_collection_with_valid_schema_cannot_redirect(self):
        raw = self.collection()
        self.put('/library/', raw.replace('</head>', '<meta http-equiv="refresh" content="0;url=/else/"></head>'))
        row = self.audit('/library/')
        self.assertFalse(row['checks']['collection_not_redirect'])
        self.assertFalse(row['passed'])

    def test_collection_export_cannot_invent_list_entries_not_in_source(self):
        raw = self.collection()
        self.put('/different/', '<h1>Exists</h1>')
        self.put('/library/', raw.replace('/library/essay/', '/different/'))
        self.assertFalse(self.audit('/library/')['checks']['collection_items'])

    def test_untracked_public_stub_and_working_source_never_set_kind(self):
        self.alias()
        self.producers.clear()
        public = self.root / 'public/alias/index.html'
        public.parent.mkdir(parents=True)
        public.write_text(stub())
        row = self.audit()
        self.assertEqual(row['kind'], 'article')
        self.assertFalse(row['passed'])

    def test_kind_accounting_does_not_drop_inventory_or_count_na_as_pass(self):
        self.collection(); self.alias(dest='/library/')
        rows = [self.audit() for _ in range(108)] + [self.audit('/library/')]
        counts = tc.accounting(rows)
        self.assertEqual(sum(v['targets'] for v in counts.values()), 109)
        self.assertEqual(counts['redirect_alias']['targets'], 108)
        self.assertGreater(counts['collection']['not_applicable'], 0)
        self.assertEqual(len(rows), 109)
        self.assertTrue(all(not row['passed'] for row in rows))

    def test_cli_retains_all_109_distinct_synthetic_rows_with_alias_terminal(self):
        targets, catalog = [], []
        for i in range(107):
            file, entry = self.article(f'/outside/essay-{i}/')
            targets.append(str(file)); catalog.append(entry)
        self.collection(); self.alias(dest='/library/')
        targets.extend([str(self.root / 'library/index.html'), str(self.root / 'alias/index.html')])
        llms = self.root / 'llms.txt'; llms.write_text('\n'.join(catalog))
        argv = ['cite_test.py', *targets, '--llms', str(llms), '--repo', str(self.root),
                '--export-root', str(self.root), '--structural-only', '--no-measured-visibility']
        with patch.object(sys, 'argv', argv), patch('builtins.print') as printed:
            code = cite.main()
        report = json.loads(printed.call_args.args[0])
        self.assertEqual(code, 1)
        self.assertEqual(report['total'], 109)
        self.assertEqual([r['target'] for r in report['results']], targets)
        self.assertEqual(len(set(targets)), 109)
        self.assertEqual(report['passed'], 0)
        self.assertEqual(report['model_attempted'], 0)
        self.assertEqual(sum(g['targets'] for g in report['applicability'].values()), 109)
        self.assertEqual(report['results'][-1]['terminal']['kind'], 'collection')


class PureContractTests(unittest.TestCase):
    def test_bad_urls(self):
        for value in ['/../x', '/x/./y', '/%2e/x', '/x?','/x#', '//evil.test/x',
                      'http://edgelesslab.com/x', 'https://edgelesslab.com@evil.test/x',
                      'https://edgelesslab.com:443/x', '/x\\y', '/x\ny', '/x//y', '\x00https://edgelesslab.com/x']:
            with self.subTest(value=value), self.assertRaises(ValueError):
                tc.destination(value)

    def test_committed_kind_boundary_reads_head_not_working_file(self):
        with patch.object(tc, 'git', side_effect=['100644 blob deadbeef\tpublic/x/index.html\n', stub()]) as git:
            self.assertEqual(tc.committed('.', 'public/x/index.html'), stub())
        self.assertEqual(git.call_args_list[-1].args[1:], ('show', 'HEAD:public/x/index.html'))
        with patch.object(tc, 'git', return_value='120000 blob deadbeef\tpublic/x/index.html\n'):
            with self.assertRaises(ValueError):
                tc.committed('.', 'public/x/index.html')

    def test_collection_date_is_exact_tracked_route_history_not_wall_clock(self):
        contract = {'source': 'src/app/library/page.tsx'}
        with patch.object(tc, 'git', side_effect=['abc\n2026-01-01T00:00:00+00:00\n', 'false\n']):
            date = tc.collection_date(contract, '.')
        self.assertEqual(date['dateModified'], '2026-01-01T00:00:00+00:00')
        self.assertEqual(date['source'], contract['source'])
        with patch.object(tc, 'git', side_effect=['abc\n2026-01-01\n', 'true\n']):
            with self.assertRaises(ValueError):
                tc.collection_date(contract, '.')

    def test_committing_article_to_stub_does_not_advance_reviewed_kind_boundary(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR')) as tmp:
            file = Path(tmp) / 'public/new/index.html'
            file.parent.mkdir(parents=True)
            file.write_text(stub())
            with patch.object(tc, 'committed', side_effect=['<h1>Article</h1>', stub()]):
                with self.assertRaisesRegex(ValueError, 'reviewed inventory-kind'):
                    tc.reviewed_producer(tmp, 'public/new/index.html')
            with patch.object(tc, 'committed', return_value=stub()):
                self.assertEqual(tc.reviewed_producer(tmp, 'public/new/index.html'), stub())
                file.write_text('<h1>Dirty source</h1>')
                with self.assertRaisesRegex(ValueError, 'working producer'):
                    tc.reviewed_producer(tmp, 'public/new/index.html')


if __name__ == '__main__':
    unittest.main()
