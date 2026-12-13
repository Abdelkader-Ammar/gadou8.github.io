"""Site icon: a plain lime ticket with a plane, on a transparent background.

Writes assets/img/favicon.svg. The 180 px assets/img/apple-touch-icon.png is a screenshot of it
(open the SVG at 180 x 180 in a browser), so no extra Python packages are needed.
Run: python tools/icon/build_icon.py
"""
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'img')

# a plain lime ticket, tilted: a perforation line and a small plane, nothing else
PLANE = 'M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z'
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <g transform="rotate(-14 32 32)">
    <rect x="5" y="18" width="54" height="28" rx="4.5" fill="#c6ff00" stroke="#0b0c0f" stroke-width="1.6"/>
    <path d="M43 21.5v21" stroke="#0b0c0f" stroke-width="1.8" stroke-dasharray="2.6 2.4"/>
    <path d="{PLANE}" fill="#0b0c0f" transform="translate(12.5 20) scale(1) rotate(90 12 12)"/>
  </g>
</svg>
'''
with open(os.path.join(OUT, 'favicon.svg'), 'w', encoding='utf8') as fh:
    fh.write(svg)
print('favicon.svg written,', len(svg), 'bytes')
