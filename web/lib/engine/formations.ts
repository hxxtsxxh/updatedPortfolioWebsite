import { Builder, emitGroups, mulberry32, rgb, type FormationData, type Group, type Rng } from "./builder";
import { layoutText, makeSampler, type Polyline } from "../strokes";
import { pageToWorld, PAGE_PT, PRINT, PRINT_TOP } from "./print";

/**
 * Every scene in the site is a long-exposure photograph made of the same
 * light particles. A formation says where each particle should be.
 * All projects shown here are illustrations of what the software does,
 * never real data.
 */

export const COL = {
  warm: "#FFE4BF",
  amber: "#FFB04A",
  sodium: "#FF8F3A",
  head: "#DCE8FF",
  tail: "#FF3A2C",
  star: "#C4D6FF",
  teal: "#3DE3C9",
  magenta: "#FF52A8",
  mint: "#A8FFE4",
  slate: "#7088C0",
  violet: "#B6A0FF",
  white: "#F4F7FF",
};

export type FormationId =
  | "hero"
  | "repo"
  | "lumos"
  | "syncA"
  | "syncB"
  | "stars"
  | "sheet"
  | "hello"
  | "syllabi"
  | "medx"
  | "printInk"
  | "printRest"
  | "skills"
  | "lost"
  | `${string}~plain`
  | `case:${string}`;

export interface Pose {
  pos: [number, number, number];
  look: [number, number, number];
  /** World width that must stay in frame (portrait screens pull back to fit it). */
  fit: number;
  /** Focus distance override; defaults to |pos - look|. */
  focus?: number;
  /** Strength of the wet-floor reflection (the city lies on the floor, so it mutes it). */
  reflect?: number;
  /** Framing on wide screens for this pose alone (otherwise the plan's); blended between poses. */
  frame?: { usable: number; centre: number; raise: number };
}

/** World anchors: the scenes sit along one long night street. */
export const X = { hero: 0, repo: 34, lumos: 68, sync: 102, syllabi: 136, medx: 170, stars: 204, sheet: 238, hello: 269 };
export const STAR_POLE: [number, number, number] = [X.stars, 15, -44];

export const POSES: Record<string, Pose> = {
  hero: { pos: [0, 2.6, 13.5], look: [0, 1.85, 0], fit: 11.5 },
  repo: { pos: [35.8, 3.9, 13.5], look: [34.2, 3.1, 0], fit: 15.5 },
  lumos: { pos: [68, 14.5, 13.5], look: [68, 0, -0.6], fit: 31, reflect: 0.12 },
  syncA: { pos: [102, 3.3, 13.2], look: [102, 3.2, 0], fit: 16 },
  syncB: { pos: [101.4, 3.1, 12.2], look: [102, 3.2, 0], fit: 15.5 },
  stars: { pos: [X.stars, 1.4, 14], look: [X.stars, 14, -44], fit: 34, focus: 70 },
  syllabi: { pos: [X.syllabi + 0.4, 3.4, 13.2], look: [X.syllabi + 0.2, 3.0, 0], fit: 15 },
  medx: { pos: [X.medx - 0.3, 3.3, 13], look: [X.medx, 3.1, 0], fit: 15 },
  sheet: { pos: [X.sheet, 3.3, 11.5], look: [X.sheet, 3.0, 0], fit: 11 },
  hello: { pos: [X.hello - 0.6, 2.9, 11.5], look: [X.hello - 0.6, 2.6, 0], fit: 11.5 },
};
export const CASE_POSE: Pose = { pos: [0, 3.4, 12.5], look: [0, 3.2, 0], fit: 13.5 };
/** The résumé print's pose; the engine's viewer camera takes over from it. */
export const PRINT_POSE: Pose = { pos: [0, 5.3, 16], look: [0, 4.75, 0], fit: 8, reflect: 0.75 };

// ---------------------------------------------------------------------------
// Helpers

/** Per-particle intensity so a line reads at `target` brightness regardless of density. */
function lineIntensity(target: number, n: number, length: number, size: number) {
  return target / Math.max(1, (n / Math.max(length, 1e-3)) * size * 0.9);
}

type Col3 = [number, number, number];

/** Particles crawling along a set of strokes, like a light wand tracing letters. */
function strokes(
  lines: Polyline[],
  opts: { color: string; bright: number; size: number; thick?: number; crawl?: number; speed?: number },
): (b: Builder, n: number, rng: Rng) => void {
  return (b, n, rng) => {
    const s = makeSampler(lines);
    const L = s.total;
    const I = lineIntensity(opts.bright, n, L, opts.size);
    const col = rgb(opts.color, I);
    const p = [0, 0, 0, 0, 0, 0];
    const crawl = opts.crawl ?? 0.12;
    const thick = opts.thick ?? opts.size * 0.35;
    for (let k = 0; k < n; k++) {
      s.at((k + rng()) / n, p);
      const jx = (rng() - 0.5) * thick, jy = (rng() - 0.5) * thick, jz = (rng() - 0.5) * thick;
      const x = p[0]! + jx, y = p[1]! + jy, z = p[2]! + jz;
      b.flow(x, y, z, x + p[3]! * crawl, y + p[4]! * crawl, z + p[5]! * crawl, opts.speed ?? 0.55, rng(), col, opts.size * (0.7 + rng() * 0.6));
    }
  };
}

/** Particles streaming along straight segments at a constant world speed. */
function segmentsFlow(
  segs: { a: Col3; b: Col3 }[],
  opts: { color: string | ((i: number, t: number) => Col3); bright: number; size: number; speed: number; thick?: number; reverse?: boolean },
): (b: Builder, n: number, rng: Rng) => void {
  return (b, n, rng) => {
    const lens = segs.map((s) => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]));
    const total = lens.reduce((x, y) => x + y, 0);
    const I = lineIntensity(opts.bright, n, total, opts.size);
    const thick = opts.thick ?? opts.size * 0.3;
    let k = 0;
    segs.forEach((sg, si) => {
      const count = si === segs.length - 1 ? n - k : Math.round((lens[si]! / total) * n);
      for (let j = 0; j < count; j++, k++) {
        const jx = (rng() - 0.5) * thick, jy = (rng() - 0.5) * thick, jz = (rng() - 0.5) * thick;
        const phase = rng();
        const col =
          typeof opts.color === "string"
            ? rgb(opts.color, I)
            : (opts.color(si, phase).map((v) => v * I) as Col3);
        const [a, c] = opts.reverse ? [sg.b, sg.a] : [sg.a, sg.b];
        b.flow(a[0] + jx, a[1] + jy, a[2] + jz, c[0] + jx, c[1] + jy, c[2] + jz, opts.speed / Math.max(lens[si]!, 0.01), phase, col, opts.size * (0.7 + rng() * 0.6));
      }
    });
  };
}

/** A small spinning light orb (great circles of light), like a light painter's orb. */
function orb(c: Col3, radius: number, opts: { color: string; bright: number; size: number; rings?: number; spin?: number; span?: number }) {
  return (b: Builder, n: number, rng: Rng) => {
    const rings = opts.rings ?? 14;
    const span = opts.span ?? Math.PI * 1.6;
    const per = Math.max(1, Math.floor(n / rings));
    const I = lineIntensity(opts.bright, per, radius * span, opts.size);
    for (let k = 0; k < n; k++) {
      const ring = k % rings;
      const t = Math.floor(k / rings) / per;
      const yaw = (ring / rings) * Math.PI + 0.3;
      const tilt = 0.25 * Math.sin(ring * 1.7);
      const fade = Math.sin(Math.min(t, 1) * Math.PI) ** 0.6;
      b.orbit(c[0], c[1], c[2], radius * (0.98 + rng() * 0.04), ring * 0.9 + t * span, opts.spin ?? 0.8, tilt, yaw, rgb(opts.color, I * (0.25 + 0.75 * fade)), opts.size);
    }
  };
}

/** Rectangle outline as polylines. */
function rect(cx: number, cy: number, w: number, h: number, z = 0, r = 0): Polyline {
  if (r <= 0) return [cx - w / 2, cy - h / 2, z, cx + w / 2, cy - h / 2, z, cx + w / 2, cy + h / 2, z, cx - w / 2, cy + h / 2, z, cx - w / 2, cy - h / 2, z];
  const pts: number[] = [];
  const corners: [number, number, number][] = [
    [cx + w / 2 - r, cy - h / 2 + r, -Math.PI / 2],
    [cx + w / 2 - r, cy + h / 2 - r, 0],
    [cx - w / 2 + r, cy + h / 2 - r, Math.PI / 2],
    [cx - w / 2 + r, cy - h / 2 + r, Math.PI],
  ];
  for (const [x, y, a0] of corners) for (let i = 0; i <= 4; i++) {
    const a = a0 + (i / 4) * (Math.PI / 2);
    pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r, z);
  }
  pts.push(pts[0]!, pts[1]!, pts[2]!);
  return pts;
}

function circle(cx: number, cy: number, r: number, z = 0, a0 = 0, a1 = Math.PI * 2, steps = 40): Polyline {
  const pts: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z);
  }
  return pts;
}

