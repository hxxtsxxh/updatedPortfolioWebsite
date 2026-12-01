import { describe, expect, it } from "vitest";
import { linkText, RESUME, resumeDoc } from "../lib/resume";
import { buildFormation } from "../lib/engine/formations";
import { developAt, overviewScale, pageToWorld, PRINT, PRINT_TIMELINE, readScale, scrollPlan, sweepAt, viewOf } from "../lib/engine/print";

const all = (segs: { t: string }[]) => segs.map((s) => s.t).join("");

describe("résumé text version", () => {
  const doc = resumeDoc();
  it("has the name, contact lines without the phone number, and the four sections", () => {
    expect(doc.name).toBe("Heet Shah");
    expect(doc.contact.some((c) => /mobile|\(\d{3}\)/i.test(c))).toBe(false);
    expect(doc.contact.length).toBeGreaterThanOrEqual(3);
    expect(doc.sections.map((s) => s.title)).toEqual(["Education", "Experience", "Projects", "Skills"]);
  });
  it("joins wrapped lines back into their bullet", () => {
    const exp = doc.sections.find((s) => s.title === "Experience")!;
    const items = exp.blocks.filter((b) => b.kind === "item");
    expect(items.length).toBe(8);
    const first = items[0]!;
    expect(first.kind === "item" && all(first.segs)).toContain("CMDB lifecycle (creation, assignment");
    expect(first.kind === "item" && all(first.segs)).toMatch(/CI dependency mapping\)\.$/);
  });
  it("keeps every character of the page (apart from bullets and the phone line)", () => {
    const squash = (t: string) => t.replace(/[•◦\s]/g, "");
    const page = squash(RESUME.rows.map((r) => r.cols.map((c) => c.map((s) => s.t).join("")).join(" ")).join(" ").replace(/Mobile: \(\d+\) [\d-]+/, ""));
    const text = [doc.name, ...doc.contact, ...doc.sections.flatMap((s) => [s.title, ...s.blocks.map((b) => (b.kind === "item" ? all(b.segs) : `${all(b.left)} ${b.right}`))])].join(" ");
    expect(squash(text)).toBe(page);
  });
  it("finds every link's printed words in the text", () => {
    const segs = RESUME.rows.flatMap((r) => r.cols.flat());
    const text = segs.map((s) => s.t).join(" ");
    for (const l of RESUME.links) expect(segs.some((s) => s.u === l.url) || text.includes(linkText(l.url))).toBe(true);
    // A word printed under a link (GitHub for a project) is linked only there, not wherever it appears.
    expect(segs.filter((s) => s.u?.includes("github.com/hxxtsxxh/")).map((s) => s.t)).toContain("GitHub");
  });
});

describe("the print", () => {
  it("writes from top to bottom, then develops after the release", () => {
    expect(sweepAt(0)).toBeGreaterThan(PRINT.cy + PRINT.h / 2);
    expect(sweepAt(PRINT_TIMELINE.writeStart + PRINT_TIMELINE.writeDur)).toBeLessThan(0);
    expect(PRINT_TIMELINE.release).toBeGreaterThan(PRINT_TIMELINE.writeStart + PRINT_TIMELINE.writeDur);
    expect(developAt(PRINT_TIMELINE.release)).toBe(0);
    expect(developAt(100)).toBe(1);
  });
  it("maps page corners onto the sheet", () => {
    const p = [0, 0, 0];
    pageToWorld(0, 0, 0, p);
    expect(p[0]).toBeCloseTo(PRINT.cx - PRINT.w / 2);
    expect(p[1]).toBeGreaterThan(PRINT.cy + PRINT.h / 2 - 0.01);
    pageToWorld(1, 1, 0, p);
    expect(p[1]).toBeLessThan(PRINT.cy - PRINT.h / 2 + 0.01);
    expect(p[1]).toBeGreaterThan(0.3);
  });
  it("reads body text at a legible size on desktop and phone", () => {
    for (const [w, h] of [[1440, 900], [1280, 720], [390, 844], [768, 1024]] as const) {
      expect(readScale(w, h) * 9).toBeGreaterThanOrEqual(10);
      expect(readScale(w, h)).toBeGreaterThan(overviewScale(w, h));
    }
    expect(scrollPlan(1440, 900).across).toBe(0);
    expect(scrollPlan(390, 844).across).toBeGreaterThan(0);
  });
  it("starts reading at the top of the page and ends at the bottom", () => {
    const top = viewOf({ read: 1, along: 0, across: 0 }, 1440, 900);
    const bottom = viewOf({ read: 1, along: 1, across: 0 }, 1440, 900);
    const whole = viewOf({ read: 0, along: 0.5, across: 0 }, 1440, 900);
    expect(top.y).toBeLessThan(400);
    expect(bottom.y).toBeGreaterThan(400);
    expect(whole.y).toBe(396);
    expect(viewOf({ read: 0, along: 0, across: 0 }, 390, 844).y).toBeGreaterThan(396);
    expect(whole.s).toBeCloseTo(overviewScale(1440, 900));
  });
  it("builds both print formations with finite targets", () => {
    const ink = new Float32Array([0.1, 0.1, 0.5, 0.5, 0.9, 0.9]);
    for (const id of ["printInk", "printRest"] as const) {
      const f = buildFormation(id, 64, undefined, ink);
      expect(f.t0.every(Number.isFinite)).toBe(true);
      expect(f.c.every(Number.isFinite)).toBe(true);
    }
  });
});

describe("print framing on short screens", () => {
  it("keeps the whole page a readable size on a phone held sideways", () => {
    expect(overviewScale(844, 390) * PAGE_PT_H).toBeGreaterThan(250);
  });
});
const PAGE_PT_H = 792;
