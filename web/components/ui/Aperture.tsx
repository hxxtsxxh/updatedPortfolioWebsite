"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { getStatus, live, onStatus } from "@/lib/engine/live";

const R = 80;
const BLADES = 6;

/** One iris blade between the opening (radius r) and the rim, twisted like a real diaphragm. */
function blade(i: number, r: number) {
  const a0 = (i / BLADES) * Math.PI * 2, a1 = ((i + 1) / BLADES) * Math.PI * 2;
  const tw = 0.55;
  const p = (a: number, rad: number) => `${(Math.cos(a) * rad).toFixed(2)},${(Math.sin(a) * rad).toFixed(2)}`;
  return `M ${p(a0, r)} L ${p(a1, r)} L ${p(a1 + tw, R)} L ${p(a0 + tw, R)} Z`;
}

/**
 * While the 3D scene loads on first visit, an aperture in the scene's place opens step by
 * step with a real progress readout, then dissolves into the light. It sits behind the
 * text and never blocks it.
 */
export default function Aperture() {
  const status = useSyncExternalStore(onStatus, getStatus, () => "idle" as const);
  const [pct, setPct] = useState(8);
  const [gone, setGone] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (gone || status === "failed") return;
    let done = false;
    const id = window.setInterval(() => {
      // Steps: scripts loaded, the WebGL code loaded, a canvas exists, the simulation is built, first frames drawn.
      const canvas = !!document.querySelector(".stage canvas");
      let target = 18;
      if (status === "loading") target = canvas ? 70 : 42;
      if (status === "ready") target = live.frameMs > 0 ? 100 : 88;
      setPct((p) => {
        const next = Math.min(target, p + Math.max(1, (target - p) * 0.25));
        if (next >= 99.5 && !done) {
          done = true;
          setFading(true);
          window.setTimeout(() => setGone(true), live.calm ? 200 : 1100);
        }
        return next;
      });
    }, 60);
    return () => window.clearInterval(id);
  }, [status, gone]);

  if (gone || status === "failed") return null;
  const open = 4 + (R - 6) * (fading ? 1 : Math.pow(pct / 100, 1.4) * 0.8);
  return (
    <div className={`aperture${fading ? " aperture--open" : ""}`} aria-hidden="true">
      <svg viewBox={`${-R - 4} ${-R - 4} ${2 * R + 8} ${2 * R + 8}`}>
        <circle r={R + 1} className="aperture__rim" />
        {Array.from({ length: BLADES }, (_, i) => (
          <path key={i} d={blade(i, open)} className="aperture__blade" />
        ))}
        <circle r={Math.max(2, open * 0.6)} className="aperture__light" />
      </svg>
      <p>Exposing… {Math.round(pct)}%</p>
    </div>
  );
}