/** Moves polylines by (dx, dy, dz). */

// ---------------------------------------------------------------------------
// Shared layers: present, unchanged, in every formation.

/** Far city lights, deliberately out of focus: the bokeh behind every scene. */
function cityBokeh(b: Builder, n: number, rng: Rng) {
  const palette = [COL.sodium, COL.amber, COL.head, COL.warm, COL.tail, "#9CC9FF"];
  for (let k = 0; k < n; k++) {
    const x = -80 + rng() * 430;
    const z = -80 - rng() * 70;
    const y = 0.6 + Math.pow(rng(), 1.6) * 22;
    const c = palette[Math.floor(Math.pow(rng(), 1.4) * palette.length)]!;
    b.still(x, y, z, rgb(c, 0.25 + Math.pow(rng(), 3) * 1.2), 0.3 + rng() * 0.6);
  }
}

/** A road behind every scene: headlights one way, tail lights the other. */
function street(b: Builder, n: number, rng: Rng) {
  const lanes = [
    { z: -21.5, dir: 1, col: COL.head, v: 15 },
    { z: -22.6, dir: 1, col: COL.head, v: 12 },
    { z: -25.4, dir: -1, col: COL.tail, v: 13 },
    { z: -26.5, dir: -1, col: COL.tail, v: 16 },
  ];
  const perCar = 40;
  const span = 44;
  let k = 0;
  while (k < n) {
    const lane = lanes[Math.floor(rng() * lanes.length)]!;
    const x0 = -110 + rng() * 450;
    const phase = rng();
    const speed = (lane.v * (0.85 + rng() * 0.3)) / span;
    const bright = 0.5 + rng() * 0.7;
    for (let j = 0; j < perCar && k < n; j++, k++) {
      const side = j % 2 ? 0.17 : -0.17;
      const y = 0.42 + (rng() - 0.5) * 0.03;
      const z = lane.z + side + (rng() - 0.5) * 0.03;
      const xa = x0 + (rng() - 0.5) * 0.04;
      b.flow(xa, y, z, xa + lane.dir * span, y, z, speed, phase + (rng() - 0.5) * 0.0015, rgb(lane.col, bright * 0.45), 0.09);
    }
  }
}

export interface Tier {
  side: number; // texture side; particles = side²
}

const sharedCache = new Map<number, { data: FormationData; count: number }>();

/** The shared tail block for a tier: bokeh + street. */
/** How many particles at the end of every formation are the shared city lights (the same in every scene). */
export const sharedCount = (side: number) => Math.round(side * side * 0.05);

export function shared(side: number) {
  const hit = sharedCache.get(side);
  if (hit) return hit;
  const count = sharedCount(side);
  const b = new Builder(count);
  emitGroups(b, count, [
    { weight: 0.14, emit: cityBokeh },
    { weight: 0.86, emit: street },
  ], mulberry32(7));
  const out = { data: b.data(), count };
  sharedCache.set(side, out);
  return out;
}

// ---------------------------------------------------------------------------
// Scenes

function heroGroups(): Group[] {
  const name = layoutText("Heet Shah", { font: "script", size: 1.12, x: X.hero - 0.1, y: 2.45, align: "center" });
  const sub = layoutText("software developer at IBM", { font: "sans", size: 0.17, x: X.hero + 0.1, y: 1.12, align: "center", tracking: 0.2 });
  // The wand's finishing flourish under the name.
  const swoosh: Polyline = [];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    swoosh.push(X.hero - 4.6 + t * 9.6, 1.72 + Math.sin(t * Math.PI) * -0.22 + t * 0.3, 0.1 + Math.sin(t * 6) * 0.06);
  }
  return [
    { weight: 0.46, emit: strokes(name.lines, { color: COL.warm, bright: 3.4, size: 0.05, thick: 0.03, crawl: 0.16, speed: 0.7 }) },
    { weight: 0.09, emit: strokes([swoosh], { color: COL.amber, bright: 2.6, size: 0.05, thick: 0.02, crawl: 0.35, speed: 0.9 }) },
    { weight: 0.08, emit: strokes(sub.lines, { color: COL.head, bright: 1.9, size: 0.028, thick: 0.012, crawl: 0.05 }) },
    {
      // Sparks drifting up off the letters.
      weight: 0.006,
      emit: (b, n, rng) => {
        for (let k = 0; k < n; k++) {
          const x = X.hero - 5 + rng() * 10, y = 1.6 + rng() * 1.8, z = (rng() - 0.5) * 1.2;
          b.flow(x, y, z, x + (rng() - 0.5) * 0.6, y + 0.8 + rng() * 1.2, z, 0.08 + rng() * 0.12, rng(), rgb(COL.amber, 0.2 + rng() * 0.4), 0.035);
        }
      },
    },
    {
      // A loose ring of light on the wet ground below, the reflection catches it.
      weight: 0.06,
      emit: (b, n, rng) => {
        const I = lineIntensity(1.6, n, Math.PI * 2 * 5.2, 0.05);
        for (let k = 0; k < n; k++) b.orbit(X.hero, 0.05, 0.6, 5.2 + (rng() - 0.5) * 0.06, rng() * Math.PI * 2, 0.12, Math.PI / 2, 0, rgb(COL.sodium, I), 0.05);
      },
    },
  ];
}

// repo-ai: a dependency graph. One change, and only what it can reach lights up.
const REPO_NODES: Record<string, Col3> = (() => {
  const x = X.repo, y = 3.1;
  const n: Record<string, Col3> = { C: [x - 6.3, y + 0.2, 0.6] };
  [[2.5, -1], [0.9, 1.2], [-0.7, -0.5], [-2.2, 0.8]].forEach(([dy, dz], i) => (n[`M${i + 1}`] = [x - 3.0 + (i % 2) * 0.3, y + dy!, dz!]));
  [[3.0, 0.6], [1.7, -1.2], [0.5, 1.4], [-0.7, -0.6], [-1.9, 0.9], [-3.0, -1.0]].forEach(([dy, dz], i) => (n[`N${i + 1}`] = [x + 0.5 + (i % 2) * 0.4, y + dy!, dz!]));
  for (let i = 0; i < 9; i++) n[`T${i + 1}`] = [x + 4.6 + (i % 2) * 0.35, y + 3.3 - i * 0.82, Math.sin(i * 2.3) * 1.2];
  return n;
})();
const REPO_EDGES: [string, string][] = [
  ["C", "M2"], ["C", "M3"],
  ["M1", "N1"], ["M1", "N2"], ["M2", "N3"], ["M3", "N4"], ["M4", "N5"], ["M4", "N6"], ["M1", "N5"],
  ["N1", "T1"], ["N1", "T2"], ["N2", "T2"], ["N2", "T4"], ["N3", "T3"], ["N3", "T5"], ["N4", "T5"], ["N4", "T6"], ["N5", "T7"], ["N5", "T8"], ["N6", "T8"], ["N6", "T9"],
];
export function repoReach() {
  const reached = new Set(["C"]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const [a, b] of REPO_EDGES)
      if (reached.has(a) && !reached.has(b)) {
        reached.add(b);
        grew = true;
      }
  }
  return reached;
}

function repoGroups(): Group[] {
  const reach = repoReach();
  const radius = (id: string) => (id === "C" ? 0.42 : id.startsWith("T") ? 0.2 : 0.28);
  const live = REPO_EDGES.filter(([a]) => reach.has(a));
  const dead = REPO_EDGES.filter(([a]) => !reach.has(a));
  const toSeg = ([a, b]: [string, string]) => {
    const A = REPO_NODES[a]!, B = REPO_NODES[b]!;
    const d = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
    const ra = radius(a) / d, rb = radius(b) / d;
    return {
      a: [A[0] + (B[0] - A[0]) * ra, A[1] + (B[1] - A[1]) * ra, A[2] + (B[2] - A[2]) * ra] as Col3,
      b: [B[0] - (B[0] - A[0]) * rb, B[1] - (B[1] - A[1]) * rb, B[2] - (B[2] - A[2]) * rb] as Col3,
    };
  };
  const ids = Object.keys(REPO_NODES);
  const title = layoutText("repo-ai", { font: "sans", size: 0.78, x: X.repo - 7.0, y: 6.6, align: "left", tracking: 0.04 });
  const caption = layoutText("a change, and only what it reaches", { font: "sans", size: 0.24, x: X.repo - 6.95, y: 5.75, align: "left", tracking: 0.1 });
  return [
    { weight: 0.08, title: true, emit: strokes(title.lines, { color: COL.white, bright: 2.6, size: 0.045, thick: 0.02 }) },
    { weight: 0.04, title: true, emit: strokes(caption.lines, { color: COL.head, bright: 1.4, size: 0.026, thick: 0.01, crawl: 0.04 }) },
    { weight: 0.3, emit: segmentsFlow(live.map(toSeg), { color: COL.amber, bright: 2.8, size: 0.045, speed: 2.6, thick: 0.03 }) },
    { weight: 0.08, emit: segmentsFlow(dead.map(toSeg), { color: COL.slate, bright: 0.45, size: 0.035, speed: 0.35, thick: 0.02 }) },
    {
      // Nodes are tiny light orbs. Reached ones are bright, the rest barely glow.
      weight: 0.36,
      emit: (b, n, rng) => {
        const w = ids.map((id) => (reach.has(id) ? 3 : 1) * radius(id));
        const sum = w.reduce((s, v) => s + v, 0);
        let k = 0;
        ids.forEach((id, i) => {
          const count = i === ids.length - 1 ? n - k : Math.round((w[i]! / sum) * n);
          const c = REPO_NODES[id]!;
          const r = radius(id);
          const hot = id === "C";
          const isTest = id.startsWith("T");
          const color = hot ? "#FF6B3D" : reach.has(id) ? (isTest ? COL.mint : COL.amber) : COL.slate;
          const bright = hot ? 4.5 : reach.has(id) ? 3 : 0.4;
          const I = lineIntensity(bright, count / 6, r * Math.PI * 2, 0.04);
          for (let j = 0; j < count; j++, k++) {
            b.orbit(c[0], c[1], c[2], r * (0.92 + rng() * 0.16), rng() * Math.PI * 2, (hot ? 1.6 : 0.9) * (rng() < 0.5 ? 1 : 0.7), rng() * Math.PI, rng() * Math.PI, rgb(color, I), 0.04);
          }
        });
      },
    },
    {
      // A haze of the rest of the repository: files the change never touches.
      weight: 0.05,
      emit: (b, n, rng) => {
        for (let k = 0; k < n; k++) {
          const x = X.repo - 7 + rng() * 13, y = 3.1 + (rng() - 0.5) * 7.6, z = (rng() - 0.5) * 5;
          b.flow(x, y, z, x + (rng() - 0.5) * 0.3, y + (rng() - 0.5) * 0.3, z, 0.05, rng(), rgb(COL.slate, 0.08 + rng() * 0.12), 0.03);
        }
      },
    },
  ];
}

