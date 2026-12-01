/**
 * The one background worker (lib/engine/formation.worker.ts, compiled by scripts/build-worker.mjs).
 * It builds light formations and reads the résumé's ink, so neither ever stalls the page.
 * Callers get a promise; if workers aren't available it resolves to null and they do it themselves.
 */
import { FORMATION_WORKER_URL } from "./worker-url";

let worker: Worker | null | undefined;
let seq = 0;
const waiting = new Map<number, (d: unknown) => void>();

function get() {
  if (worker !== undefined) return worker;
  try {
    const w = new Worker(FORMATION_WORKER_URL, { type: "module" });
    w.onmessage = (e: MessageEvent<{ id: number }>) => {
      const done = waiting.get(e.data.id);
      waiting.delete(e.data.id);
      done?.(e.data);
    };
    w.onerror = () => {
      worker = null;
      waiting.forEach((done) => done(null));
      waiting.clear();
    };
    worker = w;
  } catch {
    worker = null;
  }
  return worker;
}

/** Sends a job; resolves with the worker's reply, or null when there is no worker. */
export function ask<T>(job: Record<string, unknown>, transfer: Transferable[] = []): Promise<T | null> {
  const w = get();
  if (!w) return Promise.resolve(null);
  const id = ++seq;
  return new Promise((resolve) => {
    waiting.set(id, (d) => resolve(d as T | null));
    w.postMessage({ ...job, id }, transfer);
  });
}

export const hasWorker = () => !!get();
