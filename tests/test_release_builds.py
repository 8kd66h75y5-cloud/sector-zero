"""Check the actual independent Pages builds in a single mobile browser context."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import threading
import unittest
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


class Project(SimpleHTTPRequestHandler):
    def do_GET(self):
        if not self.path.startswith('/sector-zero/'):
            return self.send_error(404)
        self.path = self.path[len('/sector-zero'):]
        super().do_GET()

    def log_message(self, *args):
        pass


class ReleaseBuilds(unittest.TestCase):
    def test_isolated_previews(self):
        root = Path(__file__).resolve().parents[1]
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Project, directory=str(root)))
        self.addCleanup(server.server_close)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        base = f'http://127.0.0.1:{server.server_port}/sector-zero/'
        pw = sync_playwright().start()
        self.addCleanup(pw.stop)
        if os.getenv('BROWSER') == 'webkit':
            browser = pw.webkit.launch(executable_path=os.getenv('WEBKIT_EXECUTABLE'))
        else:
            browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                         args=['--enable-unsafe-swiftshader'])
        self.addCleanup(browser.close)
        print('Browser', browser.version)
        page = browser.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
        if os.getenv('THREE_MODULE'):
            page.route('**/three@0.160.1/build/three.module.js', lambda r: r.fulfill(
                path=os.environ['THREE_MODULE'], content_type='application/javascript',
                headers={'Access-Control-Allow-Origin': '*'}))
        # Advance only the frames needed for deterministic startup under software WebGL.
        page.add_init_script("""
            window.requestAnimationFrame = cb => {window.tick = cb; return 1};
            if (!localStorage.getItem('sector-zero-reborn'))
                localStorage.setItem('sector-zero-reborn','{"xp":800,"operator":2}');
        """)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        requests = []
        page.on('request', lambda req: requests.append(req.url) if req.url.startswith(base) else None)
        stored = {}
        for version, sound in [('0.7a', False), ('0.7b', True)]:
            url = base + 'test-builds/' + version + '/'
            key = 'sector-zero-reborn-preview-' + version.replace('.', '')
            requests.clear()
            page.goto(url)
            page.wait_for_function("document.querySelector('#boot').textContent.includes('ГОТОВ')", polling=100)
            self.assertIn('PREVIEW ' + version.upper(), page.title())
            self.assertTrue(all(u.startswith(url) for u in requests), requests)
            self.assertEqual(page.evaluate('key=>JSON.parse(localStorage.getItem(key)).xp', key), 800)
            page.evaluate("document.querySelector('[data-page=settings]').click()")
            archive = page.locator('#sub a').evaluate('el => el.href')
            self.assertEqual(urlsplit(archive).path, '/sector-zero/legacy-03.html')
            self.assertEqual(page.request.get(archive).status, 200)
            page.evaluate("document.querySelector('[data-sound]').click()")
            if sound:
                page.evaluate("document.querySelector('[data-sound]').click()")
            stored[key] = page.evaluate('key=>localStorage.getItem(key)', key)
            page.reload()
            page.wait_for_function("document.querySelector('#boot').textContent.includes('ГОТОВ')", polling=100)
            self.assertEqual(page.evaluate("async()=> (await import('./src/main.js')).app.profile.sound"), sound)
            self.assertEqual(page.evaluate("localStorage.getItem('sector-zero-reborn')"), '{"xp":800,"operator":2}')
            for name, value in stored.items():
                self.assertEqual(page.evaluate('name=>localStorage.getItem(name)', name), value)
        self.assertFalse(errors, errors)


if __name__ == '__main__':
    unittest.main()
