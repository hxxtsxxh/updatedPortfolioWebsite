// Resizes the CC0 Poly Haven Asphalt 06 maps (the 2K JPGs from polyhaven.com) into the small
// files the site ships. Usage: node scripts/prepare-assets.mjs <folder with the downloaded maps>
import sharp from "sharp";
import path from "node:path";
const src = path.resolve(process.argv[2] ?? "asphalt_06");
const out = path.resolve("public/assets");
for (const m of ["diff", "nor_gl", "rough"]) {
  await sharp(path.join(src, `asphalt_06_${m}_2k.jpg`)).resize(1024, 1024).jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(out, `asphalt_${m}.jpg`));
}
console.log("ok");