// Lumos AI: a city at night seen from above. Two ways from A to B.
const CITY = { x0: X.lumos - 14, x1: X.lumos + 14, z0: -7, z1: 7, y: 0.06 };
const XS = Array.from({ length: 11 }, (_, i) => CITY.x0 + i * 2.8);
const ZS = Array.from({ length: 7 }, (_, j) => CITY.z0 + j * (14 / 6));
export const LUMOS_A: Col3 = [XS[1]!, CITY.y, ZS[5]!];
export const LUMOS_B: Col3 = [XS[9]!, CITY.y, ZS[1]!];
// Stays on the far side of the diagonal the whole way, so it never touches the flagged stretch.
const RECOMMENDED: Col3[] = [LUMOS_A, [XS[1]!, CITY.y, ZS[3]!], [XS[3]!, CITY.y, ZS[3]!], [XS[3]!, CITY.y, ZS[1]!], LUMOS_B];

function lumosGroups(): Group[] {
  const y = CITY.y;
  const streetsX = XS.map((x) => ({ a: [x, y, CITY.z0] as Col3, b: [x, y, CITY.z1] as Col3 }));
  const streetsZ = ZS.map((z) => ({ a: [CITY.x0, y, z] as Col3, b: [CITY.x1, y, z] as Col3 }));
  const grid = [...streetsX, ...streetsZ];
  const rec = RECOMMENDED.slice(1).map((p, i) => ({ a: RECOMMENDED[i]!, b: p }));
  const title = layoutText("Lumos AI", { font: "sans", size: 0.95, x: CITY.x0 + 1.2, y: 3.2, z: CITY.z0 - 1.6, align: "left", tracking: 0.03 });
  const note = layoutText("an illustration, not real data", { font: "sans", size: 0.3, x: CITY.x0 + 1.25, y: 2.1, z: CITY.z0 - 1.6, align: "left", tracking: 0.1 });
  const lift = (p: Col3, dy: number): Col3 => [p[0], p[1] + dy, p[2]];
  return [
    { weight: 0.06, title: true, emit: strokes(title.lines, { color: COL.white, bright: 2.6, size: 0.06, thick: 0.03 }) },
    { weight: 0.025, emit: strokes(note.lines, { color: COL.head, bright: 1.3, size: 0.035, thick: 0.015, crawl: 0.05 }) },
    {
      // Window lights on dark buildings in every block.
      weight: 0.22,
      emit: (b, n, rng) => {
        const boxes: { x: number; z: number; w: number; d: number; h: number }[] = [];
        for (let i = 0; i < XS.length - 1; i++) for (let j = 0; j < ZS.length - 1; j++) {
          const bx0 = XS[i]! + 0.35, bx1 = XS[i + 1]! - 0.35, bz0 = ZS[j]! + 0.35, bz1 = ZS[j + 1]! - 0.35;
          const centre = 1 - Math.hypot((bx0 - X.lumos) / 14, bz0 / 7) * 0.6;
          const split = rng() < 0.5;
          const parts = split ? 2 : 1;
          for (let q = 0; q < parts; q++) {
            const w = (bx1 - bx0) / parts - 0.15;
            boxes.push({ x: bx0 + q * ((bx1 - bx0) / parts) + w / 2, z: (bz0 + bz1) / 2, w, d: bz1 - bz0, h: 0.3 + Math.pow(rng(), 1.6) * 2.6 * Math.max(centre, 0.35) });
          }
        }
        const areas = boxes.map((bx) => bx.w * bx.h * 2 + bx.d * bx.h * 2);
        const sum = areas.reduce((s, a) => s + a, 0);
        let k = 0;
        boxes.forEach((bx, i) => {
          const count = i === boxes.length - 1 ? n - k : Math.round((areas[i]! / sum) * n);
          for (let j = 0; j < count; j++, k++) {
            // windows sit on a grid of floors
            const floor = Math.floor(rng() * Math.max(1, bx.h / 0.16));
            const wy = y + 0.12 + floor * 0.16;
            const face = rng();
            let wx: number, wz: number;
            if (face < 0.5) {
              wx = bx.x + (Math.round((rng() - 0.5) * bx.w * 8) / 8);
              wz = bx.z + (face < 0.25 ? bx.d / 2 : -bx.d / 2);
            } else {
              wz = bx.z + (Math.round((rng() - 0.5) * bx.d * 8) / 8);
              wx = bx.x + (face < 0.75 ? bx.w / 2 : -bx.w / 2);
            }
            const lit = rng() < 0.55;
            const c = lit ? (rng() < 0.7 ? COL.warm : "#BFD8FF") : "#3A4566";
            b.still(wx, Math.min(wy, y + bx.h), wz, rgb(c, lit ? 0.5 + rng() * 0.6 : 0.12), 0.05);
          }
        });
      },
    },
    {
      // Street lamps: sodium points along every street.
      weight: 0.07,
      emit: (b, n, rng) => {
        const s = makeSampler(grid.map((g) => [...g.a, ...g.b]));
        const p = [0, 0, 0, 0, 0, 0];
        const count = Math.floor(s.total / 0.7);
        for (let k = 0; k < n; k++) {
          const lamp = k % count;
          s.at((lamp + 0.5) / count, p);
          b.still(p[0]! + (rng() - 0.5) * 0.05, y + 0.08 + rng() * 0.03, p[2]! + (rng() - 0.5) * 0.05, rgb(COL.sodium, 0.22), 0.07);
        }
      },
    },
    {
      // Traffic along the grid in both directions.
      weight: 0.16,
      emit: (b, n, rng) => {
        const half = Math.floor(n / 2);
        segmentsFlow(grid.map((g) => ({ a: lift(g.a, 0.04), b: lift(g.b, 0.04) })), { color: COL.head, bright: 0.5, size: 0.05, speed: 2.4, thick: 0.08 })(b, half, rng);
        segmentsFlow(grid.map((g) => ({ a: lift(g.a, 0.04), b: lift(g.b, 0.04) })), { color: COL.tail, bright: 0.5, size: 0.05, speed: 2.1, thick: 0.08, reverse: true })(b, n - half, rng);
      },
    },
    {
      // The fast, direct route: cuts straight across, through the stretch the model flags.
      weight: 0.12,
      emit: (() => {
        const at = (t: number): Col3 => [LUMOS_A[0] + (LUMOS_B[0] - LUMOS_A[0]) * t, 0.16, LUMOS_A[2] + (LUMOS_B[2] - LUMOS_A[2]) * t];
        // Split into three so the middle stretch, the one the model flags, can be red.
        return segmentsFlow(
          [{ a: at(0), b: at(0.36) }, { a: at(0.36), b: at(0.68) }, { a: at(0.68), b: at(1) }],
          { color: (i) => (i === 1 ? rgb(COL.tail, 2.6) : rgb(COL.head, 0.6)), bright: 2.2, size: 0.07, speed: 2.6, thick: 0.05 },
        );
      })(),
    },
    { weight: 0.2, emit: segmentsFlow(rec.map((s) => ({ a: lift(s.a, 0.14), b: lift(s.b, 0.14) })), { color: COL.amber, bright: 4.2, size: 0.09, speed: 2.4, thick: 0.06 }) },
    {
      // Start and destination markers: rings on the ground, a beam at the destination.
      weight: 0.08,
      emit: (b, n, rng) => {
        const ringN = Math.floor(n * 0.55);
        for (let k = 0; k < ringN; k++) {
          const atB = k % 2 === 1;
          const p = atB ? LUMOS_B : LUMOS_A;
          b.orbit(p[0], 0.1, p[2], (atB ? 0.62 : 0.5) + (rng() - 0.5) * 0.03, rng() * Math.PI * 2, 0.9, Math.PI / 2, 0, rgb(atB ? COL.amber : COL.white, 0.35), 0.06);
        }
        for (let k = ringN; k < n; k++) {
          const x = LUMOS_B[0] + (rng() - 0.5) * 0.08, z = LUMOS_B[2] + (rng() - 0.5) * 0.08;
          b.flow(x, 0.1, z, x, 3.2, z, 0.35, rng(), rgb(COL.amber, 0.22), 0.07);
        }
      },
    },
  ];
}

