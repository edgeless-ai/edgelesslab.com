"""Tests for the measured static-visibility fallback (council ruling 2027-01-01 08:15).

The browser controls are the six §2.1 controls from
docs/projects/lia/openai-dec31-editorial/aeo-css-analysis/README.md (none, reveal,
dynamic, layered, mq, missingimport) plus the fail-closed extras the ruling lists:
a remote stylesheet, a 404/ unresolved linked stylesheet, an open disclosure control
that voids the nav exception, and the untouched static gate for ineligible issues —
plus one control per hiding technique the probe now detects (opacity, nested effective
opacity, clip-path, legacy clip, off-screen, transparent colour, transparent text
fill, negative text-indent, font-size:0, visibility:hidden, sr-only prose, sr-only by
overflow clipping alone, and prose parked in a closed <details> element).

Hidden text is accounted in the SAME audited scope the static gate reads: the first
<article>, else the first <main>, else the document root, plus every <h1>
document-wide. There is NO page-wide visually-hidden tolerance: an sr-only clip
inside that scope (control label, prose or long link, inside a closed nav or not) is
hidden text and fails. The single exemption is the structural closed-nav disclosure:
a layout-hidden short control label inside a <nav> whose every button[aria-expanded]
reads exactly "false". sr-only chrome and other chrome hidden OUTSIDE the audited
scope is reported in `chrome_hidden` with samples and is not hidden article text.
The scope controls prove that mapping: `chrome`, `mainarticle`, `mainclean`,
`rootonly` pass (scope-bound), `chromehidden` reports chrome, `h1hiddenout`,
`mainonly`, `rootprose` fail.

Node is REQUIRED: the browser classes raise instead of skipping when `node` is
missing, so a green suite always means the controls actually ran.

Run: python3 -m unittest discover -s scripts/aeo -p 'test_*.py'
"""

import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import measured_visibility as mv


class EligibilityTest(unittest.TestCase):
    def test_generic_stylesheet_issues_are_eligible(self):
        self.assertTrue(mv.eligible('unverified_external_css', [
            'conditional_hiding_rule', 'dynamic_visibility', 'unsupported_hiding_selector:.reveal[data-reveal=pending]']))

    def test_any_other_issue_blocks_measurement(self):
        for blocker in ('unresolved_stylesheet:/x.css', 'css_import', 'malformed_css', 'dynamic_inline_visibility',
                        'unsupported_hiding_selector:.a{};css_import',
                        'unsupported_hiding_selector:.a{};unresolved_stylesheet:/x.css',
                        'unsupported_hiding_selector:.a{display:none}',
                        'unsupported_hiding_selector:css_import:.a',
                        'unsupported_hiding_selector:remote_stylesheet',
                        'unsupported_hiding_selector:'):
            with self.subTest(blocker=blocker):
                self.assertFalse(mv.eligible('unverified_external_css', ['conditional_hiding_rule', blocker]))
                self.assertFalse(mv.eligible('unverified_external_css', [blocker]))

    def test_only_the_static_failure_state_is_measured(self):
        for state in ('verified_static_css', 'unsupported_external_css', 'unverified_external_css'):
            self.assertFalse(mv.eligible(state, []))
        self.assertFalse(mv.eligible('verified_static_css', ['dynamic_visibility']))


