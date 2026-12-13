# CLAUDE.md

gadou8.me, Abdelkader Ammar's portfolio, read like a passport. Static site on GitHub Pages, no build step.
The folder layout is in README.md.

## Commands

- Preview: `python tools/serve.py`, then http://localhost:5191 (no-cache, so reloads always show the latest files).
- Cover textures: `python tools/cover/build_cover.py` (writes `assets/textures/` and the half-size `sm/` set).
- Deploy: push to `main`. Pages serves the repo root; `CNAME` = gadou8.me.

## How it fits together

- `js/data.js` is the only content source. `content.js` writes the HTML; `three/print.js` and `three/pages.js` print the pages.
- Spreads: 0 cover · 1 holder · 2 education · 3–4 the two flights · 5 projects · 6 last page.
  Their poses live in `js/choreo.js` (`SIDES`, `ROTZ`, `TILT`, `LIFT_Y`, `FRAC`; `PHONE` for the phone framing).
- Page turns are the `.turn[data-turn]` spacers. Turn 3 (between the flights) is driven by the horizontal track in `scroll.js`.
- Leaves bend on the CPU (`bend()`); objects on a page ride its curve (`ride()`), which is how the boarding passes turn with their page.
- Scrolling is paged (`setupSnap` in `scroll.js`): any wheel flick, swipe or arrow key glides to the next text block; the rest of that gesture is ignored.
- Performance: render-on-demand in `main.js` with adaptive pixel ratio; `uv.js` caches the wave field and redraws only around the lamp. Avoid CSS blur/backdrop filters and per-glyph `will-change`.
- UV: `uv.js` draws the background print; the page shader in `three/passport.js` (`pageMat`) makes the hidden ink glow under the lamp.
- Phones (< 820 px): passport in the top half, text on a dark `.card` below (`css/mobile.css`), half-size textures.
- Loader (`js/loader.js`): the e-passport chip is read: a gold antenna coil fills with the load progress, folds into the chip symbol, and the symbol flies onto the cover chip (`window.chipTarget()` in `main.js` projects its screen position) while the passport fades in. There is no tumble-in; the passport waits in its landing pose.
- Phones: no UV switch or lamp. Stamps are separate meshes riding the pages (`stampOn` in `three/passport.js`), never repainted into the page textures.
- Icon: `tools/icon/build_icon.py` writes `assets/img/favicon.svg` (a lime boarding pass, transparent background).

## Rules from the owner

- No nausea motion: no particle swarms, no full-screen distortion, no big camera spins.
- Show his photo only as a clean, normal photo. Never stylise or distort his face.
- Never write "open to internship" anywhere on the site.
- Education scrolls fully vertically, Experience fully horizontally.
- Keep assets small and CDN versions pinned (three 0.170.0, GSAP 3.12.5, Lenis 1.1.13).
- Commit and push only when he asks.
