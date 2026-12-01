// Minimal static server for the exported site. Binds to 127.0.0.1 only.
// Usage: node scripts/serve-static.mjs <dir> <port>
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? "out");
const port = Number(process.argv[3] ?? 4173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".pdf": "application/pdf",
  ".vcf": "text/vcard; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".jpg": "image/jpeg",
  ".cast": "application/json",
};

function resolve(urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0]).replace(/\0/g, "");
  const p = path.normalize(path.join(root, clean));
  if (!p.startsWith(root)) return null;
  if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  const index = path.join(p, "index.html");
  if (fs.existsSync(index)) return index;
  if (fs.existsSync(p + ".html")) return p + ".html";
  return null;
}

const server = http.createServer((req, res) => {
  const file = resolve(req.url ?? "/");
  const status = file ? 200 : 404;
  const target = file ?? path.join(root, "404.html");
  res.writeHead(status, {
    "Content-Type": types[path.extname(target)] ?? "application/octet-stream",
    "Cache-Control": "no-cache",
  });
  fs.createReadStream(target).pipe(res);
});

server.on("error", (e) => {
  console.error(`Could not start on 127.0.0.1:${port}: ${e.code}. Pass a different port.`);
  process.exit(1);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Serving ${root} at http://127.0.0.1:${port}/`);
});
