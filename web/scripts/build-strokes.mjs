// Extracts single-stroke glyph polylines from the EMS SVG fonts (SIL OFL, via the
// hersheytext package) into lib/strokes.json. Usage: node scripts/build-strokes.mjs
import fs from "node:fs";
const dir = "node_modules/hersheytext/svg_fonts";
const FONTS = { script: "EMSAllure", sans: "EMSReadability" };
const decode = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&apos;/g, "'");
function parsePath(d) {
  const toks = d.match(/[MLC]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  const paths = [];
  let cur = null, cmd = "M", i = 0, x = 0, y = 0;
  const num = () => parseFloat(toks[i++]);
  while (i < toks.length) {
    if (/^[MLC]$/i.test(toks[i])) cmd = toks[i++].toUpperCase();
    if (cmd === "M") { x = num(); y = num(); cur = [x, y]; paths.push(cur); cmd = "L"; }
    else if (cmd === "L") { x = num(); y = num(); cur.push(x, y); }
    else if (cmd === "C") {
      const [x1, y1, x2, y2, x3, y3] = [num(), num(), num(), num(), num(), num()];
      for (let t = 1; t <= 6; t++) {
        const u = t / 6, a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, c = 3 * (1 - u) * u * u, e = u ** 3;
        cur.push(a * x + b * x1 + c * x2 + e * x3, a * y + b * y1 + c * y2 + e * y3);
      }
      x = x3; y = y3;
    }
  }
  return paths.map((p) => p.map((v) => Math.round(v * 10) / 10));
}
const out = {};
for (const [key, file] of Object.entries(FONTS)) {
  const svg = fs.readFileSync(`${dir}/${file}.svg`, "utf8");
  const def = +(/<font [^>]*horiz-adv-x="([\d.]+)"/.exec(svg)?.[1] ?? 500);
  const glyphs = {};
  for (const m of svg.matchAll(/<glyph ([^>]*?)\/>/g)) {
    const attrs = m[1];
    const u = /unicode="([^"]*)"/.exec(attrs);
    if (!u) continue;
    const ch = decode(u[1]);
    if (ch.length !== 1 || ch.charCodeAt(0) > 0x2019) continue;
    const adv = +(/horiz-adv-x="([\d.]+)"/.exec(attrs)?.[1] ?? def);
    const d = /\sd="([^"]*)"/.exec(attrs)?.[1];
    glyphs[ch] = { a: adv, p: d ? parsePath(d) : [] };
  }
  out[key] = { em: 1000, cap: +(/cap-height="([\d.]+)"/.exec(svg)?.[1] ?? 500), glyphs };
}
fs.writeFileSync("lib/strokes.json", JSON.stringify(out));
console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Object.keys(v.glyphs).length])), fs.statSync("lib/strokes.json").size);
