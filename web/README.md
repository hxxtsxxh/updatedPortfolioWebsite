# Long Exposure: the source of heettshahh.com

The portfolio as one night photograph drawn in light. A Next.js static export with a GPU particle
scene (three.js through React Three Fiber) behind every page. The built site lives in `../site/`,
which is what Netlify publishes.

## Develop

```bash
npm ci
npm run dev          # http://127.0.0.1:4177
```

## Check and build

```bash
npm run typecheck && npm run lint && npm test
npm run build        # writes out/
node scripts/check-export.mjs out
npm run preview      # serves out/ at http://127.0.0.1:4178
```

`npm run e2e` runs the Playwright checks against the preview (install browsers once with
`npx playwright install`), and `npm run lighthouse` scores the main pages.

## Publish

The live site is the static export in `../site/`. To publish a change, build here, then replace
`site/` with `out/` (keeping `site/_headers`, which is also in `public/`) and push `main`:

```bash
npm run build && node scripts/check-export.mjs out
rsync -a --delete out/ ../site/
```

## Where things are

- `app/`: pages (home, /work/ and each case study, /about/, /resume/, /accessibility/).
- `content/`: every word on the site, the projects and the gallery.
- `lib/engine/`: the scene. Formations (`formations.ts`) are built in a Web Worker
  (`formation.worker.ts`, compiled by `scripts/build-worker.mjs`); `shaders.ts` holds the
  particle simulation; `plans.ts` says which drawing each page shows.
- `components/`: the stage, the gallery, the walkthroughs and the React Bits components.
- `scripts/build-resume.mjs`: rebuilds the résumé images and text data from `public/resume.pdf`
  (needs Poppler's `pdftoppm`).
- `docs/`: design notes, licenses and the React Bits list.

An optional, untracked `.private-strings` file (one string per line) lists text that must never
appear on the site; the export check and tests fail if any of it ships.