class VerdictTest(unittest.TestCase):
    ROUTE = '/ctl/plain/'

    def facts(self, width=1440, route=ROUTE):
        return {'route': route, 'widths': {str(width): {'route': route, 'width': width, 'observed_width': width,
                                                        'final_url': 'http://127.0.0.1:8000' + (route or '/'),
                                                        'navigated_away': False, 'error': None,
                                                        'text_nodes': 10, 'visible_text_nodes': 10,
                                                        'hidden_count': 0, 'chrome_hidden': 0, 'text_scope': 'article',
                                                        'failed_responses': [],
                                                        'failed_requests': [], 'remote_requests': [], 'sheets_unloaded': [],
                                                        'console_errors': [], 'page_errors': []}}}

    def verdict(self, facts, route=ROUTE):
        return mv.verdict(facts, route=route)

    def test_clean_measurement_passes(self):
        facts = self.facts(1440)
        facts['widths'].update(self.facts(375)['widths'])
        self.assertEqual(self.verdict(facts), (True, []))

    def test_unbound_verdict_fails_closed(self):
        facts = self.facts(1440)
        facts['widths'].update(self.facts(375)['widths'])
        ok, reasons = mv.verdict(facts)
        self.assertFalse(ok)
        self.assertIn('route_binding_missing', reasons)
        self.assertFalse(mv.verdict(facts, route='')[0])

    def test_missing_measurement_fields_fail_closed(self):
        for key in ('hidden_count', 'chrome_hidden', 'text_nodes', 'visible_text_nodes', 'observed_width'):
            with self.subTest(missing=key):
                facts = self.facts(1440)
                facts['widths'].update(self.facts(375)['widths'])
                del facts['widths']['375'][key]
                ok, reasons = self.verdict(facts)
                self.assertFalse(ok)
                self.assertIn('missing_field:375:%s' % key, reasons)
        for key in ('final_url', 'navigated_away'):
            with self.subTest(missing=key):
                facts = self.facts(1440)
                facts['widths'].update(self.facts(375)['widths'])
                del facts['widths']['375'][key]
                ok, reasons = self.verdict(facts)
                self.assertFalse(ok)
                self.assertIn('missing_field:375:%s' % key, reasons)
        for key in ('final_url', 'navigated_away'):
            with self.subTest(mistyped=key):
                facts = self.facts(1440)
                facts['widths'].update(self.facts(375)['widths'])
                facts['widths']['1440'][key] = None
                ok, reasons = self.verdict(facts)
                self.assertFalse(ok)
                self.assertIn('missing_field:1440:%s' % key, reasons)
        for key in ('failed_responses', 'console_errors', 'sheets_unloaded'):
            with self.subTest(missing=key):
                facts = self.facts(1440)
                facts['widths'].update(self.facts(375)['widths'])
                del facts['widths']['375'][key]
                ok, reasons = self.verdict(facts)
                self.assertFalse(ok)
                self.assertIn('missing_field:375:%s' % key, reasons)
        facts = self.facts(1440)
        facts['widths'].update(self.facts(375)['widths'])
        facts['widths']['1440']['hidden_count'] = None
        self.assertFalse(self.verdict(facts)[0])

    def test_observed_width_must_match_the_measured_tier(self):
        facts = self.facts(1440)
        facts['widths'].update(self.facts(375)['widths'])
        facts['widths']['375']['observed_width'] = 376
        ok, reasons = self.verdict(facts)
        self.assertFalse(ok)
        self.assertIn('observed_width_mismatch:375:376', reasons)
        facts = self.facts(1440)
        facts['widths'].update(self.facts(375)['widths'])
        facts['widths']['1440']['observed_width'] = -1
        ok, reasons = self.verdict(facts)
        self.assertFalse(ok)
        self.assertIn('missing_field:1440:observed_width', reasons)

    def test_chrome_hidden_does_not_count_as_hidden_article_text(self):
        facts = self.facts(1440)
        facts['widths'].update(self.facts(375)['widths'])
        facts['widths']['1440']['chrome_hidden'] = 2
        self.assertEqual(self.verdict(facts), (True, []))
        facts['widths']['1440']['hidden_count'] = 1
        self.assertFalse(self.verdict(facts)[0])

    def test_text_scope_must_be_one_of_the_audited_scopes(self):
        for bad in (None, '', 'body', 'ARTICLE', 'div'):
            with self.subTest(scope=bad):
                facts = self.facts(1440)
                facts['widths'].update(self.facts(375)['widths'])
                if bad is None:
                    del facts['widths']['375']['text_scope']
                else:
                    facts['widths']['375']['text_scope'] = bad
                ok, reasons = self.verdict(facts)
                self.assertFalse(ok)
                self.assertIn('missing_field:375:text_scope', reasons)
        for scope in ('article', 'main', 'document'):
            with self.subTest(good=scope):
                facts = self.facts(1440)
                facts['widths'].update(self.facts(375)['widths'])
                facts['widths']['1440']['text_scope'] = scope
                facts['widths']['375']['text_scope'] = scope
                self.assertEqual(self.verdict(facts), (True, []))

    def test_missing_width_fails_closed(self):
        ok, reasons = self.verdict(self.facts(1440))
        self.assertFalse(ok)
        self.assertEqual(reasons, ['missing_width:375'])

    def test_probe_error_and_missing_measurement_fail_closed(self):
        self.assertFalse(mv.verdict(None, route=self.ROUTE)[0])
        self.assertFalse(mv.verdict({'error': 'probe_failed:x', 'widths': {}}, route=self.ROUTE)[0])
        broken = self.facts(1440)
        broken['widths'].update(self.facts(375)['widths'])
        broken['widths']['375']['error'] = 'net::ERR_FAILED'
        self.assertFalse(self.verdict(broken)[0])

    def test_each_failure_signal_fails(self):
        signals = {'hidden_count': 2, 'failed_responses': [{'url': '/x.css', 'status': 404}],
                   'failed_requests': [{'url': '/y.css'}], 'remote_requests': ['https://cdn.example/x.css'],
                   'sheets_unloaded': [['/z.css']], 'console_errors': ['boom'], 'page_errors': ['boom'],
                   'navigated_away': 'https://edgelesslab.com/blog/other'}
        for key, value in signals.items():
            with self.subTest(signal=key):
                facts = self.facts(1440)
                facts['widths'].update(self.facts(375)['widths'])
                facts['widths']['1440'][key] = value
                ok, reasons = self.verdict(facts)
                self.assertFalse(ok)
                self.assertTrue(reasons, key)

    def test_no_text_measured_fails(self):
        facts = self.facts(1440)
        facts['widths'].update(self.facts(375)['widths'])
        facts['widths']['1440']['text_nodes'] = 0
        self.assertFalse(self.verdict(facts)[0])

    def test_no_visible_text_fails(self):
        facts = self.facts(1440)
        facts['widths'].update(self.facts(375)['widths'])
        facts['widths']['375']['visible_text_nodes'] = 0
        ok, reasons = self.verdict(facts)
        self.assertFalse(ok)
        self.assertIn('no_visible_text:375', reasons)

    def test_facts_must_be_bound_to_their_route(self):
        facts = self.facts(1440, route='/ctl/plain/')
        facts['widths'].update(self.facts(375, route='/ctl/plain/')['widths'])
        self.assertEqual(mv.verdict(facts, route='/ctl/plain/'), (True, []))
        ok, reasons = mv.verdict(facts, route='/ctl/other/')
        self.assertFalse(ok)
        self.assertTrue(any(reason.startswith('route_mismatch:') for reason in reasons), reasons)
        unbound = self.facts(1440, route=None)
        unbound['widths'].update(self.facts(375, route=None)['widths'])
        ok, reasons = mv.verdict(unbound, route='/ctl/plain/')
        self.assertFalse(ok)
        self.assertTrue(any(reason.startswith('route_mismatch:') for reason in reasons), reasons)

    def test_width_label_mismatch_fails(self):
        facts = self.facts(1440)
        facts['widths'].update(self.facts(375)['widths'])
        facts['widths']['375']['width'] = 1440
        ok, reasons = self.verdict(facts)
        self.assertFalse(ok)
        self.assertIn('width_label_mismatch:375:1440', reasons)

    def test_unrunnable_or_unparsable_probe_fails_closed(self):
        junk = subprocess.CompletedProcess(['node'], 1, '{not json', 'boom')
        scenarios = (
            ('probe_failed', {'side_effect': OSError('node missing')}),
            ('probe_failed', {'side_effect': subprocess.TimeoutExpired('node', 1)}),
            ('probe_output_unparsable', {'return_value': junk}),
        )
        for expected, kwargs in scenarios:
            with self.subTest(expected=expected, kwargs=kwargs):
                with mock.patch.object(mv.subprocess, 'run', **kwargs):
                    facts = mv.measure('/nonexistent', ['/ctl/plain/'])
                self.assertIn(expected, facts['/ctl/plain/']['error'])
                ok, reasons = mv.verdict(facts['/ctl/plain/'], route='/ctl/plain/')
                self.assertFalse(ok)
                self.assertTrue(any(reason.startswith('probe_') for reason in reasons), reasons)


