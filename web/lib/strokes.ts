import raw from "./strokes.json";

/** Single-stroke glyph data extracted from the EMS SVG fonts (SIL OFL). */
interface Glyph {
  a: number;
  p: number[][];
}
interface Font {
  em: number;
  cap: number;
  glyphs: Record<string, Glyph>;
}
const FONTS = raw as unknown as Record<"script" | "sans", Font>;

export type FontName = keyof typeof FONTS;

/** A polyline in world space, flattened as x,y,z triples. */
export type Polyline = number[];

export interface TextOptions {
  font?: FontName;
  /** Cap height in world units. */
  size: number;
  x?: number;
  y?: number;
  z?: number;
  align?: "left" | "center" | "right";
  /** Extra space between letters, in cap heights. */
  tracking?: number;
  lineHeight?: number;
}

export interface TextLayout {
  lines: Polyline[];
  width: number;
}

/** Measures one line of text in font units. */
function measure(font: Font, text: string, tracking: number) {
  let w = 0;
  for (const ch of text) w += (font.glyphs[ch]?.a ?? font.glyphs[" "]?.a ?? 300) + tracking * font.cap;
  return w - tracking * font.cap;
}

/** Lays out text as world-space polylines on the plane z = opts.z. */
export function layoutText(text: string, opts: TextOptions): TextLayout {
  const font = FONTS[opts.font ?? "sans"];
  const scale = opts.size / font.cap;
  const tracking = opts.tracking ?? 0;
  const lh = (opts.lineHeight ?? 1.9) * opts.size;
  const out: Polyline[] = [];
  let maxW = 0;
  text.split("\n").forEach((line, li) => {
    const w = measure(font, line, tracking) * scale;
    maxW = Math.max(maxW, w);
    const x0 = (opts.x ?? 0) - (opts.align === "left" ? 0 : opts.align === "right" ? w : w / 2);
    const y0 = (opts.y ?? 0) - li * lh;
    let pen = 0;
    for (const ch of line) {
      const g = font.glyphs[ch] ?? font.glyphs[" "];
      if (g) {
        for (const path of g.p) {
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
          for (let i = 0; i < path.length; i += 2) {
            minX = Math.min(minX, path[i]!); maxX = Math.max(maxX, path[i]!);
            minY = Math.min(minY, path[i + 1]!); maxY = Math.max(maxY, path[i + 1]!);
          }
          if (Math.max(maxX - minX, maxY - minY) < font.cap * 0.16) {
            // Engraving fonts draw dots as tiny crosses; in light they read better as a small ring.
            const cx = x0 + (pen + (minX + maxX) / 2) * scale, cy = y0 + ((minY + maxY) / 2) * scale;
            const r = font.cap * 0.045 * scale;
            const ring: number[] = [];
            for (let k = 0; k <= 10; k++) ring.push(cx + Math.cos((k / 10) * Math.PI * 2) * r, cy + Math.sin((k / 10) * Math.PI * 2) * r, opts.z ?? 0);
            out.push(ring);
            continue;
          }
          const pl: number[] = [];
          for (let i = 0; i < path.length; i += 2) {
            pl.push(x0 + (pen + path[i]!) * scale, y0 + path[i + 1]! * scale, opts.z ?? 0);
          }
          if (pl.length >= 6) out.push(pl);
        }
        pen += g.a + tracking * font.cap;
      }
    }
  });
  return { lines: out, width: maxW };
}

/** Total length of a set of polylines. */
export function polylineLength(lines: Polyline[]) {
  let L = 0;
  for (const pl of lines) for (let i = 3; i < pl.length; i += 3) L += Math.hypot(pl[i]! - pl[i - 3]!, pl[i + 1]! - pl[i - 2]!, pl[i + 2]! - pl[i - 1]!);
  return L;
}

/**
 * Samples a point at normalized arclength t ∈ [0, 1) across all polylines,
 * returning the point and a second point `ahead` world units further along the same stroke.
 */
export function makeSampler(lines: Polyline[]) {
  const segs: { a: number; L: number; pl: Polyline; i: number }[] = [];
  let acc = 0;
  for (const pl of lines) {
    for (let i = 3; i < pl.length; i += 3) {
      const L = Math.hypot(pl[i]! - pl[i - 3]!, pl[i + 1]! - pl[i - 2]!, pl[i + 2]! - pl[i - 1]!);
      if (L > 1e-6) {
        segs.push({ a: acc, L, pl, i });
        acc += L;
      }
    }
  }
  const total = acc;
  return {
    total,
    /** Writes [x,y,z, dx,dy,dz] (point, unit tangent) into out. */
    at(t: number, out: number[]) {
      const s = Math.min(Math.max(t, 0), 0.999999) * total;
      let lo = 0;
      let hi = segs.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (segs[mid]!.a <= s) lo = mid;
        else hi = mid - 1;
      }
      const sg = segs[lo]!;
      const u = (s - sg.a) / sg.L;
      const { pl, i } = sg;
      const ax = pl[i - 3]!, ay = pl[i - 2]!, az = pl[i - 1]!;
      const bx = pl[i]!, by = pl[i + 1]!, bz = pl[i + 2]!;
      out[0] = ax + (bx - ax) * u;
      out[1] = ay + (by - ay) * u;
      out[2] = az + (bz - az) * u;
      out[3] = (bx - ax) / sg.L;
      out[4] = (by - ay) / sg.L;
      out[5] = (bz - az) / sg.L;
      return out;
    },
  };
}