// SyncSpec: two editors, one document. Formations A (diverged) and B (converged)
// share the same group order so particles carry each edit across.
const DOC = { dx: 4.25, w: 5.6, h: 5.2, y: 3.0, lines: 10 };
const BASE_SLOTS = [0, 1, 2, 4, 6, 9];
const TEAL_SLOTS = [3, 7];
const MAG_SLOTS = [5, 8];
function docLine(slot: number, side: -1 | 1, seed: number): Polyline[] {
  const rng = mulberry32(seed * 31 + slot * 7);
  const x0 = X.sync + side * DOC.dx - DOC.w / 2 + 0.45;
  const y = DOC.y + DOC.h / 2 - 0.75 - slot * 0.42;
  const indent = [0, 1, 1, 2, 2, 1, 2, 2, 1, 0][slot]! * 0.38;
  const out: Polyline[] = [];
  let x = x0 + indent;
  const tokens = 2 + Math.floor(rng() * 3);
  for (let t = 0; t < tokens && x < x0 + DOC.w - 1.2; t++) {
    const len = 0.3 + rng() * 1.0;
    out.push([x, y, 0, Math.min(x + len, x0 + DOC.w - 0.9), y, 0]);
    x += len + 0.18;
  }
  return out;
}
function docSlots(slots: number[], side: -1 | 1) {
  return slots.flatMap((s) => docLine(s, side, 3));
}
function syncGroups(merged: boolean): Group[] {
  const frame = (side: -1 | 1): Polyline[] => {
    const cx = X.sync + side * DOC.dx;
    return [
      rect(cx, DOC.y, DOC.w, DOC.h, 0, 0.22),
      [cx - DOC.w / 2 + 0.1, DOC.y + DOC.h / 2 - 0.42, 0, cx + DOC.w / 2 - 0.1, DOC.y + DOC.h / 2 - 0.42, 0],
      ...[0, 1, 2].map((i) => circle(cx - DOC.w / 2 + 0.32 + i * 0.22, DOC.y + DOC.h / 2 - 0.22, 0.05, 0, 0, Math.PI * 2, 10)),
    ];
  };
  const caret = (side: -1 | 1, slot: number): Polyline => {
    const lines = docLine(slot, side, 3);
    const last = lines[lines.length - 1]!;
    const x = last[3]! + 0.12, y = last[4]!;
    return [x, y - 0.17, 0.02, x, y + 0.17, 0.02];
  };
  const title = layoutText("SyncSpec", { font: "sans", size: 0.7, x: X.sync - DOC.dx - DOC.w / 2, y: DOC.y + DOC.h / 2 + 0.75, align: "left", tracking: 0.04 });
  const lineOpts = (c: string, br = 3.2) => ({ color: c, bright: br, size: 0.05, thick: 0.03, crawl: 0.08, speed: 0.4 });
  const gapA: Col3 = [X.sync - DOC.dx + DOC.w / 2 + 0.1, DOC.y + 0.25, 0];
  const gapB: Col3 = [X.sync + DOC.dx - DOC.w / 2 - 0.1, DOC.y + 0.25, 0];
  const gapA2: Col3 = [gapA[0], DOC.y - 0.25, 0];
  const gapB2: Col3 = [gapB[0], DOC.y - 0.25, 0];
  const inFlight = (from: Col3, to: Col3, color: string) =>
    segmentsFlow([{ a: from, b: to }], { color, bright: 3, size: 0.06, speed: 1.6, thick: 0.08 });
  return [
    { weight: 0.04, title: true, emit: strokes(title.lines, { color: COL.white, bright: 2.6, size: 0.045, thick: 0.02 }) },
    { weight: 0.08, emit: strokes([...frame(-1), ...frame(1)], { color: COL.slate, bright: 0.9, size: 0.035, thick: 0.01, crawl: 0.2, speed: 0.2 }) },
    { weight: 0.15, emit: strokes(docSlots(BASE_SLOTS, -1), lineOpts(COL.head, 2.6)) },
    { weight: 0.15, emit: strokes(docSlots(BASE_SLOTS, 1), lineOpts(COL.head, 2.6)) },
    { weight: 0.09, emit: strokes(docSlots(TEAL_SLOTS, -1), lineOpts(COL.teal, 4.2)) },
    { weight: 0.09, emit: merged ? strokes(docSlots(TEAL_SLOTS, 1), lineOpts(COL.teal, 4.2)) : inFlight(gapA, gapB, COL.teal) },
    { weight: 0.09, emit: strokes(docSlots(MAG_SLOTS, 1), lineOpts(COL.magenta, 4.2)) },
    { weight: 0.09, emit: merged ? strokes(docSlots(MAG_SLOTS, -1), lineOpts(COL.magenta, 4.2)) : inFlight(gapB2, gapA2, COL.magenta) },
    { weight: 0.03, emit: strokes([caret(-1, 7)], { color: COL.teal, bright: 3.5, size: 0.05, thick: 0.02, crawl: 0.05 }) },
    { weight: 0.03, emit: strokes([caret(1, 8)], { color: COL.magenta, bright: 3.5, size: 0.05, thick: 0.02, crawl: 0.05 }) },
    {
      // The connection between the two copies. Brighter once both match.
      weight: 0.06,
      emit: segmentsFlow(
        [
          { a: [gapA[0], DOC.y, 0], b: [gapB[0], DOC.y, 0] },
          { a: [gapB[0], DOC.y - 0.06, 0], b: [gapA[0], DOC.y - 0.06, 0] },
        ],
        { color: merged ? COL.white : COL.slate, bright: merged ? 1.4 : 0.6, size: 0.04, speed: 1.2, thick: 0.03 },
      ),
    },
    {
      // When both copies match, a glow settles over them.
      weight: 0.1,
      emit: (b, n, rng) => {
        for (let k = 0; k < n; k++) {
          const side = k % 2 ? 1 : -1;
          const x = X.sync + side * DOC.dx + (rng() - 0.5) * DOC.w * 0.95;
          const yy = DOC.y + (rng() - 0.5) * DOC.h * 0.95;
          const z = -0.3 - rng() * 0.6;
          b.flow(x, yy, z, x, yy + 0.25, z, 0.1, rng(), rgb(merged ? COL.violet : COL.slate, merged ? 0.08 : 0.03), 0.06);
        }
      },
    },
  ];
}

// Experience: star trails. Four rings for four roles, newest outermost.
export const ROLE_RINGS = [
  { label: "Solutionz Security, 2023", r: 5, color: COL.violet },
  { label: "iVue, 2023 to 2024", r: 8, color: COL.teal },
  { label: "UPS, 2025", r: 11, color: "#FFD37A" },
  { label: "IBM, since 2026", r: 14, color: COL.amber },
];
function arcText(text: string, r: number, centreAngle: number, size: number): Polyline[] {
  const t = layoutText(text, { font: "sans", size, align: "center", tracking: 0.08 });
  const [px, py, pz] = STAR_POLE;
  return t.lines.map((pl) => {
    const out: number[] = [];
    for (let i = 0; i < pl.length; i += 3) {
      const a = centreAngle - pl[i]! / r;
      const rr = r + 0.35 + pl[i + 1]!;
      out.push(px + Math.cos(a) * rr, py + Math.sin(a) * rr, pz + 0.2);
    }
    return out;
  });
}
function starsGroups(): Group[] {
  const [px, py, pz] = STAR_POLE;
  return [
    {
      weight: 0.62,
      emit: (b, n, rng) => {
        // Each star leaves an arc; all arcs share the same angular length, as in one exposure.
        const span = 0.95;
        const stars: { r: number; a: number; bright: number; col: string; count: number }[] = [];
        const want = 2600;
        let total = 0;
        for (let s = 0; s < want; s++) {
          const r = 0.4 + Math.sqrt(rng()) * 38;
          const bright = Math.pow(rng(), 3) * 1.4 + 0.1;
          const col = rng() < 0.12 ? "#FFD6A0" : rng() < 0.2 ? "#FFFFFF" : COL.star;
          const w = r * span * (0.4 + bright);
          stars.push({ r, a: rng() * Math.PI * 2, bright, col, count: w });
          total += w;
        }
        let k = 0;
        stars.forEach((s, si) => {
          const count = si === stars.length - 1 ? n - k : Math.round((s.count / total) * n);
          const I = lineIntensity(s.bright * 1.4, count, s.r * span, 0.045);
          for (let j = 0; j < count; j++, k++) {
            const t = j / Math.max(count - 1, 1);
            const taper = 0.35 + 0.65 * Math.sin(t * Math.PI) ** 0.4;
            // The tilt carries t (where along its arc this particle is) for star stacking; 1e-4 rad is invisible.
            b.orbit(px, py, pz, s.r, s.a + t * span, 0.035, t * 1e-4, 0, rgb(s.col, I * taper), 0.045);
          }
        });
      },
    },
    {
      weight: 0.18,
      emit: (b, n, rng) => {
        const per = Math.floor(n / ROLE_RINGS.length);
        ROLE_RINGS.forEach((ring, ri) => {
          const count = ri === ROLE_RINGS.length - 1 ? n - per * ri : per;
          const I = lineIntensity(2.4, count, ring.r * Math.PI * 2, 0.05);
          // The yaw carries the ring's number ((ri + 1) / 1000 rad, invisible) so the shader can brighten one role.
          for (let j = 0; j < count; j++) b.orbit(px, py, pz + 0.1, ring.r + (rng() - 0.5) * 0.04, (j / count) * Math.PI * 2, 0.035, 0, (ri + 1) * 1e-3, rgb(ring.color, I), 0.05);
        });
      },
    },
    { weight: 0.2, emit: strokes(ROLE_RINGS.flatMap((ring) => arcText(ring.label, ring.r, Math.PI / 2, 0.42)), { color: COL.white, bright: 2.2, size: 0.05, thick: 0.02, crawl: 0.06 }) },
  ];
}

