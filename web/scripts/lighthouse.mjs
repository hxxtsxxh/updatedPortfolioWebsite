/**
 * Lighthouse on the production preview (127.0.0.1:4178): performance, accessibility,
 * best practices and SEO for the main pages, on a simulated mid-range phone and on desktop.
 * Uses CHROME_PATH, or else the Chromium that Playwright installed (npx playwright install chromium).
 * Writes docs/lighthouse/summary.md and exits non-zero if a score falls below its budget.
 * Run: npm run lighthouse
 */
import fs from "node:fs";
import path from "node:path";
import lighthouse from "lighthouse";
import * as chromeLauncher from "chrome-launcher";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const base = process.env.BASE_URL ?? "http://127.0.0.1:4178";
const chromePath = process.env.CHROME_PATH ?? (await import("playwright-core")).chromium.executablePath();
const PAGES = ["/", "/resume/", "/work/repo-ai/", "/about/"];
// Budgets: accessibility, best practices and SEO must stay high; performance is reported (WebGL
// pages under a throttled phone CPU score low by nature, and that's worth seeing, not hiding).
const BUDGET = { accessibility: 0.95, "best-practices": 0.9, seo: 0.95 };

const chrome = await chromeLauncher.launch({ chromePath, chromeFlags: ["--headless=new", "--use-angle=metal", "--enable-unsafe-swiftshader"] });
const rows = [];
let failed = false;
for (const formFactor of ["mobile", "desktop"]) {
  for (const p of PAGES) {
    const r = await lighthouse(`${base}${p}`, {
      port: chrome.port,
      output: "json",
      logLevel: "error",
      onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
      formFactor,
      screenEmulation: formFactor === "desktop" ? { mobile: false, width: 1440, height: 900, deviceScaleFactor: 1, disabled: false } : undefined,
      throttlingMethod: "simulate",
    });
    const c = r.lhr.categories;
    const a = r.lhr.audits;
    const score = (k) => Math.round((c[k]?.score ?? 0) * 100);
    rows.push(`| ${formFactor} | ${p} | ${score("performance")} | ${score("accessibility")} | ${score("best-practices")} | ${score("seo")} | ${a["largest-contentful-paint"]?.displayValue ?? ""} | ${a["cumulative-layout-shift"]?.displayValue ?? ""} | ${a["total-blocking-time"]?.displayValue ?? ""} |`);
    for (const [k, min] of Object.entries(BUDGET)) if ((c[k]?.score ?? 0) < min) failed = true;
  }
}
await chrome.kill();
const md = `# Lighthouse, ${new Date().toISOString().slice(0, 10)}\n\nProduction build on ${base}. "mobile" is Lighthouse's simulated mid-range phone with a throttled CPU and network; "desktop" is unthrottled 1440×900.\n\n| device | page | perf | a11y | best practices | SEO | LCP | CLS | TBT |\n|---|---|---|---|---|---|---|---|---|\n${rows.join("\n")}\n\nBudgets: accessibility ≥ ${BUDGET.accessibility * 100}, best practices ≥ ${BUDGET["best-practices"] * 100}, SEO ≥ ${BUDGET.seo * 100}. ${failed ? "**A budget was missed.**" : "All budgets met."}\n`;
fs.mkdirSync(path.join(root, "docs/lighthouse"), { recursive: true });
fs.writeFileSync(path.join(root, "docs/lighthouse/summary.md"), md);
console.log(md);
process.exit(failed ? 1 : 0);
