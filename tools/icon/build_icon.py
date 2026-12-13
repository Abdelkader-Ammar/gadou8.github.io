"""Site icon: a lime boarding pass standing up, filling the square, on a transparent background.

Writes assets/img/favicon.svg. The 180 px assets/img/apple-touch-icon.png is a screenshot of it
(open the SVG at 180 x 180 in a browser), so no extra Python packages are needed.
Run: python tools/icon/build_icon.py
"""
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'img')

# a boarding pass standing up, filling as much of the square as it can: a plane on top,
# a tear line with side notches, a barcode on the stub
PLANE = 'M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z'
BARS = ''.join(f'<path d="M{x} 49.5v8"/>' for x in (14, 16.6, 18.6, 21.8, 24.2, 27.6, 30, 33.2, 35.6, 38.8, 41.4, 44.2, 46.4, 49.4))
TICKET = ('M13 2H51A5 5 0 0 1 56 7V40A4.5 4.5 0 0 0 56 49V57A5 5 0 0 1 51 62H13A5 5 0 0 1 8 57V49'
          'A4.5 4.5 0 0 0 8 40V7A5 5 0 0 1 13 2Z')
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="{TICKET}" fill="#c6ff00" stroke="#0b0c0f" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="{PLANE}" fill="#0b0c0f" transform="translate(13.4 3.4) scale(1.55)"/>
  <path d="M15 44.5h34" stroke="#0b0c0f" stroke-width="2" stroke-dasharray="3 2.6"/>
  <g stroke="#0b0c0f" stroke-width="1.5">{BARS}</g>
</svg>
'''
with open(os.path.join(OUT, 'favicon.svg'), 'w', encoding='utf8') as fh:
    fh.write(svg)
print('favicon.svg written,', len(svg), 'bytes')