// More work: a contact sheet of four smaller exposures on two strips of film.
export const SHEET_ITEMS = ["EcoShip", "Trace AI", "Tide", "CodeWall"] as const;
/** Motif per item, in SHEET_ITEMS order (see motif()). */
const SHEET_MOTIF = [3, 5, 2, 4];
const FRAME = { w: 3.4, h: 2.3, gx: 0.42, gy: 0.9 };
const COLS = 2;
export const SHEET_FRAME = FRAME;
export function sheetFrameCentre(i: number): [number, number] {
  const col = i % COLS, row = Math.floor(i / COLS);
  return [X.sheet + (col - (COLS - 1) / 2) * (FRAME.w + FRAME.gx), 3.0 + (row === 0 ? 1 : -1) * (FRAME.h + FRAME.gy) * 0.5];
}
function motif(i: number, cx: number, cy: number): Polyline[] {
  const y = cy + 0.25;
  switch (i) {
    case 0: {
      // Syllabi.dev: a calendar month, two deadlines marked
      const out: Polyline[] = [];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) out.push(rect(cx - 0.95 + c * 0.38, y + 0.35 - r * 0.36, 0.26, 0.24));
      out.push(circle(cx - 0.95 + 4 * 0.38, y + 0.35 - 0.36, 0.2), circle(cx - 0.95 + 1 * 0.38, y + 0.35 - 0.72, 0.2));
      return out;
    }
    case 1:
      // MedX: a capsule and a cross
      return [rect(cx - 0.35, y, 1.3, 0.46, 0, 0.22), [cx - 0.35, y - 0.23, 0, cx - 0.35, y + 0.23, 0], [cx + 0.75, y - 0.3, 0, cx + 0.75, y + 0.3, 0], [cx + 0.45, y, 0, cx + 1.05, y, 0]];
    case 2: {
      // Tide: two waves
      const w = (dy: number, ph: number) => Array.from({ length: 41 }, (_, k) => [cx - 1.2 + k * 0.06, y + dy + Math.sin(k * 0.32 + ph) * 0.16, 0]).flat();
      return [w(0.22, 0), w(-0.18, 1.4)];
    }
    case 3: {
      // EcoShip: a route between two points and a leaf
      const route = Array.from({ length: 31 }, (_, k) => [cx - 1.2 + k * 0.06, y - 0.2 + Math.sin(k * 0.2) * 0.25, 0]).flat();
      return [route, circle(cx - 1.2, y - 0.2, 0.08), circle(cx + 0.85, y + 0.1, 0.32, 0, Math.PI * 0.25, Math.PI * 1.25, 16), circle(cx + 0.4, y + 0.55, 0.32, 0, Math.PI * 1.25, Math.PI * 2.25, 16)];
    }
    case 4: {
      // CodeWall: braces in front of a brick wall
      const out: Polyline[] = [];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out.push(rect(cx - 0.9 + c * 0.6 + (r % 2) * 0.3, y + 0.35 - r * 0.3, 0.54, 0.24));
      return out;
    }
    default: {
      // Trace AI: a pose skeleton
      const j: Record<string, [number, number]> = { h: [0, 0.62], n: [0, 0.4], hp: [0, -0.05], le: [-0.32, 0.25], lh: [-0.5, 0.5], re: [0.3, 0.2], rh: [0.55, 0.05], lk: [-0.2, -0.35], lf: [-0.25, -0.62], rk: [0.22, -0.32], rf: [0.42, -0.55] };
      const P = (k: string) => [cx + j[k]![0], y + j[k]![1], 0];
      const bones: [string, string][] = [["n", "hp"], ["n", "le"], ["le", "lh"], ["n", "re"], ["re", "rh"], ["hp", "lk"], ["lk", "lf"], ["hp", "rk"], ["rk", "rf"]];
      return [circle(cx, y + 0.66, 0.12), ...bones.map(([a, b]) => [...P(a), ...P(b)]), ...Object.keys(j).filter((k) => k !== "h").map((k) => circle(cx + j[k]![0], y + j[k]![1], 0.04, 0, 0, Math.PI * 2, 8))];
    }
  }
}
function sheetGroups(): Group[] {
  const film: Polyline[] = [];
  for (let row = 0; row < 2; row++) {
    const cy = 3.0 + (row === 0 ? 1 : -1) * (FRAME.h + FRAME.gy) * 0.5;
    const w = COLS * FRAME.w + (COLS - 1) * FRAME.gx + 0.6;
    film.push(rect(X.sheet, cy, w, FRAME.h + 0.7, 0, 0.05));
    for (let s = 0; s < 16; s++) {
      const sx = X.sheet - w / 2 + 0.3 + s * ((w - 0.6) / 15);
      film.push(rect(sx, cy + FRAME.h / 2 + 0.18, 0.15, 0.13, 0, 0.03), rect(sx, cy - FRAME.h / 2 - 0.18, 0.15, 0.13, 0, 0.03));
    }
  }
  const frames: Polyline[] = [];
  const motifs: Polyline[] = [];
  const titles: Polyline[] = [];
  SHEET_ITEMS.forEach((t, i) => {
    const [cx, cy] = sheetFrameCentre(i);
    frames.push(rect(cx, cy, FRAME.w, FRAME.h, 0, 0.06));
    motifs.push(...motif(SHEET_MOTIF[i]!, cx, cy));
    titles.push(...layoutText(t, { font: "sans", size: 0.27, x: cx - FRAME.w / 2 + 0.25, y: cy - FRAME.h / 2 + 0.28, align: "left", tracking: 0.06 }).lines);
  });
  return [
    { weight: 0.16, emit: strokes(film, { color: "#D88A4A", bright: 0.8, size: 0.035, thick: 0.01, crawl: 0.1, speed: 0.3 }) },
    { weight: 0.14, emit: strokes(frames, { color: COL.amber, bright: 1.2, size: 0.035, thick: 0.01, crawl: 0.2, speed: 0.3 }) },
    { weight: 0.36, emit: strokes(motifs, { color: COL.mint, bright: 2.6, size: 0.04, thick: 0.015, crawl: 0.08 }) },
    { weight: 0.24, emit: strokes(titles, { color: COL.white, bright: 2.4, size: 0.035, thick: 0.012, crawl: 0.05 }) },
    {
      weight: 0.03,
      emit: (b, n, rng) => {
        for (let k = 0; k < n; k++) {
          const [cx, cy] = sheetFrameCentre(k % 6);
          const x = cx + (rng() - 0.5) * FRAME.w, y = cy + (rng() - 0.5) * FRAME.h, z = -0.2 - rng() * 0.5;
          b.flow(x, y, z, x + 0.2, y, z, 0.06, rng(), rgb(COL.amber, 0.04), 0.07);
        }
      },
    },
  ];
}

// Contact: a hello written by hand.
function helloGroups(): Group[] {
  // Just the words, written in light, with the same finishing flourish as the name in the hero.
  const cx = X.hello - 0.6;
  const word = layoutText("Say hello", { font: "script", size: 0.95, x: cx, y: 2.55, align: "center" });
  const swoosh: Polyline = [];
  for (let i = 0; i <= 70; i++) {
    const t = i / 70;
    swoosh.push(cx - 3.6 + t * 7.4, 1.95 + Math.sin(t * Math.PI) * -0.18 + t * 0.24, 0.1 + Math.sin(t * 6) * 0.05);
  }
  return [
    { weight: 0.62, emit: strokes(word.lines, { color: COL.warm, bright: 3.2, size: 0.05, thick: 0.03, crawl: 0.15, speed: 0.7 }) },
    { weight: 0.12, emit: strokes([swoosh], { color: COL.amber, bright: 2.4, size: 0.05, thick: 0.02, crawl: 0.3, speed: 0.8 }) },
    {
      // A little faint dust hanging in the air around it.
      weight: 0.26,
      emit: (b, n, rng) => {
        for (let k = 0; k < n; k++) {
          const x = cx - 6 + rng() * 12, y = 0.4 + rng() * 5, z = -1 - rng() * 3;
          b.flow(x, y, z, x, y + 0.5, z, 0.04, rng(), rgb(COL.amber, 0.03 + rng() * 0.05), 0.04);
        }
      },
    },
  ];
}