class RouteTest(unittest.TestCase):
    def test_exported_index_maps_to_loopback_route(self):
        self.assertEqual(mv.route_for('/repo/out/blog/x/index.html', '/repo/out'), '/blog/x/')
        self.assertEqual(mv.route_for('/repo/out/index.html', '/repo/out'), '/')
        self.assertIsNone(mv.route_for('/repo/out/llms.txt', '/repo/out'))
        self.assertIsNone(mv.route_for('https://edgelesslab.com/blog/x/', '/repo/out'))
        self.assertIsNone(mv.route_for('/tmp/elsewhere/index.html', '/repo/out'))


NAV = '''<header><nav><a href="/">Home</a>
<button type="button" aria-expanded="{expanded}" aria-label="Menu">Menu</button>
<a class="desk" href="/lia">LIA</a></nav></header>'''

BASE_CSS = '@media (max-width:767px){nav .desk{display:none}}\n'

PAGE = '''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Visibility control</title>
<link rel="stylesheet" href="/css/{name}.css">{extra_links}</head>
<body>{nav}
<article><h1>Visibility control article</h1>
<p>Article text stays readable at every width.</p>{body}</article></body></html>'''


def route(name):
    return '/ctl/%s/' % name


# The six §2.1 controls plus fail-closed extras. (value: (stylesheet, body, nav expanded, extra links))
CONTROLS = {
    'plain': ('body{color:#111}', '<span class="ctl">Visible control text.</span>', 'false', ''),
    'none': (BASE_CSS, '<span class="ctl">Visible control text.</span>'
                       '<div hidden><p>Hidden attribute text.</p></div><span aria-hidden="true">Aria hidden text</span>', 'false', ''),
    'reveal': (BASE_CSS + '[data-reveal="pending"]{opacity:0}', '<span class="ctl" data-reveal="pending">Text hidden by a reveal rule.</span>', 'false', ''),
    'dynamic': (BASE_CSS + ':root{--spacing:.25rem}\n.ctl{display:inline-block;height:calc(var(--spacing) * 0)}', '<span class="ctl">Text boxed away by a dynamic value.</span>', 'false', ''),
    'layered': (BASE_CSS + '@layer utilities{.ctl{display:none}}', '<span class="ctl">Text hidden from inside a layer.</span>', 'false', ''),
    'mq': (BASE_CSS + '@media (max-width:500px){.ctl{display:none}}', '<span class="ctl">Text hidden only under the narrow breakpoint.</span>', 'false', ''),
    'missingimport': ('@import url("/css/missing-sheet.css");\n' + BASE_CSS, '<span class="ctl">Text served beside a missing import.</span>', 'false', ''),
    'remote': (BASE_CSS, '<span class="ctl">Text served beside a remote stylesheet.</span>', 'false',
               '<link rel="stylesheet" href="https://example.invalid/remote.css">'),
    'missinglink': (BASE_CSS, '<span class="ctl">Text served beside a broken linked stylesheet.</span>', 'false',
                    '<link rel="stylesheet" href="/css/missing-link.css">'),
    'openmenu': (BASE_CSS, '<span class="ctl">Text beside an open menu.</span>', 'true', ''),
    'navprose': (BASE_CSS + ' nav .panel{display:none}', '<nav><button type="button" aria-expanded="false">Menu</button>'
                 '<div class="panel"><p>Hidden prose inside a closed navigation panel.</p></div></nav>', 'false', ''),
}

SR_ONLY_CSS = '.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}\n'
# The same 1px stub without clip-path/clip: overflow alone hides the text.
SR_OVERFLOW_CSS = '.sro{position:absolute;width:1px;height:1px;overflow:hidden;white-space:nowrap}\n'

