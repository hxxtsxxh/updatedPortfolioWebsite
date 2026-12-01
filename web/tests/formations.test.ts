import { describe, expect, test } from "vitest";
import { allocate } from "../lib/engine/builder";
import { buildFormation, POSES, repoReach, shared } from "../lib/engine/formations";
import { HOME_PLAN_IDS } from "../lib/engine/plans";
import { layoutText, makeSampler } from "../lib/strokes";

const SIDE = 64;

describe("formations", () => {
  test("allocation always sums to the total", () => {
    for (const total of [1, 7, 4096, 262144]) {
      const counts = allocate(total, [{ weight: 0.3, emit: () => {} }, { weight: 1.1, emit: () => {} }, { weight: 0.01, emit: () => {} }]);
      expect(counts.reduce((a, b) => a + b, 0)).toBe(total);
    }
  });

  test.each([...HOME_PLAN_IDS, "case:medx", "case:syllabi"] as const)("%s fills every particle with finite values", (id) => {
    const f = buildFormation(id, SIDE, "MedX");
    expect(f.n).toBe(SIDE * SIDE);
    for (const arr of [f.t0, f.t1, f.c]) for (let i = 0; i < arr.length; i++) expect(Number.isFinite(arr[i]!)).toBe(true);
    let visible = 0;
    for (let i = 0; i < f.n; i++) if (f.c[i * 4 + 3]! > 0) visible++;
    expect(visible).toBeGreaterThan(f.n * 0.99);
  });

  test("the shared background block is identical in every formation", () => {
    const sh = shared(SIDE);
    const a = buildFormation("hero", SIDE), b = buildFormation("stars", SIDE);
    const start = (SIDE * SIDE - sh.count) * 4;
    expect(Array.from(a.t0.subarray(start))).toEqual(Array.from(b.t0.subarray(start)));
  });

  test("SyncSpec's two states keep the same group layout so edits carry across", () => {
    const a = buildFormation("syncA", SIDE), b = buildFormation("syncB", SIDE);
    // the first base lines of document A are the same particles in both states
    expect(Array.from(a.t0.subarray(0, 400))).toEqual(Array.from(b.t0.subarray(0, 400)));
  });

  test("the repo-ai illustration reaches exactly three of nine tests", () => {
    const reach = repoReach();
    expect([...reach].filter((id) => id.startsWith("T")).sort()).toEqual(["T3", "T5", "T6"]);
  });

  test("every home formation has a camera pose", () => {
    for (const id of HOME_PLAN_IDS) expect(POSES[id]).toBeDefined();
  });
});

describe("strokes", () => {
  test("text lays out to a width proportional to size", () => {
    const a = layoutText("Heet Shah", { font: "script", size: 1 });
    const b = layoutText("Heet Shah", { font: "script", size: 2 });
    expect(b.width / a.width).toBeCloseTo(2, 5);
    expect(a.lines.length).toBeGreaterThan(5);
  });
  test("the sampler walks the full length", () => {
    const s = makeSampler([[0, 0, 0, 1, 0, 0, 1, 1, 0]]);
    expect(s.total).toBeCloseTo(2);
    const out = [0, 0, 0, 0, 0, 0];
    s.at(0.75, out);
    expect(out[0]).toBeCloseTo(1);
    expect(out[1]).toBeCloseTo(0.5);
  });
});
