"""Smoke the real static export at desktop and mobile widths; no external server."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
EVIDENCE = ROOT / 'output/lia-graphs'
EVIDENCE.mkdir(parents=True, exist_ok=True)
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT / 'out')))
thread = Thread(target=server.serve_forever, daemon=True)
thread.start()
results = []
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, channel='chrome')
        for width in [1440, 375]:
            for route in ['lia/', 'lia/record/']:
                page = browser.new_page(viewport={'width': width, 'height': 1000}, device_scale_factor=1)
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
                page.on('response', lambda response: errors.append(f'HTTP {response.status}: {response.url}') if response.status >= 400 else None)
                response = page.goto(f'http://127.0.0.1:{server.server_port}/{route}', wait_until='networkidle')
                assert response is not None and response.status == 200
                page.evaluate('document.fonts.ready')
                page.locator('#record-graph').scroll_into_view_if_needed()
                page.wait_for_timeout(200)
                metrics = page.evaluate('''() => ({width: innerWidth, scrollWidth: document.documentElement.scrollWidth, graph: document.querySelector('#record-graph img').currentSrc, broken: [...document.images].filter(i => i.complete && !i.naturalWidth).map(i => i.src)})''')
                assert metrics['scrollWidth'] <= width, metrics
                assert ('R1-mobile.svg' if width == 375 else 'R1.svg') in metrics['graph'], metrics
                assert not metrics['broken'], metrics
                assert not errors, errors
                basename = route.replace('/', '-').rstrip('-') + '-' + str(width)
                page.screenshot(path=str(EVIDENCE / (basename + '.png')), full_page=True)
                page.locator('#record-graph').screenshot(path=str(EVIDENCE / (basename + '-graph.png')))
                if route == 'lia/':
                    for fid in ['f3', 'f5', 'f7']:
                        link = page.locator(f'#preview-{fid} > a')
                        link.click()
                        assert page.url.endswith(f'/lia/read/#figure-{fid}')
                        assert page.locator(f'#figure-{fid}').count() == 1
                        page.go_back(wait_until='networkidle')
                results.append({'route': route, 'viewport': width, **metrics, 'errors': errors})
                page.close()
        # Verify the privacy-preserving source bridge without visiting GitHub.
        page = browser.new_page()
        page.route('https://github.com/**', lambda route: route.fulfill(status=200, body='<title>Intercepted source target</title>'))
        repository = json.loads((ROOT / 'public/lia/data/provenance.json').read_text())['repository']
        for query, suffix in [('', ''), ('?view=record', '/tree/main/record'), ('?view=submit', '/issues/new?template=submit-excavation.yml'), ('?commit=' + 'a' * 40, '/commit/' + 'a' * 40)]:
            page.goto(f'http://127.0.0.1:{server.server_port}/lia/source/{query}')
            page.wait_for_url(repository + suffix)
            assert page.url == repository + suffix
        page.close()
        browser.close()
finally:
    server.shutdown()
(EVIDENCE / 'smoke.json').write_text(json.dumps(results, indent=2) + '\n')
print(json.dumps(results, indent=2))
