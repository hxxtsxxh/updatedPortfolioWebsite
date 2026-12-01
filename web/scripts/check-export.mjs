// Static checks on the exported HTML (what a no-JS visitor or crawler receives).
// Usage: node scripts/check-export.mjs [outDir]
import fs from "node:fs";
import path from "node:path";

const out = path.resolve(process.argv[2] ?? "out");
const failures = [];
const ok = (cond, msg) => (cond ? console.log("  pass", msg) : (failures.push(msg), console.log("  FAIL", msg)));
const read = (p) => fs.readFileSync(path.join(out, p), "utf8");
const exists = (urlPath) => {
  const clean = urlPath.split("#")[0].split("?")[0];
  if (!clean || clean === "/") return fs.existsSync(path.join(out, "index.html"));
  const p = path.join(out, clean);
  return fs.existsSync(p) && fs.statSync(p).isFile() ? true : fs.existsSync(path.join(p, "index.html"));
};
const text = (html) => html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const workDirs = fs.readdirSync(path.join(out, "work")).filter((d) => fs.statSync(path.join(out, "work", d)).isDirectory());
const pages = ["index.html", "work/index.html", "resume/index.html", "accessibility/index.html", ...workDirs.map((s) => `work/${s}/index.html`), "404.html"];

console.log("Home page (no-JS content)");
const home = read("index.html");
const homeText = text(home);
ok(/<h1[^>]*>[\s\S]*Heet[\s\S]*Shah[\s\S]*<\/h1>/.test(home), "h1 contains the name");
ok(homeText.includes("agentic AI"), "positioning text present");
for (const t of ["Work", "Projects", "Experience", "IBM", "repo-ai", "Lumos AI", "SyncSpec", "Syllabi.dev", "MedX", "EcoShip", "CodeWall", "Say hello"]) ok(homeText.includes(t), `text: ${t}`);
ok(home.includes('href="/resume/"'), "résumé page link");
ok(home.includes('href="/resume.pdf"'), "résumé PDF link");
ok(home.includes('href="mailto:heet1356@gmail.com"'), "email link");
ok(home.includes("https://github.com/hxxtsxxh"), "GitHub link");
ok(home.includes("https://linkedin.com/in/heettshahh"), "LinkedIn link");
for (const s of workDirs) ok(home.includes(`href="/work/${s}/"`), `links to case study ${s}`);
ok(!/lorem|ipsum|TODO|placeholder/i.test(homeText), "no placeholder text");

console.log("Résumé page (no-JS content)");
const resume = read("resume/index.html");
const resumeText = text(resume);
ok(/<a[^>]+href="\/resume.pdf"[^>]+target="_blank"/.test(resume), "opens the original PDF in a new tab");
ok(/<a[^>]+href="\/resume.pdf"[^>]+download=/.test(resume), "PDF download link");
for (const t of ["Georgia Institute of Technology", "Production Agentic AI for ITSM", "United Parcel Service", "Tide", "Text version"]) ok(resumeText.includes(t), `text: ${t}`);
ok(!/\(?\d{3}\)?[ .-]\d{3}-\d{4}/.test(resumeText), "phone number not repeated in the page text");
ok(resume.includes('href="https://lumos-safety.netlify.app/"'), "résumé links are real links");
ok(resume.includes("mailto:heet1356@gmail.com") && !/gatech\.edu/.test(resume), "résumé uses the current email");

console.log("Share previews");
for (const p of ["index.html", "work/index.html", "about/index.html", "resume/index.html", ...workDirs.map((s) => `work/${s}/index.html`)]) {
  const html = read(p);
  const img = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
  ok(!!img && exists(new URL(img).pathname), `${p}: og:image exists (${img && new URL(img).pathname})`);
  ok(/<meta property="og:title"/.test(html) && /<link rel="canonical"/.test(html), `${p}: og:title and canonical`);
}

