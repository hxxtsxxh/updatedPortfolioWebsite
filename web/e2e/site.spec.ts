import { expect, test, type Page } from "@playwright/test";

const PAGES = ["/", "/about/", "/resume/", "/work/repo-ai/", "/work/lumos-ai/", "/work/syncspec/", "/work/syllabi/", "/work/medx/", "/notes/", "/accessibility/"];

/** Collects page errors and console errors (ignoring the 404 page's expected 404). */
function watch(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/404/.test(m.text())) errors.push(`console: ${m.text()}`);
  });
  return errors;
}

test.describe("every page", () => {
  for (const path of PAGES) {
    test(`${path} loads, has one h1, no errors, no sideways scroll`, async ({ page }) => {
      const errors = watch(page);
      await page.goto(path);
      await expect(page.locator("h1")).toHaveCount(1);
      await page.waitForTimeout(2500);
      const gl = await page.evaluate(() => document.documentElement.dataset.gl);
      expect(["ready", "loading", "failed"]).toContain(gl);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      expect(overflow).toBe(false);
      expect(errors).toEqual([]);
    });
  }
});

test("the 3D stage starts (or falls back cleanly)", async ({ page }, info) => {
  await page.goto("/");
  await page.waitForFunction(() => ["ready", "failed"].includes(document.documentElement.dataset.gl ?? ""), null, { timeout: 30_000 });
  const gl = await page.evaluate(() => document.documentElement.dataset.gl);
  info.annotations.push({ type: "webgl", description: String(gl) });
  if (gl === "failed") await expect(page.locator(".still")).toBeVisible();
  else await expect(page.locator(".stage canvas")).toHaveCount(1);
});

test("first-visit guide explains scrolling and holding", async ({ page }) => {
  await page.goto("/");
  const gl = await page.waitForFunction(() => document.documentElement.dataset.gl !== "loading", null, { timeout: 30_000 }).then(() => page.evaluate(() => document.documentElement.dataset.gl));
  test.skip(gl !== "ready", "no WebGL in this browser");
  await expect(page.locator(".coach")).toBeVisible({ timeout: 8000 });
  await expect(page.locator(".coach")).toContainText(/hold/i);
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(page.locator(".coach")).toHaveCount(0, { timeout: 3000 });
});

test("command menu finds a project by skill and opens it", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard shortcut");
  await page.goto("/");
  await page.keyboard.press("/");
  await page.keyboard.type("lumos");
  await expect(page.getByRole("option").first()).toContainText("Lumos AI");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/work\/lumos-ai\/$/);
});

test("help dialog lists the shortcuts", async ({ page, isMobile }) => {
  test.skip(isMobile, "keyboard shortcut");
  await page.goto("/");
  await page.keyboard.press("Shift+Slash");
  await expect(page.getByRole("dialog", { name: "How this works" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "How this works" })).toBeHidden();
});

test("résumé: PDF link opens in a new tab, text version has the current email", async ({ page }) => {
  await page.goto("/resume/");
  await expect(page.getByRole("link", { name: /Open the PDF/ })).toHaveAttribute("target", "_blank");
  await expect(page.locator("#text-version")).toContainText("heet1356@gmail.com");
  await expect(page.locator("#text-version")).not.toContainText("gatech.edu");
});

test("SyncSpec demo merges edits made while offline", async ({ page }) => {
  await page.goto("/work/syncspec/");
  const [a, b] = [page.locator(".syncdemo textarea").nth(0), page.locator(".syncdemo textarea").nth(1)];
  await page.getByRole("button", { name: "Take Ben offline" }).click();
  await a.evaluate((el: HTMLTextAreaElement) => (el.selectionStart = el.selectionEnd = el.value.indexOf('"Order"') + 6));
  await a.focus();
  await page.keyboard.type(" v2");
  await b.evaluate((el: HTMLTextAreaElement) => (el.selectionStart = el.selectionEnd = el.value.indexOf('"object"') + 7));
  await b.focus();
  await page.keyboard.type("!");
  await page.getByRole("button", { name: /Reconnect/ }).click();
  await expect.poll(async () => (await a.inputValue()) === (await b.inputValue())).toBe(true);
  expect(await a.inputValue()).toContain("Order v2");
  expect(await a.inputValue()).toContain("object!");
});

test("plain files: contact card, plain-text résumé, RSS", async ({ request }) => {
  const vcf = await request.get("/heet-shah.vcf");
  expect(await vcf.text()).toContain("EMAIL;TYPE=INTERNET:heet1356@gmail.com");
  const txt = await request.get("/resume.txt");
  expect(await txt.text()).toContain("EXPERIENCE");
  const rss = await request.get("/notes/feed.xml");
  expect(await rss.text()).toContain("<rss");
});

/** Visual regression of the text layer: the 3D is switched off so frames are deterministic. */
test.describe("visual (text layer, no WebGL)", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const o = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) {
        return /webgl/.test(t) ? null : (o as (...x: unknown[]) => unknown).call(this, t, ...a);
      } as typeof o;
    });
  });
  for (const path of ["/", "/resume/", "/work/repo-ai/", "/about/"]) {
    test(`snapshot ${path}`, async ({ page }, info) => {
      test.skip(info.project.name !== "chromium" && info.project.name !== "iphone", "one engine per layout is enough");
      await page.goto(path);
      await page.waitForTimeout(1200);
      await expect(page).toHaveScreenshot({ fullPage: false, animations: "disabled" });
    });
  }
});
