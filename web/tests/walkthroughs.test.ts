import { describe, expect, it } from "vitest";
import medx from "../content/walkthroughs/medx.json";
import lumos from "../content/walkthroughs/lumos.json";
import repo from "../content/walkthroughs/repo-ai.json";
import { HOME_PLAN_IDS } from "../lib/engine/plans";
import { buildFormation } from "../lib/engine/formations";

const upcOk = (c: string) => {
  const d = [...c].map(Number);
  const s = d.slice(0, 11).reduce((a, x, i) => a + x * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (s % 10)) % 10 === d[11];
};

describe("MedX walkthrough data", () => {
  it("every box carries a valid UPC-A built from its real package NDC", () => {
    for (const m of medx.meds) {
      expect(m.upc).toHaveLength(12);
      expect(upcOk(m.upc)).toBe(true);
      expect(m.upc.slice(1, 11)).toBe(m.packageNdc.replace(/-/g, ""));
    }
  });
  it("MedX's own NDC parsing finds each product (4-4-2 first, else 5-3-2)", () => {
    for (const m of medx.meds) {
      const d = m.upc.slice(1);
      const a = `${d.slice(0, 4)}-${d.slice(4, 8)}`, b = `${d.slice(0, 5)}-${d.slice(5, 8)}`;
      expect([a, b]).toContain(m.productNdc);
    }
  });
});

describe("Lumos walkthrough data", () => {
  it("is real recorded plans with scores, segments and steps", () => {
    for (const w of lumos.walks) {
      for (const r of w.plan.routes) {
        expect(r.score).toBeGreaterThanOrEqual(0);
        expect(r.score).toBeLessThanOrEqual(100);
        expect(r.geometry.length).toBeGreaterThan(10);
        for (const s of r.segments) expect(s.toIdx).toBeLessThan(r.geometry.length);
      }
    }
  });
  it("contains none of the private strings", () => {
    const list = fs.existsSync(".private-strings") ? fs.readFileSync(".private-strings", "utf8").split("\n").map((l) => l.trim()).filter(Boolean) : [];
    for (const s of list) expect(JSON.stringify(lumos)).not.toContain(s);
  });
});

describe("repo-ai walkthrough data", () => {
  it("has four real runs, and the bug is caught by exactly the selected tests", () => {
    expect(repo.changes).toHaveLength(4);
    const bug = repo.changes.find((c) => c.id === "subtotal_bug")!;
    expect(bug.pytest).toMatch(/2 failed, 1 passed/);
    expect(bug.verify).toMatch(/selected 2 of 3 test files/);
    for (const c of repo.changes) expect(JSON.stringify(c)).not.toMatch(/\/tmp|\/Users\//);
  });
});

describe("home scenes", () => {
  it("leads from the name straight into the gallery, whose scene follows the project in focus", () => {
    expect(HOME_PLAN_IDS).toEqual(["hero", "repo", "stars", "hello"]);
    expect(planFor("home").formations[1]).toBe("repo~plain");
    const medx = planFor("home", undefined, undefined, false, "medx");
    expect(medx.formations).toEqual(["hero", "medx~plain", "stars", "hello"]);
    expect(medx.poses[1]!.frame!.centre).toBeLessThan(0);
    expect(planFor("home", undefined, undefined, false, "bogus").formations[1]).toBe("repo~plain");
    for (const id of ["syllabi", "medx", "syllabi~plain", "medx~plain"] as const) expect(buildFormation(id, 48).t0.every(Number.isFinite)).toBe(true);
  });
});


import fs from "node:fs";
import { gallery, FILTERS, countFor } from "../content/gallery";
import { planFor } from "../lib/engine/plans";
import { projects } from "../content/projects";
describe("project gallery", () => {
  it("shows every project once, each with a picture and a working link", () => {
    expect(gallery).toHaveLength(9);
    expect(new Set(gallery.map((g) => g.id)).size).toBe(9);
    for (const g of gallery) {
      if (g.image) for (const w of [480, 960]) expect(fs.existsSync(`public${g.image.src}-${w}.webp`)).toBe(true);
      else expect(g.art).toBeTruthy();
      expect(g.line.length).toBeLessThan(100);
      if (g.external) expect(g.href).toMatch(/^https:\/\//);
      else expect(projects.some((p) => g.href === `/work/${p.slug}/`)).toBe(true);
    }
  });
  it("only marks award winners that have a recognition on record", () => {
    for (const g of gallery) expect(g.tags.includes("Award")).toBe(!!g.recognition);
    for (const f of FILTERS) expect(countFor(f.id)).toBeGreaterThan(0);
  });
  it("draws the focused project's scene in the gallery's left panel", () => {
    for (const g of gallery) {
      const plan = planFor(`gallery:${g.scene}`);
      expect(plan.formations[0]).toBe(`${g.scene}~plain`);
      expect(plan.frame!.centre).toBeLessThan(0);
    }
    expect(planFor("gallery:nonsense").formations[0]).toBe("sheet~plain");
  });
});
