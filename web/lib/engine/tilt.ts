import { live } from "./live";

/**
 * Phones: tilting the device moves the camera a little, like moving the pointer does on a desktop.
 * iOS asks for permission, and only from a tap, so `askForTilt` is called from the first
 * press of a control (Sound); elsewhere tilt simply starts.
 */
let listening = false;
let base: { b: number; g: number } | null = null;

function onOrientation(e: DeviceOrientationEvent) {
  if (e.beta === null || e.gamma === null) return;
  // Relative to how the phone was held when tilt started, so any comfortable angle is "centre".
  if (!base) base = { b: e.beta, g: e.gamma };
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  live.tilt.x = clamp((e.gamma - base.g) / 25);
  live.tilt.y = clamp(-(e.beta - base.b) / 25);
  live.tilt.on = true;
}

export function startTilt() {
  if (listening || typeof window === "undefined" || !("DeviceOrientationEvent" in window)) return;
  if (!matchMedia("(pointer: coarse)").matches) return;
  const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
  if (typeof D.requestPermission === "function") return; // iOS: wait for askForTilt from a tap
  listening = true;
  window.addEventListener("deviceorientation", onOrientation);
}

export async function askForTilt() {
  if (listening || typeof window === "undefined" || !("DeviceOrientationEvent" in window)) return;
  if (!matchMedia("(pointer: coarse)").matches) return;
  const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
  try {
    if (typeof D.requestPermission === "function" && (await D.requestPermission()) !== "granted") return;
    listening = true;
    window.addEventListener("deviceorientation", onOrientation);
  } catch {
    /* declined or unavailable: the pointer still works */
  }
}

export function stopTilt() {
  if (!listening) return;
  listening = false;
  base = null;
  live.tilt.on = false;
  window.removeEventListener("deviceorientation", onOrientation);
}

/** A short shutter thump on phones that support it (Android). Never in calm mode. */
export function buzz(ms = 12) {
  if (live.calm || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(ms);
  } catch {
    /* ignored */
  }
}