/** A case-study plate: the project's motif drawn large in light, inside a frame. */
function caseGroups(slug: string, title: string): Group[] {
  const idx = Math.max(0, ["syllabi", "medx"].indexOf(slug));
  const scale = 2.7;
  const mot = motif(idx, 0, 0).map((pl) => pl.map((v, i) => (i % 3 === 0 ? v * scale : i % 3 === 1 ? (v - 0.25) * scale + 3.4 : v)));
  const t = layoutText(title.toLowerCase(), { font: "sans", size: 0.32, x: -5.7, y: 0.55, align: "left", tracking: 0.12 });
  const frame = [rect(0, 3.2, 12.4, 6.6, 0, 0.1)];
  return [
    { weight: 0.58, emit: strokes(mot, { color: COL.mint, bright: 3, size: 0.05, thick: 0.025, crawl: 0.12 }) },
    { weight: 0.14, title: true, emit: strokes(t.lines, { color: COL.warm, bright: 2.2, size: 0.04, thick: 0.015, crawl: 0.05 }) },
    { weight: 0.22, emit: strokes(frame, { color: COL.amber, bright: 1, size: 0.04, thick: 0.01, crawl: 0.3, speed: 0.25 }) },
    {
      weight: 0.06,
      emit: (b, n, rng) => {
        for (let k = 0; k < n; k++) {
          const x = -6 + rng() * 12, y = 0.3 + rng() * 6, z = -1 - rng() * 3;
          b.flow(x, y, z, x, y + 0.8, z, 0.05, rng(), rgb(COL.amber, 0.04 + rng() * 0.08), 0.04);
        }
      },
    },
  ];
}


// ---------------------------------------------------------------------------
// The résumé print: the page is written in light, then hangs from a line of light.

/** The drying line the print hangs from: a shallow curve of light across the frame. */
export function lineY(x: number) {
  return PRINT_TOP + 0.14 + 0.0065 * x * x;
}
function dryingLine(bright: number) {
  return (b: Builder, n: number, rng: Rng) => {
    const x0 = -20, x1 = 20;
    const I = lineIntensity(bright, n, x1 - x0, 0.04);
    for (let k = 0; k < n; k++) {
      const x = x0 + rng() * (x1 - x0);
      const y = lineY(x) + (rng() - 0.5) * 0.012;
      const x2 = x + 0.5;
      b.flow(x, y, PRINT.cz - 0.02, x2, lineY(x2), PRINT.cz - 0.02, 0.05, rng(), rgb(COL.sodium, I * (0.6 + 0.4 * rng())), 0.04);
    }
  };
}
/** Two clips holding the sheet, drawn as small loops of light. */
function clips() {
  const lines: Polyline[] = [];
  for (const cx of [-PRINT.w / 2 + 0.55, PRINT.w / 2 - 0.55]) lines.push(rect(cx, PRINT_TOP + 0.05, 0.16, 0.5, PRINT.cz + 0.05, 0.05));
  return strokes(lines, { color: COL.warm, bright: 1.6, size: 0.035, thick: 0.01, crawl: 0.03 });
}

function printInkGroups(ink: Float32Array | undefined): Group[] {
  const pairs = ink && ink.length >= 2 ? ink.length / 2 : 0;
  return [
    {
      weight: 0.86,
      emit: (b, n, rng) => {
        const p = [0, 0, 0];
        // Each particle sits on one inked pixel of the page, just in front of the paper.
        const per = (n / Math.max(pairs, 1)) * 1.0;
        const I = Math.min(0.5, 0.9 / Math.max(per, 0.4));
        for (let k = 0; k < n; k++) {
          let u = 0.5, v = 0.5;
          if (pairs) {
            const j = Math.floor(rng() * pairs);
            u = ink![j * 2]! + rng() / PAGE_PT.w;
            v = ink![j * 2 + 1]! + rng() / PAGE_PT.h;
          } else {
            u = rng();
            v = rng();
          }
          pageToWorld(u, v, 0.03, p);
          b.flow(p[0]!, p[1]!, p[2]!, p[0]! + 0.012, p[1]!, p[2]!, 0.4, rng(), rgb(COL.warm, I), 0.016);
        }
      },
    },
    { weight: 0.12, emit: dryingLine(1.3) },
    { weight: 0.02, emit: clips() },
  ];
}

function printRestGroups(): Group[] {
  const halfW = PRINT.w / 2, halfH = PRINT.h / 2;
  return [
    { weight: 0.12, emit: dryingLine(1.3) },
    { weight: 0.02, emit: clips() },
    // Backlight: a frame of light just behind the sheet, so its edges glow.
    { weight: 0.08, emit: strokes([rect(PRINT.cx, PRINT.cy, PRINT.w + 0.12, PRINT.h + 0.12, PRINT.cz - 0.25, 0.04)], { color: COL.amber, bright: 1.1, size: 0.05, thick: 0.04, crawl: 0.25, speed: 0.2 }) },
    // Light-painted circles on the wet ground around the print.
    {
      weight: 0.24,
      emit: (b, n, rng) => {
        const rings = [
          { r: 4.6, col: COL.amber, bright: 1.6, span: 1.7, spin: 0.22 },
          { r: 5.4, col: COL.sodium, bright: 1.0, span: 1.2, spin: -0.16 },
          { r: 6.5, col: COL.teal, bright: 0.55, span: 0.9, spin: 0.1 },
          { r: 3.9, col: COL.warm, bright: 0.9, span: 0.8, spin: -0.3 },
        ];
        const per = Math.floor(n / rings.length);
        rings.forEach((ring, ri) => {
          const count = ri === rings.length - 1 ? n - per * ri : per;
          const arc = ring.span * Math.PI;
          const I = lineIntensity(ring.bright, count, ring.r * arc, 0.05);
          const a0 = rng() * Math.PI * 2;
          for (let j = 0; j < count; j++) {
            const t = j / Math.max(count - 1, 1);
            const taper = 0.25 + 0.75 * Math.sin(t * Math.PI) ** 0.5;
            b.orbit(PRINT.cx, 0.22 + ri * 0.05, PRINT.cz + 0.6, ring.r + (rng() - 0.5) * 0.04, a0 + t * arc, Math.abs(ring.spin), Math.PI / 2, 0, rgb(ring.col, I * taper), 0.05);
          }
        });
      },
    },
    // Dust in the air, catching the light; kept out of the space in front of the page.
    {
      weight: 0.18,
      emit: (b, n, rng) => {
        for (let k = 0; k < n; k++) {
          let x = 0, y = 0, z = 0;
          for (let tries = 0; tries < 8; tries++) {
            x = (rng() - 0.5) * 22;
            y = 0.4 + rng() * 11;
            z = -9 + rng() * 13;
            if (!(Math.abs(x) < halfW + 0.8 && y > PRINT.cy - halfH - 0.6 && y < PRINT_TOP + 0.6 && z > -0.6)) break;
          }
          const warm = rng() < 0.7;
          b.flow(x, y, z, x + (rng() - 0.5) * 0.4, y + 0.5 + rng() * 0.6, z, 0.02 + rng() * 0.03, rng(), rgb(warm ? COL.warm : COL.star, 0.05 + Math.pow(rng(), 4) * 0.5), 0.03 + rng() * 0.03);
        }
      },
    },
    // Star trails above the street, behind everything.
    {
      weight: 0.36,
      emit: (b, n, rng) => {
        const pole: Col3 = [PRINT.cx + 6, 22, -70];
        const span = 0.55;
        const stars: { r: number; a: number; bright: number; col: string; w: number }[] = [];
        let total = 0;
        for (let s = 0; s < 1800; s++) {
          const r = 2 + Math.sqrt(rng()) * 42;
          const bright = Math.pow(rng(), 3) * 1.1 + 0.08;
          const col = rng() < 0.12 ? "#FFD6A0" : COL.star;
          const w = r * span * (0.4 + bright);
          stars.push({ r, a: rng() * Math.PI * 2, bright, col, w });
          total += w;
        }
        let k = 0;
        stars.forEach((s, si) => {
          const count = si === stars.length - 1 ? n - k : Math.round((s.w / total) * n);
          const I = lineIntensity(s.bright, count, s.r * span, 0.05);
          for (let j = 0; j < count; j++, k++) {
            const t = j / Math.max(count - 1, 1);
            b.orbit(pole[0], pole[1], pole[2], s.r, s.a + t * span, 0.02, 0, 0, rgb(s.col, I * (0.35 + 0.65 * Math.sin(t * Math.PI) ** 0.4)), 0.05);
          }
        });
      },
    },
  ];
}

// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Syllabi.dev: a syllabus page; its deadline lines stream across into a semester calendar.

/** Points along a quadratic curve, as straight segments for segmentsFlow. */
function curve(a: Col3, c: Col3, b: Col3, n = 14) {
  const pts: Col3[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, u = 1 - t;
    pts.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1], u * u * a[2] + 2 * u * t * c[2] + t * t * b[2]]);
  }
  return pts.slice(1).map((p, i) => ({ a: pts[i]!, b: p }));
}
export const SYL = { docX: X.syllabi - 3.9, docY: 3.0, docW: 3.0, docH: 3.9, calX: X.syllabi + 0.7, calY: 4.35, cell: 0.62, cols: 7, rows: 5 };
function syllabiGroups(): Group[] {
  const { docX, docY, docW, docH, calX, calY, cell, cols, rows } = SYL;
  const page: Polyline[] = [];
  const x0 = docX - docW / 2, y1 = docY + docH / 2;
  // The page, with a folded corner.
  page.push([x0, docY - docH / 2, 0, x0 + docW, docY - docH / 2, 0, x0 + docW, y1 - 0.45, 0, x0 + docW - 0.45, y1, 0, x0, y1, 0, x0, docY - docH / 2, 0]);
  page.push([x0 + docW - 0.45, y1, 0, x0 + docW - 0.45, y1 - 0.45, 0, x0 + docW, y1 - 0.45, 0]);
  const lines: Polyline[] = [];
  const due: Polyline[] = [];
  const dueAt: Col3[] = [];
  const widths = [2.1, 1.5, 2.3, 1.9, 2.4, 1.2, 2.2, 1.7, 2.3, 1.4];
  // Lines 2, 5, 7 and 9 are deadlines (assignment, quiz, project, exam).
  const deadlines = new Set([2, 5, 7, 9]);
  widths.forEach((w, i) => {
    const y = y1 - 0.75 - i * 0.32;
    const pl = [x0 + 0.3, y, 0, x0 + 0.3 + w * 0.92, y, 0];
    if (deadlines.has(i)) {
      due.push(pl);
      dueAt.push([x0 + 0.3 + w * 0.92 + 0.05, y, 0]);
    } else lines.push(pl);
  });
  const title = layoutText("SYLLABUS", { font: "sans", size: 0.16, x: x0 + 0.3, y: y1 - 0.38, align: "left", tracking: 0.3 });
  // The calendar: a header bar and a grid of days.
  const grid: Polyline[] = [rect(calX + (cols * cell) / 2, calY + 0.32, cols * cell, 0.34, 0, 0.06)];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) grid.push(rect(calX + c * cell + cell / 2, calY - r * cell - 0.05, cell * 0.78, cell * 0.72, 0, 0.05));
  const targets: [number, number][] = [[2, 0], [5, 1], [1, 3], [4, 4]];
  const cellAt = ([c, r]: [number, number]): Col3 => [calX + c * cell + cell / 2, calY - r * cell - 0.05, 0];
  const marks = targets.map((t) => circle(cellAt(t)[0], cellAt(t)[1], 0.2, 0, 0, Math.PI * 2, 18));
  const streams = dueAt.flatMap((a, i) => {
    const b = cellAt(targets[i]!);
    const c: Col3 = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 1.1 + i * 0.25, 0.4];
    return curve(a, c, b);
  });
  const t = layoutText("Syllabi.dev", { font: "sans", size: 0.62, x: x0, y: y1 + 1.15, align: "left", tracking: 0.03 });
  const cap = layoutText("a syllabus becomes a semester", { font: "sans", size: 0.22, x: x0 + 0.04, y: y1 + 0.58, align: "left", tracking: 0.1 });
  return [
    { weight: 0.07, title: true, emit: strokes(t.lines, { color: COL.white, bright: 2.6, size: 0.045, thick: 0.02 }) },
    { weight: 0.035, title: true, emit: strokes(cap.lines, { color: COL.head, bright: 1.4, size: 0.026, thick: 0.01, crawl: 0.04 }) },
    { weight: 0.1, emit: strokes(page, { color: COL.white, bright: 1.6, size: 0.04, thick: 0.012, crawl: 0.1 }) },
    { weight: 0.1, emit: strokes([...lines, ...title.lines], { color: COL.slate, bright: 1.2, size: 0.035, thick: 0.012, crawl: 0.12 }) },
    { weight: 0.08, emit: strokes(due, { color: COL.amber, bright: 2.8, size: 0.045, thick: 0.02, crawl: 0.15 }) },
    { weight: 0.22, emit: segmentsFlow(streams, { color: COL.amber, bright: 2.2, size: 0.04, speed: 2.2, thick: 0.035 }) },
    { weight: 0.18, emit: strokes(grid, { color: "#8C7BFF", bright: 0.9, size: 0.035, thick: 0.01, crawl: 0.15, speed: 0.3 }) },
    { weight: 0.2, emit: strokes(marks, { color: COL.mint, bright: 2.8, size: 0.045, thick: 0.02, crawl: 0.2, speed: 0.8 }) },
  ];
}

// MedX: a phone reads a medicine box's barcode, then a check runs across the medicines taken.
export const MED = { phoneX: X.medx - 3.0, phoneY: 3.0 };
function medxGroups(): Group[] {
  const { phoneX: px, phoneY: py } = MED;
  const phone: Polyline[] = [rect(px, py, 2.2, 4.3, 0, 0.32), rect(px, py + 1.93, 0.62, 0.17, 0, 0.08)];
  // A medicine box with its barcode, seen through the camera.
  const box: Polyline[] = [rect(px, py - 0.2, 1.6, 1.15, 0, 0.05)];
  const bars: Polyline[] = [];
  const widths = [1, 2, 1, 1, 3, 1, 2, 1, 1, 2, 3, 1, 1, 2, 1, 1, 2, 1, 3, 1];
  let bx = px - 0.62;
  widths.forEach((w, i) => {
    if (i % 2 === 0) for (let k = 0; k < w; k++) bars.push([bx + k * 0.018, py - 0.55, 0, bx + k * 0.018, py + 0.05, 0]);
    bx += w * 0.034;
  });
  const capsule = (cx: number, cy: number, rot: number): Polyline[] => {
    const c = Math.cos(rot), s = Math.sin(rot);
    const tr = (pl: Polyline) => pl.map((v, i) => (i % 3 === 0 ? cx + (v - cx) * c - (pl[i + 1]! - cy) * s : i % 3 === 1 ? cy + (pl[i - 1]! - cx) * s + (v - cy) * c : v));
    return [tr(rect(cx, cy, 1.25, 0.46, 0, 0.22)), tr([cx, cy - 0.23, 0, cx, cy + 0.23, 0])];
  };
  const caps: [number, number, number][] = [[X.medx + 1.0, 4.55, 0.3], [X.medx + 3.9, 4.1, -0.25], [X.medx + 2.3, 1.75, 0.1]];
  const pills = caps.flatMap(([x, y, r]) => capsule(x, y, r));
  const at = (i: number): Col3 => [caps[i]![0], caps[i]![1], 0];
  const short = (a: Col3, b: Col3, m = 0.75) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const k = m / d;
    return { a: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0] as Col3, b: [b[0] - (b[0] - a[0]) * k, b[1] - (b[1] - a[1]) * k, 0] as Col3 };
  };
  // One pair is flagged by its label (rose); the others are clear (slate).
  const flagged = [short(at(0), at(1))];
  const clear = [short(at(1), at(2)), short(at(2), at(0))];
  const toCaps = curve([px + 1.15, py + 0.6, 0], [X.medx - 0.4, py + 2.6, 0.3], [caps[0]![0] - 0.7, caps[0]![1], 0]);
  const t = layoutText("MedX", { font: "sans", size: 0.62, x: px - 1.1, y: py + 3.15, align: "left", tracking: 0.03 });
  const cap = layoutText("scan, look up, check", { font: "sans", size: 0.22, x: px - 1.06, y: py + 2.6, align: "left", tracking: 0.1 });
  return [
    { weight: 0.07, title: true, emit: strokes(t.lines, { color: COL.white, bright: 2.6, size: 0.045, thick: 0.02 }) },
    { weight: 0.035, title: true, emit: strokes(cap.lines, { color: COL.head, bright: 1.4, size: 0.026, thick: 0.01, crawl: 0.04 }) },
    { weight: 0.12, emit: strokes(phone, { color: "#9CC9FF", bright: 1.8, size: 0.04, thick: 0.012, crawl: 0.12 }) },
    { weight: 0.07, emit: strokes(box, { color: COL.white, bright: 1.2, size: 0.035, thick: 0.01, crawl: 0.1 }) },
    { weight: 0.12, emit: strokes(bars, { color: COL.white, bright: 2.0, size: 0.03, thick: 0.004, crawl: 0.02 }) },
    {
      // The scanning line sweeps the barcode: every particle on it shares one phase.
      weight: 0.06,
      emit: (b, n) => {
        for (let k = 0; k < n; k++) {
          const x = px - 0.72 + (k / n) * 1.44;
          b.flow(x, py + 0.18, 0.02, x, py - 0.68, 0.02, 0.55, 0, rgb(COL.tail, 0.9), 0.035);
        }
      },
    },
    { weight: 0.12, emit: segmentsFlow(toCaps, { color: COL.teal, bright: 2, size: 0.04, speed: 2.4, thick: 0.03 }) },
    { weight: 0.18, emit: strokes(pills, { color: COL.mint, bright: 2.4, size: 0.045, thick: 0.018, crawl: 0.15 }) },
    { weight: 0.13, emit: segmentsFlow(flagged, { color: COL.tail, bright: 2.6, size: 0.045, speed: 1.6, thick: 0.03 }) },
    { weight: 0.075, emit: segmentsFlow(clear, { color: COL.slate, bright: 0.7, size: 0.035, speed: 0.6, thick: 0.02 }) },
  ];
}

