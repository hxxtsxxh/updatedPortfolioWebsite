/**
 * The résumé print: one sheet of paper hanging from a line of light.
 * Shared by the formations (where the light writes), the print mesh, the
 * engine's camera and the page's scroll mapping, so they all agree.
 *
 * Units: 1 world unit = 100 PDF points. The page is US Letter (612 × 792 pt).
 */

export const PAGE_PT = { w: 612, h: 792 } as const;

export const PRINT = {
  w: PAGE_PT.w / 100,
  h: PAGE_PT.h / 100,
  /** Centre of the sheet in world space. */
  cx: 0,
  cy: 4.75,
  cz: 0,
  /** The sheet leans back a little, top away from the camera (radians). */
  lean: 0.035,
} as const;

export const PRINT_TOP = PRINT.cy + PRINT.h / 2;

/** The opening, in seconds from when the engine starts. */
export const PRINT_TIMELINE = {
  /** The light writes the page from top to bottom. */
  writeStart: 0.4,
  writeDur: 2.6,
  /** The written light lifts off the page… */
  release: 3.9,
  /** …and the paper develops underneath it, under a red safelight, then the white light comes on. */
  developStart: 4.1,
  developDur: 2.2,
} as const;

/** Height (world y) of the writing sweep at a given age; particles whose target is above it are pulled in. */
export function sweepAt(age: number) {
  const t = Math.min(1, Math.max(0, (age - PRINT_TIMELINE.writeStart) / PRINT_TIMELINE.writeDur));
  return PRINT_TOP + 0.3 - t * (PRINT_TOP + 1.4);
}

export function developAt(age: number) {
  return Math.min(1, Math.max(0, (age - PRINT_TIMELINE.developStart) / PRINT_TIMELINE.developDur));
}

/** A point on the (flat) sheet: u, v in [0, 1] from the top-left corner. Writes x, y, z into out. */
export function pageToWorld(u: number, v: number, lift: number, out: number[]) {
  const lx = (u - 0.5) * PRINT.w;
  const ly = (0.5 - v) * PRINT.h;
  const c = Math.cos(PRINT.lean), s = Math.sin(PRINT.lean);
  // Rotate about X by -lean (top goes back), then lift along the sheet's normal (0, s, c).
  out[0] = PRINT.cx + lx;
  out[1] = PRINT.cy + ly * c + lift * s;
  out[2] = PRINT.cz - ly * s + lift * c;
  return out;
}

/** On narrow screens and tablets (up to 1000 px) the title and buttons sit under the page, so the whole page is framed above them (CSS px). */
export const NARROW_CHROME = { top: 64, bottom: 290 } as const;
/** Short landscape screens (phones on their side) keep the centred framing; there's no room below the page. */
const narrowScreen = (w: number, h = 1000) => w <= 1000 && h >= 560;

/** Screen pixels per PDF point when the whole page is in view. */
export function overviewScale(w: number, h: number) {
  const tall = narrowScreen(w, h) ? (h - NARROW_CHROME.top - NARROW_CHROME.bottom) * 0.97 : h * 0.78;
  return Math.min(tall / PAGE_PT.h, (w * 0.9) / PAGE_PT.w);
}

/** Screen pixels per PDF point when reading up close (9 pt body text lands at 10–16 px). */
export function readScale(w: number, h: number) {
  const fitWidth = (w * 0.94) / PAGE_PT.w;
  if (w < 700) return Math.max(fitWidth, 1.15);
  return Math.max(Math.min(fitWidth, 1.75), overviewScale(w, h) * 1.3);
}

/** Space kept clear at the top (header) and bottom (controls) while reading, in CSS px. */
export const READ_MARGIN = { top: 76, bottom: 110 } as const;

/**
 * The page's scroll geometry in CSS px: the first `zoom` px move the camera from
 * the whole page to the top of it, the next `along` px read down to the bottom,
 * and `across` px of sideways panning (swipe, horizontal wheel, arrow keys) cover the lines when the page is wider than the screen.
 */
export function scrollPlan(w: number, h: number) {
  const s1 = readScale(w, h);
  const zoom = Math.round(h * 0.7);
  const along = Math.max(0, Math.round(PAGE_PT.h * s1 + READ_MARGIN.top + READ_MARGIN.bottom - h));
  const across = Math.max(0, Math.round(PAGE_PT.w * s1 + 24 - w));
  return { zoom, along, across };
}

/** Viewer state, set from scroll; read is 0 (whole page) … 1 (up close). */
export interface ViewerState {
  read: number;
  along: number;
  across: number;
}

/**
 * Where the camera looks on the page, in PDF points from the top-left, and how
 * many screen px each point takes, for a screen of w × h CSS px.
 */
export function viewOf(v: ViewerState, w: number, h: number) {
  const s0 = overviewScale(w, h);
  const s1 = readScale(w, h);
  const s = s0 * Math.pow(s1 / s0, v.read);
  const halfH = h / 2 / s;
  const halfW = w / 2 / s;
  const top = halfH - READ_MARGIN.top / s;
  const bottom = PAGE_PT.h - halfH + READ_MARGIN.bottom / s;
  const y = bottom > top ? top + (bottom - top) * v.along : PAGE_PT.h / 2;
  const spare = Math.max(0, PAGE_PT.w / 2 + 12 / s - halfW);
  const x = PAGE_PT.w / 2 - spare + 2 * spare * v.across;
  // Whole page: centred, or on narrow screens centred in the space above the title and buttons.
  const y0 = PAGE_PT.h / 2 + (narrowScreen(w, h) ? (NARROW_CHROME.bottom - NARROW_CHROME.top) / 2 / s0 : 0);
  return {
    s,
    x: PAGE_PT.w / 2 + (x - PAGE_PT.w / 2) * v.read,
    y: y0 + (y - y0) * v.read,
  };
}

/**
 * Picks the dark (ink) pixels of the rendered page, as u, v pairs in [0, 1].
 * Sampled at one pixel per PDF point, which is plenty for particles.
 */
export function inkFromPixels(px: Uint8ClampedArray, W: number, H: number): Float32Array {
  const out: number[] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const lum = px[(y * W + x) * 4]! / 255;
      // Darker pixels are listed more often, so heavy type gets more light.
      if (lum < 0.62) out.push(x / W, y / H);
      if (lum < 0.25) out.push(x / W, y / H);
    }
  return new Float32Array(out);
}
/** Draws the page onto a white sheet the size of the PDF and reads its pixels (main thread or worker). */
export function inkFromImage(img: CanvasImageSource, canvas: HTMLCanvasElement | OffscreenCanvas): Float32Array {
  const W = PAGE_PT.w, H = PAGE_PT.h;
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, W, H);
  g.drawImage(img, 0, 0, W, H);
  return inkFromPixels(g.getImageData(0, 0, W, H).data, W, H);
}
export function sampleInk(img: CanvasImageSource): Float32Array {
  return inkFromImage(img, document.createElement("canvas"));
}
