# gadou8.me

Abdelkader Ammar's portfolio, read like a passport. A static site rendered in real time with three.js,
in English and French.

```
index.html          the page skeleton
css/                base · loader · uv · sections · mobile
js/
  data.js           everything the site says, in both languages
  i18n.js           the current language
  content.js        writes the chapters from data.js
  main.js           entry point and render loop
  three/            the passport: stage, page printing, geometry
assets/             photo, icons, CV, cover textures, passport model
```

No build step: GitHub Pages serves the repository as it is.
