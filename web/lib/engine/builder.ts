/**
 * CPU-side description of a "formation": where every light particle should be.
 *
 * Each particle is three RGBA texels:
 *  t0 = (p0.xyz, speed)       speed 0 → static at p0
 *                             speed > 0 → flows p0 → p1, cycles per second
 *                             speed < 0 → orbits centre p0, radians per second
 *  t1 = linear: (p1.xyz, phase)   orbit: (radius, startAngle, tilt about X, yaw about Y)
 *  c  = (r, g, b linear HDR intensity, world diameter)
 */

export interface FormationData {
  n: number;
  t0: Float32Array;
  t1: Float32Array;
  c: Float32Array;
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export type Rng = () => number;

/** sRGB hex → linear RGB triple scaled by intensity. */
export function rgb(hex: string, intensity = 1): [number, number, number] {
  const v = parseInt(hex.replace("#", ""), 16);
  const lin = (c: number) => Math.pow(c / 255, 2.2) * intensity;
  return [lin((v >> 16) & 255), lin((v >> 8) & 255), lin(v & 255)];
}

export class Builder {
  readonly t0: Float32Array;
  readonly t1: Float32Array;
  readonly c: Float32Array;
  private i = 0;
  private limit = 0;
  private start = 0;
  constructor(readonly n: number) {
    this.t0 = new Float32Array(n * 4);
    this.t1 = new Float32Array(n * 4);
    this.c = new Float32Array(n * 4);
  }
  get index() {
    return this.i;
  }
  /** Start a group that may write at most `count` particles. */
  begin(count: number) {
    this.limit = Math.min(this.n, this.i + count);
    this.start = this.i;
  }
  /** Pad the current group to its full count by repeating its last particle. */
  end() {
    if (this.i === this.start && this.i < this.limit) this.still(0, -50, 0, [0, 0, 0], 0);
    const last = this.i - 1;
    while (this.i < this.limit) this.copy(last, this.i++);
  }
  private copy(from: number, to: number) {
    for (let k = 0; k < 4; k++) {
      this.t0[to * 4 + k] = this.t0[from * 4 + k]!;
      this.t1[to * 4 + k] = this.t1[from * 4 + k]!;
      this.c[to * 4 + k] = this.c[from * 4 + k]!;
    }
  }
  private write(a: number[], b: number[], col: [number, number, number], size: number) {
    if (this.i >= this.limit) return;
    const o = this.i * 4;
    this.t0.set(a, o);
    this.t1.set(b, o);
    this.c[o] = col[0];
    this.c[o + 1] = col[1];
    this.c[o + 2] = col[2];
    this.c[o + 3] = size;
    this.i++;
  }
  still(x: number, y: number, z: number, col: [number, number, number], size: number) {
    this.write([x, y, z, 0], [x, y, z, 0], col, size);
  }
  flow(
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    cyclesPerSec: number, phase: number,
    col: [number, number, number], size: number,
  ) {
    this.write([x0, y0, z0, Math.max(cyclesPerSec, 1e-4)], [x1, y1, z1, phase], col, size);
  }
  orbit(
    cx: number, cy: number, cz: number,
    radius: number, angle: number, radPerSec: number, tilt: number, yaw: number,
    col: [number, number, number], size: number,
  ) {
    this.write([cx, cy, cz, -Math.max(Math.abs(radPerSec), 1e-4)], [radius, angle, tilt, yaw], col, size);
  }
  /** Copies a prebuilt block (shared layers) into the tail of this formation. */
  place(block: FormationData, at: number) {
    this.t0.set(block.t0, at * 4);
    this.t1.set(block.t1, at * 4);
    this.c.set(block.c, at * 4);
  }
  /**
   * Sorts particles in [0, count) by x so that consecutive formations hand
   * particles over in coherent lanes rather than a random swarm.
   */
  sortByX(count: number) {
    const keys = new Float64Array(count);
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < count; i++) {
      const x = this.t0[i * 4]!;
      if (x < min) min = x;
      if (x > max) max = x;
    }
    const span = max - min || 1;
    for (let i = 0; i < count; i++) {
      const q = Math.floor(((this.t0[i * 4]! - min) / span) * 16_000_000);
      keys[i] = q * 1_048_576 + i;
    }
    keys.sort();
    const t0 = this.t0.slice(0, count * 4);
    const t1 = this.t1.slice(0, count * 4);
    const c = this.c.slice(0, count * 4);
    for (let j = 0; j < count; j++) {
      const i = keys[j]! % 1_048_576;
      this.t0.set(t0.subarray(i * 4, i * 4 + 4), j * 4);
      this.t1.set(t1.subarray(i * 4, i * 4 + 4), j * 4);
      this.c.set(c.subarray(i * 4, i * 4 + 4), j * 4);
    }
  }
  data(): FormationData {
    return { n: this.n, t0: this.t0, t1: this.t1, c: this.c };
  }
}

export interface Group {
  weight: number;
  /** A light-drawn title; left out where the page's own heading already says it (case studies). */
  title?: boolean;
  emit: (b: Builder, count: number, rng: Rng) => void;
}

/** Splits `total` particles across groups in proportion to their weights. */
export function allocate(total: number, groups: Group[]) {
  const sum = groups.reduce((s, g) => s + g.weight, 0);
  const counts = groups.map((g) => Math.floor((g.weight / sum) * total));
  let rest = total - counts.reduce((s, c) => s + c, 0);
  for (let i = 0; rest > 0; i = (i + 1) % counts.length, rest--) counts[i]!++;
  return counts;
}

export function emitGroups(b: Builder, total: number, groups: Group[], rng: Rng) {
  const counts = allocate(total, groups);
  groups.forEach((g, gi) => {
    const count = counts[gi]!;
    if (count <= 0) return;
    b.begin(count);
    g.emit(b, count, rng);
    b.end();
  });
}