console.log("New pages and files");
ok(exists("/heet-shah.vcf") && read("heet-shah.vcf").includes("heet1356@gmail.com"), "contact card");
ok(exists("/resume.txt") && !/\(?\d{3}\)?[ .-]\d{3}-\d{4}/.test(read("resume.txt")), "plain-text résumé (no phone number)");
for (const f of ["/favicon.ico", "/icon.svg", "/apple-touch-icon.png", "/icon-192.png", "/icon-512.png", "/site.webmanifest"]) ok(exists(f), `icon: ${f}`);
ok(read("index.html").includes('href="/icon.svg"') && read("index.html").includes("apple-touch-icon"), "icons linked from the page");
ok(!exists("/notes/index.html") && !exists("/notes/feed.xml"), "no field notes pages");
ok(home.includes('application/ld+json') && home.includes('"alumniOf"'), "structured data");
ok(home.includes("affil__logo--ibm") && home.includes("affil__logo--gt") && /Alma mater/.test(homeText), "IBM and Georgia Tech logos, alma mater");
ok(!/Start with/.test(homeText), "no 'Start with…' line");
ok(!/Outside work I build tools that check their own answers/.test(homeText), "contact intro removed");
ok(/I build agentic AI for IBM Z\./.test(homeText) && !/evaluation that keeps it honest/.test(homeText), "short headline");
// The project gallery.
const work = read("work/index.html");
ok((work.match(/class="chroma-card gallery__card/g) ?? []).length === 9, "gallery shows all nine projects");
for (const s of workDirs) ok(work.includes(`href="/work/${s}/"`), `gallery links to case study ${s}`);
ok(/<h1[^>]*>(?:(?!<\/h1>)[\s\S])*All projects/.test(work), "gallery heading");
ok(/<h2[^>]*id="h-work"[^>]*>(?:(?!<\/h2>)[\s\S])*Projects/.test(read("index.html")), "home gallery heading");
ok(read("index.html").includes('href="#work"'), "hero leads to the gallery");
ok(/<a[^>]+href="\/#work"[^>]*>Work<\/a>/.test(read("index.html")), "header Work goes to the gallery");
ok(!/exposure-rain|rainyToday/.test(fs.readdirSync(out, { recursive: true }).filter((f) => String(f).endsWith(".js")).map((f) => read(String(f))).join("")), "old date-based rain is gone");
// Strings that must never ship (kept out of the repository in .private-strings, one per line).
const privateStrings = fs.existsSync(".private-strings") ? fs.readFileSync(".private-strings", "utf8").split("\n").map((l) => l.trim()).filter(Boolean) : [];
if (privateStrings.length) {
  const shipped = fs.readdirSync(out, { recursive: true }).filter((f) => /\.(html|js|json|txt|xml)$/.test(String(f))).map((f) => read(String(f))).join("");
  privateStrings.forEach((s, i) => ok(!shipped.includes(s), `private string ${i + 1} not on the site`));
} else console.log("  skip private strings (no .private-strings file)");
ok((home.match(/class="chroma-card gallery__card/g) ?? []).length === 9 && /id="work"[^>]*data-plate="1"/.test(home), "home leads from the name into the gallery (all nine projects)");
ok(!/\sid="(repo-ai|lumos-ai|syncspec|syllabi|medx|more-work)"/.test(home), "no one-by-one project scenes on home");
for (const s of ["repo-ai", "lumos-ai", "syllabi", "medx", "syncspec"]) ok(read(`work/${s}/index.html`).includes('id="try"'), `${s} case study has a walkthrough`);

console.log("Every page");
for (const p of pages) {
  const html = read(p);
  ok((html.match(/<h1[\s>]/g) ?? []).length === 1, `${p}: exactly one h1`);
  ok(/<main[\s>]/.test(html), `${p}: has main landmark`);
  ok(/<html lang="en"/.test(html), `${p}: lang attribute`);
  for (const [, src] of html.matchAll(/<img[^>]+src="([^"]+)"/g)) ok(exists(src), `${p}: image exists ${src}`);
  for (const [, tag] of html.matchAll(/<img([^>]*)>/g)) ok(/\salt="/.test(tag), `${p}: img has alt`);
  for (const [, href] of html.matchAll(/href="(\/[^"]*)"/g)) {
    if (href.startsWith("/_next/") || href.startsWith("/fonts/")) continue;
    if (href.startsWith("/#")) { ok(home.includes(`id="${href.slice(2)}"`), `${p}: home anchor exists ${href}`); continue; }
    ok(exists(href), `${p}: internal link resolves ${href}`);
  }
}

const bytes = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, d) => n + (d.isDirectory() ? bytes(path.join(dir, d.name)) : fs.statSync(path.join(dir, d.name)).size), 0);
console.log(`\nExport size: ${(bytes(out) / 1024 / 1024).toFixed(2)} MB total`);
console.log(failures.length ? `\n${failures.length} check(s) failed` : "\nAll checks passed");
process.exit(failures.length ? 1 : 0);
