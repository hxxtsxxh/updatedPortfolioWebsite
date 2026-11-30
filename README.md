<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/hero-dark.svg">
  <img alt="heettshahh.com: the live portfolio of Heet Shah, served as a static export on Netlify" src=".github/readme/hero-light.svg" width="100%">
</picture>

**[Live site](https://heettshahh.com)** · **[LinkedIn](https://linkedin.com/in/heettshahh)**

## Why it exists

One place for my experience, projects and resume that loads fast, works on any screen and has a little personality. It replaced my [2024 portfolio](https://github.com/hxxtsxxh/portfolioWebsite).

<p align="center">
  <img alt="The heettshahh.com hero: name, role at IBM, and a green point-cloud head that turns toward the cursor" src=".github/readme/screenshot.png" width="100%">
</p>

<details>
<summary>Scroll capture (10 s)</summary>
<br>
<p align="center">
  <img alt="Scrolling from the hero into the experience section of heettshahh.com" src=".github/readme/scroll.webp" width="100%">
</p>
</details>

## How it works

This repository is the **deployed artifact**, not the app source. `site/` holds a prebuilt Next.js static export (HTML, hashed `_next/` chunks, CSS) plus the files that sit beside it. The earlier Vite source was removed in [#2](https://github.com/hxxtsxxh/updatedPortfolioWebsite/pull/2).

- **No build on deploy.** [`netlify.toml`](netlify.toml) sets an empty build command and publishes `site/`, so a push to `main` is the deploy.
- **The hero head is procedural.** [`site/hero-head.js`](site/hero-head.js) builds a point cloud from a Fibonacci-sphere sample shaped by Gaussian "blobs" into a head, and turns it toward the pointer.
- **It costs nothing where it isn't shown.** three.js is imported dynamically only at widths of 1100px and up, rendering pauses through an `IntersectionObserver` when the hero is off screen, and the scene uses fewer points under `prefers-reduced-motion`.
- **Self-contained.** three.js is vendored in `site/vendor/`; the resume is served from `site/resume.pdf`.

## Run it locally

```bash
python3 -m http.server 3000 --directory site
# open http://localhost:3000
```

Keep asset paths relative to `site/`, since Netlify serves that folder as the root.

## Stack

Next.js (static export) · three.js · Netlify
