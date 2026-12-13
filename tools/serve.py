"""Local preview server that never lets the browser cache, so every reload shows the latest files.

Run from the repo root: python tools/serve.py   (then open http://localhost:5191)
"""
import functools
import http.server
import os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PORT = 5191


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()


if __name__ == '__main__':
    handler = functools.partial(NoCache, directory=ROOT)
    with http.server.ThreadingHTTPServer(('', PORT), handler) as httpd:
        print(f'serving {os.path.abspath(ROOT)} at http://localhost:{PORT}')
        httpd.serve_forever()