# One control per hiding technique the probe must detect (F1): each hides its `.ctl`
# text at both widths, so its measured verdict must fail with hidden_count > 0.
HIDDEN_BY = {
    'opacity': ('.ctl{opacity:.01}', ''),
    'effopacity': ('.wrap{opacity:.2}.wrap .ctl{opacity:.2}', '<span class="wrap"><span class="ctl">Text dimmed by nested opacity.</span></span>'),
    'clippath': ('.ctl{display:inline-block;clip-path:inset(50%)}', ''),
    'cliprect': ('.ctl{position:absolute;clip:rect(0 0 0 0)}', ''),
    'offscreen': ('.ctl{position:absolute;left:-9999px}', ''),
    'offscreentop': ('.ctl{position:absolute;top:-9999px}', ''),
    'filteropacity': ('.ctl{filter:opacity(0)}', ''),
    'animated': ('@keyframes hideit{to{opacity:0}}\n.ctl{animation:hideit 0s 5s forwards}', ''),
    'darkmode': ('@media (prefers-color-scheme: dark){.ctl{display:none}}', ''),
    'darktransition': ('@media (prefers-color-scheme: dark){.ctl{opacity:0;transition:opacity 10s linear}}', ''),
    'geomkeyframe': ('@keyframes shrink{to{max-height:0;overflow:hidden}}\n.ctl{display:inline-block;max-height:200px;overflow:hidden;animation:shrink 0s 5s forwards}', ''),
    'oklchalpha': ('.ctl{color:oklch(0.5 0.1 200 / 0)}', ''),
    'colormix': ('.ctl{color:color-mix(in srgb, black 0%, transparent)}', ''),
    'delayedslide': ('@keyframes slidein{from{left:-9999px}to{left:0}}\n.ctl{position:relative;left:-9999px;animation:slidein 1s 30s both}', ''),
    'infinitecycle': ('@keyframes out{0%,10%{left:0}90%,to{left:-9999px}}\n.ctl{position:relative;animation:out 10s linear infinite}', ''),
    'transparent': ('.ctl{color:transparent}', ''),
    'textfill': ('.ctl{-webkit-text-fill-color:transparent}', ''),
    'indent': ('.ctl{display:block;text-indent:-9999px;white-space:nowrap}', ''),
    'tinyfont': ('.ctl{font-size:0}', ''),
    'vishidden': ('.ctl{visibility:hidden}', ''),
}
CONTROLS.update({
    name: (BASE_CSS + rule, body or '<span class="ctl">Text hidden by a CSS technique.</span>', 'false', '')
    for name, (rule, body) in HIDDEN_BY.items()
})

_CLOSED_NAV = '<span class="ctl">Visible control text.</span><nav><button type="button" aria-expanded="%s">Menu</button>%s</nav>'
CONTROLS.update({
    # sr-only is hidden text wherever it sits inside the audited scope: prose, a
    # clipped long link, or the accessible name of a control, inside a closed nav or
    # outside it. There is NO page-wide visually-hidden tolerance.
    'srprose': (BASE_CSS + SR_ONLY_CSS, '<span class="sr">Article prose clipped to a single pixel.</span>', 'false', ''),
    'srlonglink': (BASE_CSS + SR_ONLY_CSS,
                   '<a class="sr" href="/x">A clipped link label long enough to read as prose rather than an accessible name</a>', 'false', ''),
    'srlabel': (BASE_CSS + SR_ONLY_CSS,
                '<nav><button type="button" aria-expanded="false">Menu</button>'
                '<button type="button"><span class="sr">Toggle theme</span></button></nav>', 'false', ''),
    'srlabelnavhidden': (BASE_CSS + SR_ONLY_CSS + ' nav .desk{display:none}',
                '<nav><button type="button" aria-expanded="false">Menu</button>'
                '<a class="desk" href="/search"><span class="sr">Search</span></a></nav>', 'false', ''),
    'srlabelbody': (BASE_CSS + SR_ONLY_CSS, '<button type="button"><span class="sr">Toggle theme</span></button>', 'false', ''),
    'srlabelopen': (BASE_CSS + SR_ONLY_CSS,
                '<nav><button type="button" aria-expanded="true">Menu</button>'
                '<button type="button"><span class="sr">Toggle theme</span></button></nav>', 'false', ''),
    'srlabelnoexpanded': (BASE_CSS + SR_ONLY_CSS,
                '<nav><button type="button">Shop</button>'
                '<button type="button"><span class="sr">Toggle theme</span></button></nav>', 'false', ''),
    'srproseinnav': (BASE_CSS + SR_ONLY_CSS,
                '<nav><button type="button" aria-expanded="false">Menu</button>'
                '<p class="sr">Hidden sentence inside the closed navigation.</p></nav>', 'false', ''),
    # sr-only by overflow clipping alone (no clip-path) is hidden text too: inside
    # the article and on a closed-nav control label alike.
    'sroverflow': (BASE_CSS + SR_OVERFLOW_CSS,
                   '<span class="sro">Article prose clipped to one pixel by overflow alone.</span>', 'false', ''),
    'srlabeloverflow': (BASE_CSS + SR_OVERFLOW_CSS,
                '<nav><button type="button" aria-expanded="false">Menu</button>'
                '<button type="button"><span class="sro">Toggle theme</span></button></nav>', 'false', ''),
    # Prose parked in a closed <details> is hidden by the user agent, not by CSS.
    'detailsclosed': (BASE_CSS,
                '<details><summary>Read more</summary>'
                '<p>Prose parked in a closed details element.</p></details>', 'false', ''),
    # JavaScript is disabled during measurement: a script that hides text and throws
    # must neither run nor contribute a page error.
    'jsoff': (BASE_CSS, '<span class="ctl">Visible control text.</span>'
                        '<script>document.querySelector(".ctl").style.display="none";throw new Error("script ran")</script>', 'false', ''),
    # The closed-nav exemption (in scope, inside the article) tolerates a layout-hidden
    # short control label in a closed nav and nothing else.
    'innavclosed': (BASE_CSS + ' nav .m{display:none}',
                    '<nav><button type="button" aria-expanded="false">Menu</button><a class="m" href="/lia">LIA</a></nav>', 'false', ''),
    'innavopen': (BASE_CSS + ' nav .m{display:none}',
                  '<nav><button type="button" aria-expanded="true">Menu</button><a class="m" href="/lia">LIA</a></nav>', 'false', ''),
    'innavnoclosed': (BASE_CSS + ' nav .m{display:none}',
                      '<nav><button type="button">Menu</button><a class="m" href="/lia">LIA</a></nav>', 'false', ''),
    # A nav exemption is void unless every button[aria-expanded] in that nav reads "false".
    'expandedempty': (BASE_CSS + ' nav .m{display:none}', _CLOSED_NAV % ('', '<a class="m" href="/lia">LIA</a>'), 'false', ''),
    'expandedtrue': (BASE_CSS + ' nav .m{display:none}', _CLOSED_NAV % ('TRUE', '<a class="m" href="/lia">LIA</a>'), 'false', ''),
    # Exemption limits: a long label or a label with block content is not chrome text.
    'navlonglabel': (BASE_CSS + ' nav .m{display:none}', _CLOSED_NAV % (
        'false', '<a class="m" href="/y">A closed navigation label that is far too long to count as chrome</a>'), 'false', ''),
    'navblocklabel': (BASE_CSS + ' nav .m{display:none}', _CLOSED_NAV % (
        'false', '<a class="m" href="/z"><div>Block text inside a nav label</div></a>'), 'false', ''),
})

