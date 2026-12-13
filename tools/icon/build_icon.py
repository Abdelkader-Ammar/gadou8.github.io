"""Site icon: an upright boarding pass drawn as a lime outline, on a transparent background.

Writes assets/img/favicon.svg. The 180 px assets/img/apple-touch-icon.png is a screenshot of it
(open the SVG at 180 x 180 in a browser), so no extra Python packages are needed.
Run: python tools/icon/build_icon.py
"""
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'img')

# a boarding pass standing up, drawn as a lime outline: a plane on top, a tear line with side notches.
# A thin dark line runs under the lime so it still reads on light browser tabs.
PLANE = 'M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z'
TICKET = ('M16 3H48A6 6 0 0 1 54 9V40A4 4 0 0 0 54 48V55A6 6 0 0 1 48 61H16A6 6 0 0 1 10 55V48'
          'A4 4 0 0 0 10 40V9A6 6 0 0 1 16 3Z')
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <g fill="none" stroke-linejoin="round">
    <path d="{TICKET}" stroke="#0b0c0f" stroke-width="5.6" stroke-opacity=".55"/>
    <path d="{TICKET}" stroke="#c6ff00" stroke-width="3.6"/>
    <path d="M16 44h32" stroke="#c6ff00" stroke-width="2.6" stroke-dasharray="3.4 3"/>
  </g>
  <path d="{PLANE}" fill="#c6ff00" stroke="#0b0c0f" stroke-width=".6" stroke-opacity=".55" transform="translate(15.5 6.5) scale(1.38)"/>
</svg>
'''
with open(os.path.join(OUT, 'favicon.svg'), 'w', encoding='utf8') as fh:
    fh.write(svg)
print('favicon.svg written,', len(svg), 'bytes')
