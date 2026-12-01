/// <reference lib="webworker" />
/**
 * Builds light formations off the main thread. A formation is a few hundred thousand particle
 * targets and colours; computing one took long enough to stall scrolling and animation for a
 * moment (worst on slower machines), so the engine asks for them here and keeps drawing meanwhile.
 * Colours are converted to half floats here too. It also reads the résumé's ink from its image.
 */
import { DataUtils } from "three";
import { buildFormation, type FormationId } from "./formations";
import { inkFromImage } from "./print";
// Importing the plans sets up the About page's sky (its constellations come from the site content).
import "./plans";

type Job =
  | { id: number; kind: "build"; formation: FormationId; side: number; caseTitle?: string; ink?: Float32Array }
  | { id: number; kind: "ink"; src: string };

const post = (msg: unknown, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(msg, transfer);

self.onmessage = async (e: MessageEvent<Job>) => {
  const job = e.data;
  try {
    if (job.kind === "ink") {
      // Fetched, decoded and read entirely here; the page does nothing.
      if (typeof OffscreenCanvas === "undefined" || typeof createImageBitmap !== "function") return post({ id: job.id, ink: null });
      const blob = await (await fetch(new URL(job.src, self.location.origin))).blob();
      const bitmap = await createImageBitmap(blob);
      const ink = inkFromImage(bitmap, new OffscreenCanvas(1, 1));
      bitmap.close();
      return post({ id: job.id, ink }, [ink.buffer]);
    }
    const f = buildFormation(job.formation, job.side, job.caseTitle, job.ink);
    const half = new Uint16Array(f.c.length);
    for (let i = 0; i < f.c.length; i++) half[i] = DataUtils.toHalfFloat(f.c[i]!);
    const buffers = [...new Set([f.t0.buffer, f.t1.buffer, half.buffer])] as ArrayBuffer[];
    post({ id: job.id, side: job.side, t0: f.t0, t1: f.t1, c: half }, buffers);
  } catch (err) {
    post({ id: job.id, error: String(err), ink: null });
  }
};