def _scope_page(css, body):
    return css, ('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Scope control</title>\n'
                 '<link rel="stylesheet" href="/css/scope.css"></head>\n<body>%s</body></html>' % body)


# Scope controls: the audited text scope is the first <article>, else the first
# <main>, else the document root (exactly what the static gate reads), plus every
# <h1> document-wide. Each page is a full document so the scope choice is explicit.
SCOPE_PAGES = {
    'chrome': _scope_page(
        SR_ONLY_CSS + '@media (max-width:767px){nav .desk{display:none}}\n',
        '<a class="sr" href="#main-content">Skip to main content</a>\n'
        '<header><nav><button type="button" aria-expanded="false">Menu</button>'
        '<a class="desk" href="/lia">LIA<span class="sr">, opens in a new tab</span></a>'
        '<button type="button"><span class="sr">Search</span></button>'
        '<button type="button"><span class="sr">Switch to light mode</span></button></nav></header>\n'
        '<article><h1>Chrome control article</h1><p>Article text stays readable at every width.</p></article>'),
    'chromehidden': _scope_page(
        '.ghost{display:none}\n',
        '<article><h1>Chrome control article</h1><p>Article text stays readable at every width.</p></article>\n'
        '<footer><p class="ghost">Hidden footer prose outside the article scope.</p></footer>'),
    'h1hiddenout': _scope_page(
        '.ghost{display:none}\n',
        '<header><h1 class="ghost">Hidden heading outside the article</h1></header>\n'
        '<article><h1>Visible article heading</h1><p>Article text stays readable at every width.</p></article>'),
    'mainclean': _scope_page(
        'nav .desk{display:none}\n',
        '<header><nav><button type="button" aria-expanded="false">Menu</button>'
        '<a class="desk" href="/lia">LIA</a></nav></header>\n'
        '<main><h1>Main heading</h1><p>Main text stays readable.</p></main>'),
    'mainonly': _scope_page(
        '.ghost{display:none}\n',
        '<main><h1>Main heading</h1><p>Main text stays readable.</p>'
        '<p class="ghost">Hidden prose inside main.</p></main>'),
    'mainarticle': _scope_page(
        '.ghost{display:none}\n',
        '<main><p class="ghost">Hidden main prose before the article.</p>'
        '<article><h1>Article heading</h1><p>Article text stays readable.</p></article></main>'),
    'rootonly': _scope_page(
        '@media (max-width:767px){nav .desk{display:none}}\n',
        '<nav><button type="button" aria-expanded="false">Menu</button>'
        '<a class="desk" href="/lia">LIA</a></nav>\n'
        '<h1>Root heading</h1><p>Body text stays readable.</p>'),
    'rootprose': _scope_page(
        '.ghost{display:none}\n',
        '<h1>Root heading</h1><p>Body text stays readable.</p>'
        '<p class="ghost">Hidden prose at the document root.</p>'),
}


def scope_route(name):
    return '/scope/%s/' % name


def build_export(root):
    root = Path(root)
    (root / 'css').mkdir(parents=True, exist_ok=True)
    for name, (css, body, expanded, extra_links) in CONTROLS.items():
        directory = root / 'ctl' / name
        directory.mkdir(parents=True, exist_ok=True)
        (root / 'css' / ('%s.css' % name)).write_text(css, encoding='utf-8')
        (directory / 'index.html').write_text(PAGE.format(name=name, body=body, nav=NAV.format(expanded=expanded), extra_links=extra_links), encoding='utf-8')
    for name, (css, html) in SCOPE_PAGES.items():
        directory = root / 'scope' / name
        directory.mkdir(parents=True, exist_ok=True)
        (root / 'css' / ('scope-%s.css' % name)).write_text(css, encoding='utf-8')
        (directory / 'index.html').write_text(html.replace('/css/scope.css', '/css/scope-%s.css' % name), encoding='utf-8')
    return sorted([route(name) for name in CONTROLS] + [scope_route(name) for name in SCOPE_PAGES])

class BrowserControlTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not shutil.which('node'):
            raise AssertionError('node is required for the measured visibility probe; the browser controls may not be skipped')
        cls.tmp = tempfile.TemporaryDirectory()
        cls.root = Path(cls.tmp.name)
        cls.routes = build_export(cls.root)
        cls.facts = mv.measure(cls.root, cls.routes, timeout=300)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    @staticmethod
    def route_of(name):
        # control pages and scope pages share one facts map but different routes
        return scope_route(name) if name in SCOPE_PAGES else route(name)

    def verdict(self, name):
        path = self.route_of(name)
        return mv.verdict(self.facts[path], route=path)

    def width(self, name, width):
        return self.facts[self.route_of(name)]['widths'][str(width)]

    def test_none_control_passes_with_only_the_closed_nav_exemption(self):
        ok, reasons = self.verdict('none')
        self.assertEqual((ok, reasons), (True, []))
        narrow, wide = self.width('none', 375), self.width('none', 1440)
        self.assertEqual(narrow['hidden_count'], 0)
        self.assertEqual({s['exemption'] for s in narrow['exempt_samples']}, {'nav-closed-disclosure'})
        self.assertGreaterEqual(narrow['exempt_chrome_hidden'], 1, 'closed mobile nav label must be the exempt chrome')
        self.assertEqual(wide['exempt_chrome_hidden'], 0, 'nav label is visible at 1440')
        self.assertGreaterEqual(narrow['gate_excluded_text_nodes'], 2, 'hidden attribute + aria-hidden text stay gate-excluded')
        self.assertEqual(narrow['console_errors'], [])
        self.assertEqual(narrow['failed_responses'], [])

    def test_reveal_control_still_fails(self):
        for width in (1440, 375):
            self.assertGreater(self.width('reveal', width)['hidden_count'], 0, width)
        ok, reasons = self.verdict('reveal')
        self.assertFalse(ok)
        self.assertTrue(any(reason.startswith('hidden_text:') for reason in reasons), reasons)

    def test_dynamic_control_still_fails(self):
        for width in (1440, 375):
            self.assertGreater(self.width('dynamic', width)['hidden_count'], 0, width)
        self.assertFalse(self.verdict('dynamic')[0])

    def test_layered_control_still_fails(self):
        for width in (1440, 375):
            self.assertGreater(self.width('layered', width)['hidden_count'], 0, width)
        self.assertFalse(self.verdict('layered')[0])

    def test_mq_control_fails_at_the_narrow_width_only(self):
        self.assertEqual(self.width('mq', 1440)['hidden_count'], 0)
        self.assertGreater(self.width('mq', 375)['hidden_count'], 0)
        ok, reasons = self.verdict('mq')
        self.assertFalse(ok)
        self.assertIn('hidden_text:375', ' '.join(reasons))
        self.assertNotIn('hidden_text:1440', ' '.join(reasons))

    def test_missing_import_control_fails_closed(self):
        narrow = self.width('missingimport', 375)
        self.assertTrue(narrow['failed_responses'], narrow)
        self.assertTrue(all(item['status'] == 404 for item in narrow['failed_responses']))
        ok, reasons = self.verdict('missingimport')
        self.assertFalse(ok)
        self.assertTrue(any(reason.startswith('failed_resource:') for reason in reasons), reasons)

    def test_missing_linked_stylesheet_control_fails_closed(self):
        ok, reasons = self.verdict('missinglink')
        self.assertFalse(ok)
        self.assertTrue(any('missing-link.css' in reason for reason in reasons), reasons)
        self.assertTrue(self.width('missinglink', 1440)['sheets_unloaded'] or self.width('missinglink', 1440)['failed_responses'])

    def test_remote_stylesheet_control_fails_closed(self):
        narrow = self.width('remote', 1440)
        self.assertIn('https://example.invalid/remote.css', narrow['remote_requests'])
        ok, reasons = self.verdict('remote')
        self.assertFalse(ok)
        self.assertTrue(any('remote_request' in reason or 'unloaded_stylesheet' in reason for reason in reasons), reasons)

    def test_open_disclosure_outside_the_scope_is_chrome_but_inside_it_fails(self):
        # The site header sits outside the audited article scope, so a hidden header
        # link label is reported as chrome and never counted as hidden article text.
        self.assertEqual(self.width('openmenu', 1440)['hidden_count'], 0)
        self.assertEqual(self.width('openmenu', 1440)['chrome_hidden'], 0)
        narrow = self.width('openmenu', 375)
        self.assertEqual(narrow['hidden_count'], 0)
        self.assertGreaterEqual(narrow['chrome_hidden'], 1)
        self.assertEqual(narrow['exempt_chrome_hidden'], 0, 'an open disclosure voids the exemption')
        self.assertIn('LIA', {sample['text'] for sample in narrow['chrome_samples']})
        self.assertEqual(self.verdict('openmenu'), (True, []))
        # Inside the audited scope the same open disclosure is hidden article text.
        for width in (1440, 375):
            item = self.width('innavopen', width)
            self.assertGreater(item['hidden_count'], 0, width)
            self.assertIn('LIA', {sample['text'] for sample in item['hidden_samples']}, width)
            self.assertFalse(any(sample['element'] == 'a.m' for sample in item['exempt_samples']), width)
        self.assertFalse(self.verdict('innavopen')[0])

    def test_hidden_prose_inside_a_closed_nav_is_not_exempt(self):
        narrow = self.width('navprose', 375)
        self.assertEqual(narrow['exempt_chrome_hidden'], 1, 'only the closed menu link label is exempt')
        self.assertEqual(narrow['hidden_count'], 1)
        self.assertIn('Hidden prose', narrow['hidden_samples'][0]['text'])
        self.assertFalse(self.verdict('navprose')[0])

    def test_each_hiding_technique_fails_at_both_widths(self):
        for name in HIDDEN_BY:
            with self.subTest(technique=name):
                for width in (1440, 375):
                    item = self.width(name, width)
                    self.assertGreater(item['hidden_count'], 0, (name, width))
                    self.assertFalse(any(s['element'].startswith('span.ctl') or s['element'] == 'span.wrap'
                                         for s in item['exempt_samples']), (name, width, item['exempt_samples']))
                ok, reasons = self.verdict(name)
                self.assertFalse(ok, name)
                self.assertTrue(any(reason.startswith('hidden_text:') for reason in reasons), reasons)

    def test_sr_only_inside_the_audited_scope_is_hidden_text_everywhere(self):
        # No page-wide visually-hidden tolerance: clipped prose, a clipped long link
        # and an sr-only accessible name are hidden text wherever they sit inside the
        # audited scope — inside a closed nav, an open nav or outside any nav.
        for name, needle in (('srprose', 'Article prose'), ('srlonglink', 'clipped link label'),
                             ('srlabel', 'Toggle theme'), ('srlabelbody', 'Toggle theme'),
                             ('srlabelopen', 'Toggle theme'), ('srlabelnoexpanded', 'Toggle theme'),
                             ('srlabelnavhidden', 'Search'), ('srproseinnav', 'Hidden sentence'),
                             ('sroverflow', 'overflow alone'), ('srlabeloverflow', 'Toggle theme')):
            with self.subTest(control=name):
                for width in (1440, 375):
                    item = self.width(name, width)
                    self.assertGreater(item['hidden_count'], 0, (name, width))
                    self.assertFalse(any(needle in str(sample.get('text')) for sample in item['exempt_samples']), (name, width))
                ok, reasons = self.verdict(name)
                self.assertFalse(ok, name)
                self.assertTrue(any(reason.startswith('hidden_text:') for reason in reasons), reasons)

    def test_prose_in_a_closed_details_is_hidden_text(self):
        # The user agent hides a closed <details> body without any CSS rule for it:
        # the measured probe must still count it as hidden text in the audited scope.
        for width in (1440, 375):
            item = self.width('detailsclosed', width)
            self.assertGreater(item['hidden_count'], 0, width)
            self.assertTrue(any('closed details' in str(sample.get('text')) for sample in item['hidden_samples']), width)
        ok, reasons = self.verdict('detailsclosed')
        self.assertFalse(ok)
        self.assertTrue(any(reason.startswith('hidden_text:') for reason in reasons), reasons)

    def test_scope_outside_chrome_sr_only_is_reported_not_failed(self):
        # The reviewed article keeps sr-only node 1 (skip link) and 3 (nav control
        # labels) outside <article>: chrome, counted in chrome_hidden with samples.
        for width in (1440, 375):
            item = self.width('chrome', width)
            self.assertEqual(item['text_scope'], 'article', width)
            self.assertEqual(item['hidden_count'], 0, width)
            texts = {sample['text'] for sample in item['chrome_samples']}
            self.assertTrue({'Skip to main content', 'Search', 'Switch to light mode'} <= texts, (width, texts))
            self.assertTrue(any('opens in a new tab' in text for text in texts), (width, texts))
            self.assertGreaterEqual(item['chrome_hidden'], 4, width)
        self.assertEqual(self.verdict('chrome'), (True, []))

    def test_hidden_chrome_outside_the_scope_is_counted_but_is_not_article_text(self):
        for width in (1440, 375):
            item = self.width('chromehidden', width)
            self.assertEqual(item['text_scope'], 'article', width)
            self.assertEqual(item['hidden_count'], 0, width)
            self.assertEqual(item['chrome_hidden'], 1, width)
            self.assertIn('Hidden footer prose', item['chrome_samples'][0]['text'])
        self.assertEqual(self.verdict('chromehidden'), (True, []))

    def test_hidden_h1_outside_the_scope_still_fails(self):
        for width in (1440, 375):
            item = self.width('h1hiddenout', width)
            self.assertEqual(item['text_scope'], 'article', width)
            self.assertGreater(item['hidden_count'], 0, width)
            self.assertIn('Hidden heading', item['hidden_samples'][0]['text'])
        ok, reasons = self.verdict('h1hiddenout')
        self.assertFalse(ok)
        self.assertTrue(any(reason.startswith('hidden_text:') for reason in reasons), reasons)

    def test_text_scope_mirrors_the_static_gate(self):
        self.assertEqual(self.verdict('mainclean'), (True, []))
        self.assertEqual(self.width('mainclean', 1440)['text_scope'], 'main')
        self.assertEqual(self.width('mainclean', 1440)['hidden_count'], 0)
        self.assertEqual(self.verdict('mainarticle'), (True, []))
        self.assertEqual(self.width('mainarticle', 1440)['text_scope'], 'article')
        self.assertEqual(self.width('mainarticle', 1440)['hidden_count'], 0)
        self.assertGreaterEqual(self.width('mainarticle', 1440)['chrome_hidden'], 1)
        self.assertEqual(self.width('mainonly', 1440)['text_scope'], 'main')
        self.assertGreater(self.width('mainonly', 1440)['hidden_count'], 0)
        self.assertFalse(self.verdict('mainonly')[0])
        self.assertEqual(self.verdict('rootonly'), (True, []))
        narrow = self.width('rootonly', 375)
        self.assertEqual(narrow['text_scope'], 'document')
        self.assertEqual(narrow['hidden_count'], 0)
        self.assertGreaterEqual(narrow['exempt_chrome_hidden'], 1, 'closed-nav exemption applies inside the document scope')
        self.assertEqual(self.width('rootprose', 1440)['text_scope'], 'document')
        self.assertGreater(self.width('rootprose', 1440)['hidden_count'], 0)
        self.assertFalse(self.verdict('rootprose')[0])

    def test_closed_nav_exemption_inside_the_scope_is_structural(self):
        for width in (1440, 375):
            item = self.width('innavclosed', width)
            self.assertEqual(item['hidden_count'], 0, width)
            # at 375 the page header's own closed-nav link label is exempt chrome too
            self.assertEqual(item['exempt_chrome_hidden'], 1 if width == 1440 else 2, width)
            self.assertEqual({sample['exemption'] for sample in item['exempt_samples']}, {'nav-closed-disclosure'}, width)
            in_scope = [sample for sample in item['exempt_samples'] if sample['element'] == 'a.m']
            self.assertEqual([sample['text'] for sample in in_scope], ['LIA'], width)
        self.assertEqual(self.verdict('innavclosed'), (True, []))
        for name in ('innavopen', 'innavnoclosed'):
            with self.subTest(control=name):
                for width in (1440, 375):
                    item = self.width(name, width)
                    self.assertGreater(item['hidden_count'], 0, (name, width))
                    self.assertIn('LIA', {sample['text'] for sample in item['hidden_samples']}, (name, width))
                    self.assertFalse(any(sample['element'] == 'a.m' for sample in item['exempt_samples']), (name, width))
                self.assertFalse(self.verdict(name)[0], name)

    def test_closed_nav_exemption_needs_every_aria_expanded_exactly_false(self):
        for name in ('expandedempty', 'expandedtrue'):
            with self.subTest(control=name):
                for width in (1440, 375):
                    self.assertGreater(self.width(name, width)['hidden_count'], 0, (name, width))
                self.assertFalse(self.verdict(name)[0], name)

    def test_exemption_rejects_long_labels_and_block_content(self):
        for name in ('navlonglabel', 'navblocklabel'):
            with self.subTest(control=name):
                for width in (1440, 375):
                    item = self.width(name, width)
                    self.assertGreater(item['hidden_count'], 0, (name, width))
                    self.assertFalse(any(s['element'] == 'a.m' for s in item['exempt_samples']), (name, width, item['exempt_samples']))
                    if width == 1440:
                        self.assertEqual(item['exempt_chrome_hidden'], 0, (name, width))
                    else:
                        self.assertEqual({s['exemption'] for s in item['exempt_samples']}, {'nav-closed-disclosure'}, (name, width))
                        self.assertTrue(all(s['element'] != 'a.m' for s in item['exempt_samples']))
                self.assertFalse(self.verdict(name)[0], name)

    def test_measurement_runs_with_javascript_disabled(self):
        self.assertEqual(self.verdict('jsoff'), (True, []))
        for width in (1440, 375):
            item = self.width('jsoff', width)
            self.assertEqual(item['hidden_count'], 0, width)
            self.assertEqual(item['page_errors'], [], width)
            self.assertEqual(item['console_errors'], [], width)


