# OFFCUT, a Compass Digital concept page

OFFCUT is a fictional everyday T-shirt label from Colombo, made by Compass Digital as a showcase landing page. Nothing on the page is sold. The hang tag form only builds a WhatsApp or email message to Compass Digital.

Live: https://compass-apparel.vercel.app/

## What it is

A street zine you page through. A plain T-shirt answers five questions, one spread at a time, while a 3D copy of the zine turns its leaves with the scroll and a tee waves on a washing line behind it. After the interview come the rack (six sample tees), the back pages (a contact sheet of street photos) and a two-sided hang tag you fill and flip.

## Files

- `index.html`, `style.css`, `script.js`: the page. No build step for these.
- `src/zine3d.js`: the three.js scene. It is bundled to `assets/js/zine3d.bundle.js`.
- `assets/vendor/`: GSAP and ScrollTrigger. `assets/fonts/`: self-hosted woff2.
- `tests/site.test.mjs`: checks run by `npm test` and by CI on Node 20 and 22.

## Rebuild the 3D bundle

```sh
npm i --no-save three@0.187.0 esbuild@0.28.2
npx esbuild src/zine3d.js --bundle --format=esm --minify --target=es2020 --legal-comments=eof --outfile=assets/js/zine3d.bundle.js
```

## Run and test

```sh
npx serve .
npm test
```

Without WebGL, or with reduced motion on, the page shows flat paper spreads that turn open as you scroll, instead of the 3D zine.
