#!/usr/bin/env python3
"""Serve the built site (dist/) the way Vercel and Netlify do: clean URLs and the branded 404.

    node scripts/build.mjs && python3 scripts/serve.py [port]    # http://127.0.0.1:4322
"""
import http.server, json, os, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')

# Send the same site-wide headers as production (Content-Security-Policy and friends) from vercel.json.
SITE_HEADERS = [(h['key'], h['value']) for r in json.load(open(os.path.join(ROOT, '..', 'vercel.json'))).get('headers', [])
                if r['source'] == '/(.*)' for h in r['headers']]

class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def end_headers(self):
        for k, v in SITE_HEADERS: self.send_header(k, v)
        super().end_headers()
    def send_head(self):
        p = self.path.split('?')[0].split('#')[0]
        if p.endswith('.html') and p != '/404.html':
            self.send_response(308); self.send_header('Location', p[:-5].replace('/index', '/') or '/'); self.end_headers(); return None
        if p != '/' and p.endswith('/'):
            self.send_response(308); self.send_header('Location', p.rstrip('/')); self.end_headers(); return None
        f = os.path.join(ROOT, p.lstrip('/'))
        if p != '/' and '.' not in os.path.basename(p) and os.path.exists(f + '.html'):
            self.path = p + '.html'
        elif not os.path.exists(f):
            self.send_response(404); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.end_headers()
            self.wfile.write(open(os.path.join(ROOT, '404.html'), 'rb').read() if os.path.exists(os.path.join(ROOT, '404.html')) else b'Not found'); return None
        return super().send_head()

port = int(sys.argv[1]) if len(sys.argv) > 1 else 4322
print(f'serving dist/ on http://127.0.0.1:{port}')
class S(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # the default backlog of 5 drops connections when a page loads its 13 scripts at once

S(('127.0.0.1', port), H).serve_forever()
