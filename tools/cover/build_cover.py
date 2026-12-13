"""Builds the cover textures, Norway-style: navy pebbled leather with polished gold foil.

  gold foil   PASSPORT near the top and the ICAO chip symbol at the bottom, nothing else
  leather     a pebbled grain (Voronoi cells with creases between them, plus soft wrinkles),
              the same grain on the front and the back so the whole booklet matches

Writes to assets/textures (full size, plus a half-size copy of each in sm/ for phones):
  cover_color.jpg        navy leather, gold where the foil is
  cover_orm.jpg          R = foil mask, G = roughness, B = metalness
  cover_normal.jpg       grain + debossed foil (Blender convention, +Y up)
  cover_back_normal.jpg  grain only, for the back cover and spine
  cover_foil.png         the foil on its own: the site draws it as a separate mirror-gold layer
Needs numpy, scipy and Pillow. Run from anywhere: python tools/cover/build_cover.py
Font: Cinzel (SIL OFL, see fonts/OFL.txt).
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, zoom

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'assets', 'textures')
SM = os.path.join(OUT, 'sm')
os.makedirs(SM, exist_ok=True)
W, H, S = 2048, 2888, 2
CX = W / 2 + 30                                  # the spine is on the left
TITLE_Y = 380
NAVY = np.array([28, 40, 60], np.float32)
GOLD = np.array([255, 208, 122], np.float32)
rng = np.random.default_rng(7)


def font(name, size, weight=None):
    f = ImageFont.truetype(os.path.join(HERE, 'fonts', name), size)
    if weight:
        f.set_variation_by_name(weight)
    return f


def normal_from(height, strength, base=None):
    gy, gx = np.gradient(height)
    nx, ny = -gx * strength, gy * strength       # +Y up (image rows grow downward)
    n = np.stack([nx, ny, np.ones_like(nx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n


def save(img, name, **kw):
    """Write the full-size texture and a half-size copy for phones."""
    img.save(os.path.join(OUT, name), **kw)
    img.resize((W // 2, H // 2), Image.LANCZOS).save(os.path.join(SM, name), **kw)


def save_normal(n, name):
    save(Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8)), name, quality=92)


# ------------------------------------------------------------------ gold foil: title + chip
foil = Image.new('L', (W * S, H * S), 0)
d = ImageDraw.Draw(foil)
f = font('Cinzel.ttf', 220 * S, 'Bold')
text, track = 'PASSPORT', 40 * S
widths = [d.textlength(c, font=f) for c in text]
x = CX * S - (sum(widths) + track * (len(text) - 1)) / 2
for c, w in zip(text, widths):
    d.text((x, TITLE_Y * S), c, font=f, fill=255)
    x += w + track
sx, sy = CX * S, 2540 * S
d.rounded_rectangle([sx - 95 * S, sy - 60 * S, sx + 95 * S, sy + 60 * S], radius=10 * S, outline=255, width=12 * S)
d.ellipse([sx - 32 * S, sy - 32 * S, sx + 32 * S, sy + 32 * S], outline=255, width=11 * S)
d.line([sx - 95 * S, sy, sx - 32 * S, sy], fill=255, width=11 * S)
d.line([sx + 32 * S, sy, sx + 95 * S, sy], fill=255, width=11 * S)
foil = np.asarray(foil.resize((W, H), Image.LANCZOS), np.float32) / 255

# ------------------------------------------------------------------ pebbled leather grain
# Voronoi cells: each pebble is raised in the middle, with a crease along the cell borders
cell = 24.0
pts = rng.random((int(W * H / cell ** 2 * 1.15), 2)) * [W, H]
tree = cKDTree(pts)
yy, xx = np.mgrid[0:H, 0:W]
q = np.stack([xx.ravel() + 0.5, yy.ravel() + 0.5], -1)
dist, _ = tree.query(q, k=2, workers=-1)
f1, f2 = dist[:, 0].reshape(H, W), dist[:, 1].reshape(H, W)
edge = np.clip((f2 - f1) / (cell * 0.45), 0, 1)
pebble = np.sqrt(edge)                                    # rounded tops, sharp creases
pebble = gaussian_filter(pebble, 1.3)                    # soften the facets into rounded pebbles
size_var = gaussian_filter(rng.random((H // 6 + 1, W // 6 + 1)), 3)
size_var = zoom(size_var, (H / size_var.shape[0], W / size_var.shape[1]), order=1)[:H, :W]
wrinkle = gaussian_filter(rng.standard_normal((H, W)), 22) * 9 + gaussian_filter(rng.standard_normal((H, W)), 60) * 14
fine = gaussian_filter(rng.standard_normal((H, W)), 1.2) * 0.25
grain_h = pebble * (0.8 + 0.4 * size_var) + wrinkle + fine

# ------------------------------------------------------------------ colour
col = NAVY[None, None, :] * (0.86 + 0.16 * pebble[..., None])            # creases sit a little darker
col = col * (1 - foil[..., None]) + GOLD[None, None, :] * foil[..., None]
save(Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)), 'cover_color.jpg', quality=90)

# ------------------------------------------------------------------ roughness / metalness / foil mask
rough = 0.88 - 0.24 * pebble                             # pebble tops are worn smoother, creases stay matte
rough = rough * (1 - foil) + 0.2 * foil                 # polished, mirror-like foil
orm = np.stack([foil, rough, foil], -1)
save(Image.fromarray((np.clip(orm, 0, 1) * 255).astype(np.uint8)), 'cover_orm.jpg', quality=92)

# ------------------------------------------------------------------ normals
save_normal(normal_from(grain_h, 1.7), 'cover_back_normal.jpg')
foil_h = gaussian_filter(foil, 1.6)
front_h = grain_h * (1 - foil_h * 0.85) - foil_h * 2.4   # foil is pressed in and smooth
save_normal(normal_from(front_h, 1.7), 'cover_normal.jpg')
# the foil as its own mask: the gold is a separate, mirror-polished layer in the site
save(Image.fromarray((foil * 255).astype(np.uint8)), 'cover_foil.png', optimize=True)
print('cover textures written')
