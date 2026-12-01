/**
 * Share previews: each page's own scene (scripts/og-base/*.jpg, 1200×630 captures) with the
 * name and page title set over a soft shade at the bottom left. Run: node scripts/og.mjs
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const PAGES = {
  "og-exposure.jpg": ["Heet Shah", "I build agentic AI for IBM Z."],
  "og-about.jpg": ["Heet Shah", "About"],
  "og-resume.jpg": ["Heet Shah", "Résumé"],
  "og-repo-ai.jpg": ["Heet Shah · case study", "repo-ai"],
  "og-lumos-ai.jpg": ["Heet Shah · case study", "Lumos AI"],
  "og-syncspec.jpg": ["Heet Shah · case study", "SyncSpec"],
  "og-syllabi.jpg": ["Heet Shah · case study", "Syllabi.dev"],
  "og-medx.jpg": ["Heet Shah · case study", "MedX"],
};
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
for (const [file, [kicker, title]] of Object.entries(PAGES)) {
  const base = path.join(root, "scripts/og-base", file);
  if (!fs.existsSync(base)) continue;
  const size = title.length > 22 ? 58 : 76;
  const svg = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0.45" stop-color="#03050b" stop-opacity="0"/><stop offset="1" stop-color="#03050b" stop-opacity="0.88"/></linearGradient></defs>
  <rect width="1200" height="630" fill="url(#g)"/>
  <rect x="64" y="${630 - 64 - size - 46}" width="44" height="3" fill="#ffb04a"/>
  <text x="64" y="${630 - 64 - size - 16}" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="24" fill="#c9d1e2">${esc(kicker)}</text>
  <text x="62" y="${630 - 64}" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="700" font-size="${size}" letter-spacing="-1.5" fill="#ffffff">${esc(title)}</text>
</svg>`;
  await sharp(base).composite([{ input: Buffer.from(svg) }]).jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(root, "public/media", file));
}
console.log("og images written");
