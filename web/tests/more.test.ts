import { describe, expect, it } from "vitest";
import { commands, projectsUsing, rank, usedSkills } from "../lib/search";
import { fromOpenMeteo, pinned, skyWeights } from "../lib/engine/weather";
import { projects } from "../content/projects";
import { buildFormation, ROLE_RINGS } from "../lib/engine/formations";
import { planFor } from "../lib/engine/plans";
import { ringIndex } from "../lib/rings";
import { roles } from "../content/site";
import RESUME from "../lib/resume.json";

describe("command menu", () => {
  it("finds case studies by name and by skill", () => {
    const all = commands();
    expect(rank(all, "lumos")[0]!.label).toBe("Lumos AI");
    const ts = rank(all, "typescript").map((c) => c.label);
    expect(ts).toContain("SyncSpec");
    expect(rank(all, "email")[0]!.label).toMatch(/email/i);
  });
  it("only offers skills that a listed project uses", () => {
    for (const s of usedSkills()) expect(projectsUsing(s).length).toBeGreaterThan(0);
    expect(usedSkills()).toContain("TypeScript");
  });
});

describe("weather and sky", () => {
  it("turns the visitor's live conditions (WMO codes) into the scene's weather", () => {
    expect(fromOpenMeteo({ weather_code: 0, cloud_cover: 0 }).sky).toBe("clear");
    expect(fromOpenMeteo({ weather_code: 3 }).cloud).toBe(1);
    const shower = fromOpenMeteo({ weather_code: 82, wind_speed_10m: 12, wind_direction_10m: 270 });
    expect(shower.sky).toBe("rain");
    expect(shower.amount).toBe(1);
    // A west wind blows toward the east: drawn left to right.
    expect(shower.wind).toBeCloseTo(1, 5);
    expect(fromOpenMeteo({ weather_code: 73 }).sky).toBe("snow");
    expect(fromOpenMeteo({ weather_code: 45 }).sky).toBe("fog");
    expect(fromOpenMeteo({ weather_code: 95 }).sky).toBe("storm");
    expect(fromOpenMeteo({ weather_code: 53 }).sky).toBe("drizzle");
    // Unknown codes fall back to a clear night rather than failing.
    expect(fromOpenMeteo({ weather_code: 12345 }).sky).toBe("clear");
    expect(pinned("storm").amount).toBe(1);
  });
  it("shows blue hour at dusk, deep night after midnight, plain night at 10 pm", () => {
    expect(skyWeights(19).blue).toBeGreaterThan(0.8);
    expect(skyWeights(2).deep).toBeGreaterThan(0.8);
    const ten = skyWeights(22);
    expect(ten.blue + ten.deep + ten.dawn).toBeLessThan(0.5);
  });
});

describe("content", () => {
  it("every finding has a source", () => {
    for (const p of projects) for (const f of [...(p.broke ?? []), ...(p.next ?? [])]) expect(f.source.length).toBeGreaterThan(3);
  });
  it("architecture edges join existing nodes", () => {
    for (const p of projects) {
      if (!p.architecture) continue;
      const ids = new Set(p.architecture.nodes.map((n) => n.id));
      for (const [a, b] of p.architecture.edges) expect(ids.has(a) && ids.has(b)).toBe(true);
    }
  });
  it("no case study claims OCR (the MedX code scans barcodes)", () => {
    expect(JSON.stringify(projects)).not.toMatch(/\bOCR\b/);
  });
  it("every role has a star-trail ring", () => {
    for (const r of roles) expect(ringIndex(r.company)).toBeGreaterThanOrEqual(0);
    expect(new Set(roles.map((r) => ringIndex(r.company))).size).toBe(ROLE_RINGS.length);
  });
  it("résumé project titles link to existing case studies", () => {
    const slugs = new Set(projects.map((p) => `/work/${p.slug}/`));
    for (const l of RESUME.internal) expect(slugs.has(l.url)).toBe(true);
    expect(RESUME.internal.length).toBe(3);
  });
});

describe("new scenes", () => {
  it("builds the plain, skills and 404 formations with finite values", () => {
    for (const id of ["repo~plain", "lumos~plain", "syncB~plain", "case:syllabi~plain", "skills", "lost"] as const) {
      const f = buildFormation(id, 48, "Syllabi.dev");
      expect(f.t0.every(Number.isFinite)).toBe(true);
    }
  });
  it("has plans for about (two scenes), plain pages and the 404", () => {
    expect(planFor("about").formations).toEqual(["stars", "skills"]);
    expect(planFor("lost").overexpose).toBe(true);
    expect(planFor("plain").formations.length).toBe(1);
    expect(planFor("case:repo-ai").formations[0]).toBe("repo~plain");
  });
});
