/**
 * Mutable state shared between the DOM (scroll, pointer, buttons) and the
 * WebGL frame loop. Plain object on purpose: read every frame, no re-renders.
 */
export const live = {
  /** Target position along the plan, in formation units (0 … plan.length - 1). */
  progress: 0,
  pointer: { x: 0, y: 0, last: -1e9, inside: false },
  calm: false,
  /** The résumé print's reading position, set from scroll (see lib/engine/print.ts). */
  viewer: { read: 0, along: 0, across: 0 },
  /** Whether the pointer is over the developed print (the wand dims so it doesn't wash out the text). */
  overPrint: 0,
  /** Set by the engine. */
  ready: false,
  /** Seconds into the résumé print's opening (reset each time the print is shown or replayed). */
  age: 0,
  frameMs: 0,
  particles: 0,
  /** Everything stops (the Pause button); the last frame stays on screen. */
  paused: false,
  /** 0…1: how much light is in flight between two scenes right now (drives sound and light shafts). */
  transit: 0,
  /** When the page last scrolled (ms, performance.now()); the engine eases off when nothing moves. */
  lastScroll: -1e9,
  /** The camera panel: indices into CAMERA_STOPS (see lib/engine/camera.ts). */
  camera: { shutter: 1, aperture: 2, iso: 1, nd: 0 },
  /** Device tilt as -1…1 (phones), used like the pointer for parallax. */
  tilt: { x: 0, y: 0, on: false },
  /** Ask the print to write itself again (the Replay button). */
  replay: false,
  /** Skip the print's opening straight to the developed page. */
  skipIntro: false,
  /** The weather over the street, each 0…1 (see lib/engine/weather.ts): rain (and drizzle), snow,
   * fog, cloud cover and thunderstorm; wind is a sideways push, -1 (to the left) … 1 (to the right). */
  rain: 0,
  snow: 0,
  fog: 0,
  cloud: 0,
  storm: 0,
  wind: 0,
  /** When lightning last struck (performance.now()); the sound answers with thunder. */
  bolt: -1e9,
  /** The visitor's local time of day, 0…24 hours (the sky follows it). */
  hour: 22,
  /** "lumos" typed anywhere: every light burns brighter for a few seconds (performance.now() when it started). */
  lumos: -1e9,
  /** Experience rings: which role's ring is brightened (-1 none), and whether the camera has zoomed to it. */
  ring: -1,
  ringZoom: false,
  /** Diving into a contact-sheet frame: the frame's index and when it started. */
  dive: { frame: -1, start: -1e9 },
  /** The 404 page: an overexposed frame that slowly recovers. */
  overexpose: false,
};

export type Live = typeof live;

/** localStorage can throw (blocked storage, private modes); the site works without it. */
export function readStore(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function writeStore(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* not remembered, still applied */
  }
}

/** Calm motion changes (from the OS setting or the button) are announced so every control stays in sync. */
export function setCalm(on: boolean) {
  live.calm = on;
  if (typeof document !== "undefined") document.documentElement.dataset.calm = on ? "1" : "0";
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("calm", { detail: on }));
}

/** Pause stops the frame loop (the last frame stays on screen). */
export function setPaused(on: boolean) {
  live.paused = on;
  if (typeof document !== "undefined") document.documentElement.dataset.paused = on ? "1" : "0";
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("paused", { detail: on }));
}

export type EngineStatus = "idle" | "loading" | "ready" | "failed";

type Listener = (s: EngineStatus) => void;
let status: EngineStatus = "idle";
const listeners = new Set<Listener>();
export function setStatus(s: EngineStatus) {
  status = s;
  if (typeof document !== "undefined") {
    document.documentElement.dataset.gl = s;
  }
  listeners.forEach((l) => l(s));
}
export function getStatus() {
  return status;
}
export function onStatus(l: Listener) {
  listeners.add(l);
  return () => void listeners.delete(l);
}
