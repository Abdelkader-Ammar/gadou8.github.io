# gadou8.me

Portfolio of Abdelkader Ammar, cybersecurity engineering student at INSAT Tunis, read like a passport.
Scroll and the pages turn: the data page, entry stamps for education, a boarding pass for each internship,
departure stamps for projects. Press **U** (or the UV switch) and a UV lamp reveals the hidden security print.

Live at **https://gadou8.me**.

## Stack

Static site, no build step. [three.js](https://threejs.org) for the passport, [GSAP](https://gsap.com) ScrollTrigger
and [Lenis](https://lenis.darkroom.engineering) for the scroll, all loaded from CDNs with pinned versions.

## Structure

```
index.html              markup only
css/
  base.css              tokens, reset, shared type
  loader.css            loading screen (three entry stamps slam onto a page)
  uv.css                UV switch and lamp cursor
  sections.css          the chapters (desktop)
  mobile.css            phone layout
js/
  data.js               ← all the content lives here
  content.js            writes the chapter text from data.js
  loader.js             loading screen
  main.js               entry point and render loop
  choreo.js             where the passport sits at each chapter, desktop and phone
  scroll.js             smooth scroll, page turns, stamps, horizontal track, chapter lock
  reveal.js             text animations
  uv.js                 UV background print and lamp
  three/
    stage.js            renderer, camera, lights, environments
    dims.js             passport measurements
    print.js            everything printed on the pages (canvas)
    pages.js            which page shows what
    passport.js         covers, page blocks, bending leaves, boarding passes
assets/
  models/passport.glb   cover, back and spine, modelled in Blender
  textures/             cover leather and gold foil (sm/ = half size for phones)
  img/                  photo, favicon (a boarding pass)
tools/
  cover/build_cover.py  generates assets/textures (needs numpy, scipy, Pillow)
  icon/build_icon.py    generates the favicon
  blender/passport.blend  source of passport.glb
```

## Edit the content

Everything the site says is in [`js/data.js`](js/data.js): identity, education (with the stamp each one gets),
experience (one boarding pass each), projects and links. Pages, stamps and passes are printed from it.

## Run locally

```sh
python tools/serve.py
```

Open http://localhost:5191. It has to be served over HTTP: opening `index.html` as a file won't load the model. The script turns caching off so every reload shows your latest edits.

## Deploy

GitHub Pages, from the root of `main`. `CNAME` holds the domain and `.nojekyll` serves the files as they are.
