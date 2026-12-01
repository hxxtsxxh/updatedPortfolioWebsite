// Usage: node scripts/sheet.mjs <out.png> <cols> <img...>  (fits each image, no cropping)
import sharp from "sharp";
const [out, colsArg, ...files] = process.argv.slice(2);
const cols = Number(colsArg), W = 720, H = 450;
const tiles = await Promise.all(files.map((f) => sharp(f).resize(W, H, { fit: "contain", background: "#ffffff" }).toBuffer()));
const rows = Math.ceil(files.length / cols);
await sharp({ create: { width: W * cols, height: H * rows, channels: 3, background: "#ffffff" } })
  .composite(tiles.map((input, i) => ({ input, left: (i % cols) * W, top: Math.floor(i / cols) * H })))
  .png().toFile(out);
console.log("ok", out);
