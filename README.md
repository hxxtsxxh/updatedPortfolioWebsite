<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/hero-dark.svg">
  <img alt="heettshahh.com: the live portfolio of Heet Shah, served as a static export on Netlify" src=".github/readme/hero-light.svg" width="100%">
</picture>

**[Live site](https://heettshahh.com)** · **[LinkedIn](https://linkedin.com/in/heettshahh)**

## Why it exists

One place for my experience, projects and resume that loads fast, works on any screen and has a little personality. It replaced my [2024 portfolio](https://github.com/hxxtsxxh/portfolioWebsite).

<p align="center">
  <img alt="The heettshahh.com hero: the name Heet Shah written in light over a lake at night, with the role at IBM and links below" src=".github/readme/screenshot.jpg" width="100%">
</p>

## How it works

This repository is the **deployed artifact**, not the app source. `site/` holds a prebuilt Next.js static export (HTML, hashed `_next/` chunks, CSS, a Web Worker, images and the résumé). The earlier Vite source was removed in [#2](https://github.com/hxxtsxxh/updatedPortfolioWebsite/pull/2).

- **No build on deploy.** [`netlify.toml`](netlify.toml) sets an empty build command and publishes `site/`, so a push to `main` is the deploy. [`site/_headers`](site/_headers) caches the hashed chunks and worker for a year.
- **One night photograph, drawn in light.** Every page is a long exposure: a GPU particle simulation (three.js through React Three Fiber) draws the name, the projects and the skills as light trails, and the scene moves from one drawing to the next as you scroll.
- **The heavy work is off the main thread.** Each drawing's particle targets are built in a Web Worker, and textures are uploaded a frame at a time, so scrolling and page changes don't stall.
- **Everything is still a plain page.** Without WebGL or JavaScript the site shows a still image and all the text; calm motion and reduced motion are respected, and the résumé has a text version.

## Run it locally

```bash
python3 -m http.server 3000 --directory site
# open http://localhost:3000
```

Keep asset paths relative to `site/`, since Netlify serves that folder as the root.

## Stack

Next.js (static export) · React · three.js / React Three Fiber · Netlify