// ---------------------------------------------------------------------------
// About: skills as constellations, beside the star trails.

export interface Constellation {
  label: string;
  /** Centre in the sky plane, relative to STAR_POLE. */
  at: [number, number];
  items: string[];
}
/** Places each skill as a star of its constellation and joins them in order, like a constellation figure. */
export function constellationStars(c: Constellation, seed: number) {
  const rng = mulberry32(seed);
  const n = c.items.length;
  return c.items.map((item, i) => {
    // The first (often the longest-named) star at the top, so no long name runs off the side.
    const a = Math.PI / 2 + (i / n) * Math.PI * 2 + rng() * 0.6;
    const r = (2.2 + rng() * 2.6) * 0.85;
    // In the sky a skill goes by its short name ("Google Cloud", not its services in brackets).
    const label = item.replace(/\s*\(.*\)\s*$/, "");
    return { label, x: c.at[0] + Math.cos(a) * r * 1.1, y: c.at[1] + Math.sin(a) * r * 0.8, bright: 0.7 + rng() * 0.6, left: Math.cos(a) < -0.2 };
  });
}
let skillSky: Constellation[] = [];
/** The About page passes its skill groups in once (lib/engine/plans.ts). */
export function setSkillSky(c: Constellation[]) {
  skillSky = c;
}
function skillsGroups(): Group[] {
  const [px, py, pz] = STAR_POLE;
  const stars = skillSky.map((c, ci) => ({ c, s: constellationStars(c, 40 + ci) }));
  const lines: Polyline[] = [];
  const labels: Polyline[] = [];
  const names: Polyline[] = [];
  // Every name is kept clear of the group titles and of the names placed before it.
  type Box = { x0: number; x1: number; y0: number; y1: number };
  const placed: Box[] = stars.map(({ c }) => {
    const w = c.label.length * 0.62;
    return { x0: c.at[0] - w / 2, x1: c.at[0] + w / 2, y0: c.at[1] + 4.3, y1: c.at[1] + 5.1 };
  });
  const clear = (b: Box) => !placed.some((q) => b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0);
  for (const { c, s } of stars) {
    const pts = s.map((p) => [px + p.x, py + p.y, pz + 0.3] as Col3);
    for (let i = 1; i < pts.length; i++) lines.push([...pts[i - 1]!, ...pts[i]!]);
    s.forEach((p) => {
      // A name that would overlap another moves a line down or up, whichever is free first.
      const w = p.label.length * 0.38;
      const x0 = p.x + (p.left ? -0.45 - w : 0.45);
      const box = (dy: number): Box => ({ x0, x1: x0 + w, y0: p.y - 0.28 + dy, y1: p.y + 0.44 + dy });
      const dy = [0, -0.72, 0.72, -1.44, 1.44].find((d) => clear(box(d))) ?? 0;
      placed.push(box(dy));
      labels.push(...layoutText(p.label, { font: "sans", size: 0.36, x: px + p.x + (p.left ? -0.45 : 0.45), y: py + p.y - 0.15 + dy, z: pz + 0.3, align: p.left ? "right" : "left", tracking: 0.06 }).lines);
    });
    names.push(...layoutText(c.label, { font: "sans", size: 0.62, x: px + c.at[0], y: py + c.at[1] + 4.4, z: pz + 0.3, align: "center", tracking: 0.12 }).lines);
  }
  return [
    // Faint trails behind, so it is the same sky.
    {
      weight: 0.3,
      emit: (b, n, rng) => {
        for (let k = 0; k < n; k++) {
          const r = 0.5 + Math.sqrt(rng()) * 40;
          b.orbit(px, py, pz - 2, r, rng() * Math.PI * 2, 0.035, 0, 0, rgb(rng() < 0.15 ? "#FFD6A0" : COL.star, 0.04 + Math.pow(rng(), 4) * 0.4), 0.045);
        }
      },
    },
    {
      // Each skill is a bright star.
      weight: 0.16,
      emit: (b, n, rng) => {
        const all = stars.flatMap(({ s }) => s);
        if (!all.length) return;
        for (let k = 0; k < n; k++) {
          const p = all[k % all.length]!;
          const rr = Math.pow(rng(), 2) * 0.18;
          const a = rng() * Math.PI * 2;
          b.still(px + p.x + Math.cos(a) * rr, py + p.y + Math.sin(a) * rr, pz + 0.3, rgb(COL.white, (0.6 + p.bright) * 1.4 / Math.max(1, n / all.length / 6)), 0.06);
        }
      },
    },
    { weight: 0.14, emit: strokes(lines, { color: COL.teal, bright: 0.9, size: 0.035, thick: 0.01, crawl: 0.2, speed: 0.25 }) },
    { weight: 0.28, emit: strokes(labels, { color: COL.head, bright: 1.8, size: 0.035, thick: 0.012, crawl: 0.04 }) },
    { weight: 0.12, emit: strokes(names, { color: COL.amber, bright: 2.2, size: 0.045, thick: 0.018, crawl: 0.06 }) },
  ];
}

// 404: one streetlamp, the number, and a lot of light where nothing was meant to be.
function lostGroups(): Group[] {
  const word = layoutText("404", { font: "script", size: 1.5, x: 0, y: 2.4, align: "center" });
  return [
    { weight: 0.4, emit: strokes(word.lines, { color: COL.warm, bright: 3, size: 0.06, thick: 0.035, crawl: 0.15, speed: 0.6 }) },
    { weight: 0.2, emit: orb([3.6, 4.4, -1], 0.55, { color: COL.sodium, bright: 2.4, size: 0.05, rings: 10, spin: 0.3 }) },
    { weight: 0.12, emit: strokes([[3.6, 0, -1, 3.6, 3.85, -1]], { color: "#7a5a3a", bright: 0.6, size: 0.04, thick: 0.02, crawl: 0.05 }) },
    {
      weight: 0.28,
      emit: (b, n, rng) => {
        for (let k = 0; k < n; k++) {
          const x = (rng() - 0.5) * 16, y = 0.3 + rng() * 6, z = -2 - rng() * 6;
          b.flow(x, y, z, x + 0.3, y + 0.4, z, 0.04, rng(), rgb(COL.amber, 0.05 + Math.pow(rng(), 5) * 0.6), 0.05);
        }
      },
    },
  ];
}

const GROUPS: Record<string, () => Group[]> = {
  hero: heroGroups,
  repo: repoGroups,
  lumos: lumosGroups,
  syncA: () => syncGroups(false),
  syncB: () => syncGroups(true),
  stars: starsGroups,
  sheet: sheetGroups,
  hello: helloGroups,
  skills: skillsGroups,
  syllabi: syllabiGroups,
  medx: medxGroups,
  lost: lostGroups,
};
/** SyncSpec's two states keep group order so each edit's particles travel across. */
const UNSORTED = new Set(["syncA", "syncB"]);

export function buildFormation(id: FormationId, side: number, caseTitle?: string, ink?: Float32Array): FormationData {
  const n = side * side;
  const sh = shared(side);
  const main = n - sh.count;
  const b = new Builder(n);
  if (id.endsWith("~plain")) {
    // A case study: the same scene, without its light-drawn title (the page's heading says it).
    const base = id.slice(0, -"~plain".length) as FormationId;
    const b2 = new Builder(n);
    const all = base.startsWith("case:") ? caseGroups(base.slice(5), caseTitle ?? base.slice(5)) : GROUPS[base]!();
    emitGroups(b2, main, all.filter((g) => !g.title), mulberry32(hashString(UNSORTED.has(base) ? "sync" : base)));
    if (!UNSORTED.has(base)) b2.sortByX(main);
    b2.place(sh.data, main);
    return b2.data();
  }
  const groups = id.startsWith("case:")
    ? caseGroups(id.slice(5), caseTitle ?? id.slice(5))
    : id === "printInk"
      ? printInkGroups(ink)
      : id === "printRest"
        ? printRestGroups()
        : GROUPS[id]!();
  emitGroups(b, main, groups, mulberry32(hashString(UNSORTED.has(id) ? "sync" : id)));
  if (!UNSORTED.has(id)) b.sortByX(main);
  b.place(sh.data, main);
  return b.data();
}

function hashString(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

