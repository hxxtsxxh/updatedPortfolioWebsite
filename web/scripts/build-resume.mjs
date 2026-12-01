/**
 * Prepares the résumé for the /resume print:
 *  - public/assets/resume-print-{2550,1700}.webp: the page rendered without link borders
 *  - lib/resume.json: link hotspots (for clicking the print) and the page's text as rows (for the text version)
 * Needs poppler's pdftoppm (dev machine only). Run: node scripts/build-resume.mjs
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const pdf = path.join(root, "public/resume.pdf");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "resume-"));

execFileSync("pdftoppm", ["-r", "300", "-hide-annotations", "-png", "-singlefile", pdf, path.join(tmp, "page")]);
const png = path.join(tmp, "page.png");
for (const w of [2550, 1700]) {
  await sharp(png).resize({ width: w }).flatten({ background: "#ffffff" }).webp({ quality: 92, smartSubsample: true }).toFile(path.join(root, `public/assets/resume-print-${w}.webp`));
  await sharp(png).resize({ width: w }).flatten({ background: "#ffffff" }).avif({ quality: 62, chromaSubsampling: "4:4:4" }).toFile(path.join(root, `public/assets/resume-print-${w}.avif`));
}

const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(pdf)), useSystemFonts: false, isEvalSupported: false }).promise;
const page = await doc.getPage(1);
const [, , W, H] = page.view;
await page.getOperatorList();
const fontStyle = {};
const tc = await page.getTextContent();
for (const it of tc.items) {
  if (!it.fontName || fontStyle[it.fontName]) continue;
  const f = page.commonObjs.has(it.fontName) ? page.commonObjs.get(it.fontName) : null;
  const name = String(f?.name ?? "");
  fontStyle[it.fontName] = { bold: /bx|bold/i.test(name), italic: /ti|it\b|italic/i.test(name) && !/bx/i.test(name), caps: /csc/i.test(name), name };
}

const ann = await page.getAnnotations();
const linkAnns = ann.filter((a) => a.subtype === "Link" && a.url);
// The link a run of text is printed under, if it lies wholly inside one (a link can be printed as
// a word, such as "GitHub", that also appears elsewhere unlinked).
const linkOf = (x, y, w) => linkAnns.find((a) => x >= a.rect[0] - 1.5 && x + w <= a.rect[2] + 1.5 && y >= a.rect[1] - 1 && y <= a.rect[3] + 1)?.url;

// Rows: items sharing a baseline, split into columns where a wide gap (a long run of space) separates them.
const items = tc.items.filter((i) => i.str !== "" && i.str.trim() !== "");
const rows = [];
for (const it of items) {
  const y = it.transform[5], x = it.transform[4], size = Math.abs(it.transform[3]);
  let row = rows.find((r) => Math.abs(r.y - y) < 1.2);
  if (!row) rows.push((row = { y, items: [] }));
  row.items.push({ x, w: it.width, t: it.str, size, u: linkOf(x, y, it.width), ...fontStyle[it.fontName] });
}
rows.sort((a, b) => b.y - a.y);
const out = [];
for (const r of rows) {
  r.items.sort((a, b) => a.x - b.x);
  const cols = [];
  let end = -1e9;
  for (const it of r.items) {
    const gap = it.x - end;
    if (!cols.length || gap > 40) cols.push({ x: it.x, segs: [] });
    const col = cols[cols.length - 1];
    const prev = col.segs[col.segs.length - 1];
    const space = prev && gap > 1.2 && !/\s$/.test(prev.t) ? " " : "";
    if (prev && prev.b === !!it.bold && prev.i === !!it.italic && prev.u === it.u) prev.t += space + it.t;
    else if (it.u) {
      if (prev && space) prev.t += space;
      col.segs.push({ t: it.t, b: !!it.bold, i: !!it.italic, u: it.u });
    } else col.segs.push({ t: (prev ? space : "") + it.t, b: !!it.bold, i: !!it.italic });
    end = it.x + it.w;
  }
  const size = Math.max(...r.items.map((i) => i.size));
  if (cols.length === 1 && cols[0].segs.map((s) => s.t).join("").trim() === "•") continue;
  // The phone number stays in the PDF only: it is never written into the site's text data.
  const kept = cols.filter((c) => !/^\s*mobile:/i.test(c.segs.map((s) => s.t).join("")));
  out.push({ y: +(H - r.y).toFixed(1), x: +cols[0].x.toFixed(1), size: +size.toFixed(1), caps: r.items.some((i) => i.caps), cols: kept.map((c) => c.segs) });
}

const links = linkAnns
  .map((a) => ({ url: a.url, x0: +(a.rect[0] / W).toFixed(4), y0: +(1 - a.rect[3] / H).toFixed(4), x1: +(a.rect[2] / W).toFixed(4), y1: +(1 - a.rect[1] / H).toFixed(4) }));

// Project titles printed on the page link to their case studies on the site.
const CASES = [
  ["Lumos", "/work/lumos-ai/"],
  ["repo-ai", "/work/repo-ai/"],
  ["Syllabi", "/work/syllabi/"],
  ["SyncSpec", "/work/syncspec/"],
  ["MedX", "/work/medx/"],
];
const internal = [];
for (const [title, href] of CASES) {
  const it = items.find((i) => i.str.trim().startsWith(title) && /bx|bold/i.test(fontStyle[i.fontName]?.name ?? ""));
  if (!it) continue;
  const size = Math.abs(it.transform[3]);
  const x = it.transform[4], y = it.transform[5];
  internal.push({ url: href, x0: +(x / W).toFixed(4), y0: +(1 - (y + size * 0.78) / H).toFixed(4), x1: +((x + it.width) / W).toFixed(4), y1: +(1 - (y - size * 0.22) / H).toFixed(4) });
}

fs.writeFileSync(path.join(root, "lib/resume.json"), JSON.stringify({ page: { w: W, h: H }, links, internal, rows: out }, null, 1) + "\n");
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`rows ${out.length}, links ${links.length}`, Object.values(fontStyle).map((f) => f.name).join(", "));
