# Licenses and provenance

| Asset / code | Source | License |
|---|---|---|
| Asphalt 06 texture (diffuse, OpenGL normal and roughness maps; resized to 1024 px in `public/assets/`) | Poly Haven, by Jan Martens. Downloaded 25 Nov 2026 from dl.polyhaven.org; resized by `scripts/prepare-assets.mjs` | CC0 1.0 |
| Single-stroke fonts EMS Allure (the name, "Say hello") and EMS Readability (titles), extracted to `lib/strokes.json` by `scripts/build-strokes.mjs` | EMS SVG fonts by Sheldon B. Michaels (Evil Mad Scientist), shipped in the `hersheytext` 2.0.0 npm package; Allure is derived from Allura by Rob Leuschke (TypeSETit) | SIL OFL 1.1 (fonts); `hersheytext` package MIT |
| Instrument Sans (variable) | `@fontsource-variable/instrument-sans` 5.3.0 | SIL OFL 1.1 |
| three.js 0.187.0, including `GPUComputationRenderer` and `Reflector` from its examples | npm | MIT |
| postprocessing 6.39.6 | npm | Zlib |
| React 19.3.1, Next.js 16.4.6, @react-three/fiber 9.8.2 | npm | MIT |
| Simplex noise GLSL in `lib/engine/shaders.ts` | Ashima Arts / Stefan Gustavson "webgl-noise" (adapted) | MIT |
| All scenes, shaders, particle formations, motifs | Original work for this project | Original |
| `public/media/exposure-still*.webp`, `og-exposure.jpg` | Rendered from this project's own scene | Original |
| Project captures (`public/media/captures/`) and gallery images (`public/media/gallery/`) | Screenshots of Heet's own projects, from the project sites, LinkedIn and Devpost (Trace AI's is from its team's Devpost gallery) | Heet's own work, with teammates on the hackathon projects |
| `resume.pdf`, the favicon and app icons, `content/*.ts` | Heet's résumé, content and icons made for this site | Heet's own |

Build/test only: TypeScript, ESLint, vitest, sharp.

No third-party models, scenes or code from reference sites were used.

## Résumé tooling
- `pdfjs-dist` (Apache-2.0), dev dependency only: extracts the résumé's text and link positions at build time. It is not shipped to the browser.
- Poppler's `pdftoppm` (GPL), used on the dev machine to render the PDF; not shipped.
