import { describe, expect, it } from "vitest";
import { CAMERA_DEFAULT, CAMERA_STOPS, cameraEffect, setCameraStop } from "../lib/engine/camera";
import { HOME_PLAN_IDS, HOME_TRANSITIONS, planFor } from "../lib/engine/plans";
import { getScene, onScene, requestScene } from "../lib/engine/stage";
import RESUME from "../lib/resume.json";

describe("camera panel", () => {
  it("defaults to a neutral look (no change from the site as designed)", () => {
    const e = cameraEffect(CAMERA_DEFAULT);
    expect(e.streak).toBe(1);
    expect(e.blur).toBe(1);
    expect(e.gain).toBe(1);
  });
  it("longer shutters stretch streaks; ND darkens", () => {
    const long = cameraEffect({ ...CAMERA_DEFAULT, shutter: CAMERA_STOPS.shutter.length - 1, nd: CAMERA_STOPS.nd.length - 1 });
    expect(long.streak).toBeGreaterThan(1);
    expect(long.gain).toBeLessThan(1);
  });
  it("updates the settings it is given", () => {
    const c = { ...CAMERA_DEFAULT };
    expect(setCameraStop(c, "iso", 3).iso).toBe(3);
    expect(c.iso).toBe(3);
  });
});

describe("plans", () => {
  it("has one transition per hand-over on the home page", () => {
    expect(HOME_TRANSITIONS.length).toBe(HOME_PLAN_IDS.length - 1);
    expect(new Set(HOME_TRANSITIONS)).toEqual(new Set(["smear", "spiral", "zoom"]));
  });
  it("only opens with the gathering light when asked to", () => {
    expect(planFor("home").intro).toBe(false);
    expect(planFor("home", undefined, undefined, true).intro).toBe(true);
    expect(planFor("resume", undefined, new Float32Array(2), true).viewer).toBe(true);
    expect(planFor("case:syllabi", "Syllabi.dev").key).toBe("case:syllabi");
  });
});

describe("the persistent stage", () => {
  it("announces scene changes once", () => {
    const seen: (string | null)[] = [];
    const off = onScene((s) => seen.push(s?.key ?? null));
    requestScene({ key: "home" });
    requestScene({ key: "home" });
    requestScene({ key: "resume" });
    requestScene(null);
    off();
    expect(seen).toEqual(["home", "resume", null]);
    expect(getScene()).toBeNull();
  });
});

describe("résumé PDF", () => {
  it("lists the current email and links to it", () => {
    const text = JSON.stringify(RESUME.rows);
    expect(text).toContain("heet1356@gmail.com");
    expect(text).not.toContain("gatech.edu");
    expect(RESUME.links.some((l) => l.url === "mailto:heet1356@gmail.com")).toBe(true);
  });
});