class CiteTestIntegrationTest(unittest.TestCase):
    def test_static_gate_stays_first_and_only_generic_issues_are_measured(self):
        if not shutil.which('node'):
            raise AssertionError('node is required for the measured visibility probe; the integration control may not be skipped')
        import cite_test as cite
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            build_export(root)
            targets = [str(root / 'ctl' / name / 'index.html') for name in ('plain', 'layered', 'missinglink', 'missingimport')]
            pages = {target: cite.parse_page(cite.read_target(target), target, str(root)) for target in targets}

            # The static pass already decides the clean page; generic issues keep it unverified.
            self.assertEqual(pages[targets[0]]['visibility'], 'verified_static_css')
            self.assertEqual(pages[targets[1]]['visibility'], 'unverified_external_css')

            planned = cite.plan_measurement(targets, str(root))
            self.assertEqual(set(planned), {targets[1]}, 'only the generic-issue page may be measured')
            self.assertIn('missinglink', targets[2])
            self.assertNotIn(targets[2], planned)
            self.assertNotIn(targets[3], planned)

            shared = {'answer': 'x', 'quote': 'Article text stays readable at every width.', 'answers_title': True}
            llms = '[Example](https://edgelesslab.com/blog/ctl/)'
            measured_page = pages[targets[1]]
            evidence = cite.apply_measured_visibility(measured_page, planned[targets[1]], route('layered'))
            self.assertEqual(evidence['verdict'], 'failed', 'layered control must still fail after measurement')
            # Facts must be bound to this exact route: an unbound or mismatched route
            # never yields measured evidence, and a clean route's facts cannot stand in.
            self.assertIsNone(cite.apply_measured_visibility(measured_page, planned[targets[1]]))
            self.assertIsNone(cite.apply_measured_visibility(measured_page, planned[targets[1]], route('plain')))
            checks = cite.check_page(measured_page, llms, None)
            self.assertFalse(checks['visibility_verified'])
            self.assertTrue(checks['answer_block'])

            # The clean static page is never handed to the measurement verdict.
            self.assertIsNone(cite.apply_measured_visibility(pages[targets[0]], planned[targets[1]], route('plain')))
            self.assertTrue(cite.check_page(pages[targets[0]], llms, None)['visibility_verified'])
            row = cite.audit_target(targets[1], llms, None, None, None, str(root), planned[targets[1]])
            self.assertFalse(row['structural_pass'])
            self.assertEqual(row['visibility_measured']['verdict'], 'failed')
            self.assertIsNone(cite.audit_target(targets[1], llms, None, None, None, str(root), None)['visibility_measured'])


if __name__ == '__main__':
    unittest.main()
