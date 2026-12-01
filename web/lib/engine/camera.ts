/**
 * The camera panel's stops. Each maps to a parameter the engine already has:
 * shutter → streak length, aperture → depth of field, ISO → brightness and grain,
 * ND filter → less light.
 */
export const CAMERA_STOPS = {
  shutter: [
    { label: "1/250 s", streak: 0.3 },
    { label: "1/60 s", streak: 1 },
    { label: "1/15 s", streak: 2.2 },
    { label: "1/4 s", streak: 3.6 },
    { label: "1 s", streak: 5.5 },
  ],
  aperture: [
    { label: "f/1.4", blur: 3.2 },
    { label: "f/2.8", blur: 1.8 },
    { label: "f/5.6", blur: 1 },
    { label: "f/11", blur: 0.45 },
    { label: "f/22", blur: 0.15 },
  ],
  iso: [
    { label: "ISO 100", gain: 0.62, grain: 0.14 },
    { label: "ISO 400", gain: 1, grain: 0.32 },
    { label: "ISO 1600", gain: 1.6, grain: 0.52 },
    { label: "ISO 6400", gain: 2.5, grain: 0.75 },
  ],
  nd: [
    { label: "No ND filter", gain: 1 },
    { label: "ND2", gain: 0.6 },
    { label: "ND4", gain: 0.38 },
    { label: "ND8", gain: 0.24 },
  ],
} as const;

export type CameraKey = keyof typeof CAMERA_STOPS;
export const CAMERA_DEFAULT = { shutter: 1, aperture: 2, iso: 1, nd: 0 };

export function cameraEffect(c: { shutter: number; aperture: number; iso: number; nd: number }) {
  const sh = CAMERA_STOPS.shutter[c.shutter] ?? CAMERA_STOPS.shutter[1];
  const ap = CAMERA_STOPS.aperture[c.aperture] ?? CAMERA_STOPS.aperture[2];
  const iso = CAMERA_STOPS.iso[c.iso] ?? CAMERA_STOPS.iso[1];
  const nd = CAMERA_STOPS.nd[c.nd] ?? CAMERA_STOPS.nd[0];
  return {
    streak: sh.streak,
    blur: ap.blur,
    gain: iso.gain * nd.gain,
    grain: iso.grain,
  };
}

/** Camera panel changes go through here (the engine reads live.camera every frame). */
export function setCameraStop(target: { shutter: number; aperture: number; iso: number; nd: number }, key: CameraKey, v: number) {
  target[key] = v;
  return { ...target };
}
