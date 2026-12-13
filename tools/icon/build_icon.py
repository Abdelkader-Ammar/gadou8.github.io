"""Site icon: a lime boarding pass (the passes tucked in the passport) on a transparent background.

Writes assets/img/favicon.svg. The 180 px assets/img/apple-touch-icon.png is a screenshot of it
(open the SVG at 180 x 180 in a browser), so no extra Python packages are needed.
Run: python tools/icon/build_icon.py
"""
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'img')

# a lime boarding pass: tear notches, a barcode on the main part, a dark outline so it holds on light tabs too
bars = ''.join(f'<path d="M{x} 25v14"/>' for x in (10, 12.6, 14.4, 17.4, 19.6, 22.8, 24.6, 27.4, 30.2, 32.4, 35))
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="M9 15H39A4.2 4.2 0 0 0 47.4 15H55A5 5 0 0 1 60 20V44A5 5 0 0 1 55 49H47.4A4.2 4.2 0 0 0 39 49H9A5 5 0 0 1 4 44V20A5 5 0 0 1 9 15Z"
        fill="#c6ff00" stroke="#0b0c0f" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M43.2 22v3.4M43.2 30.3v3.4M43.2 38.6v3.4" stroke="#0b0c0f" stroke-width="1.8" stroke-linecap="round"/>
  <g stroke="#0b0c0f" stroke-width="1.5">{bars}</g>
  <path d="M49 25h6M49 30h4M49 39h6" stroke="#0b0c0f" stroke-width="2" stroke-linecap="round"/>
</svg>
'''
with open(os.path.join(OUT, 'favicon.svg'), 'w', encoding='utf8') as fh:
    fh.write(svg)
print('favicon.svg written,', len(svg), 'bytes')
