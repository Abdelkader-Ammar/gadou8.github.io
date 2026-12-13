"""Stamps a version on every local stylesheet and script in index.html, so a new deploy is never mixed
with files a browser still has cached from the last one (GitHub Pages lets browsers keep files 10 minutes).

It rewrites ?v=... on the css/js links and rebuilds the import map so every module under js/ is loaded
with the same version, including the ones main.js imports.
Run before pushing: python tools/stamp.py
"""
import json
import os
import re
import time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
INDEX = os.path.join(ROOT, 'index.html')
V = time.strftime('%Y%m%d%H%M')

html = open(INDEX, encoding='utf8').read()

# css and js links: href="css/x.css" / src="js/x.js", with or without an old ?v=
html = re.sub(r'((?:href|src)="(?:css|js)/[^"?]+\.(?:css|js))(?:\?v=[^"]*)?"', rf'\1?v={V}"', html)

# the import map: three from the CDN, plus every local module mapped to its versioned URL
modules = {}
for folder, _, files in os.walk(os.path.join(ROOT, 'js')):
    for f in sorted(files):
        if f.endswith('.js') and f != 'loader.js':   # loader.js is a classic script, not a module
            rel = os.path.relpath(os.path.join(folder, f), ROOT).replace(os.sep, '/')
            modules['./' + rel] = f'./{rel}?v={V}'
imports = {
    'three': 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js',
    'three/addons/': 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/',
    **modules,
}
block = '<script type="importmap">\n' + json.dumps({'imports': imports}, indent=2) + '\n  </script>'
html = re.sub(r'<script type="importmap">.*?</script>', lambda m: block, html, flags=re.S)

open(INDEX, 'w', encoding='utf8').write(html)
print('stamped', V, '·', len(modules), 'modules')
