"use client";

import { Canvas } from "@react-three/fiber";
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Engine, { type Quality } from "./Engine";
import PrintMesh from "./PrintMesh";
import { detectQuality } from "@/lib/engine/quality";
import { live, readStore, setCalm, setStatus } from "@/lib/engine/live";
import { planFor } from "@/lib/engine/plans";
import { PRINT_TIMELINE, sampleInk } from "@/lib/engine/print";
import { ask, hasWorker } from "@/lib/engine/worker-client";
import { getScene, onScene, type SceneRequest } from "@/lib/engine/stage";
import { startTilt } from "@/lib/engine/tilt";
import { startWeather } from "@/lib/engine/weather";
import { emit } from "@/lib/ui-events";
import Rain from "./Rain";
import SceneClicks from "./SceneClicks";

const INK_SRC = "/assets/resume-print-1700.webp";
const PRINT_END = PRINT_TIMELINE.developStart + PRINT_TIMELINE.developDur;

// @react-three/fiber 9 still creates a THREE.Clock, which three r187 marks deprecated on every page
// load. It's the library's, not ours, and harmless; this one message is dropped, nothing else.
if (typeof window !== "undefined") {
  const warn = console.warn;
  console.warn = (...args: unknown[]) => {
    if (typeof args[0] === "string" && args[0].startsWith("THREE.Clock: This module has been deprecated")) return;
    warn(...args);
  };
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn("[exposure] render failed", err);
    setStatus("failed");
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** AVIF where the browser decodes it (about half the size), WebP otherwise. */
let avif: Promise<boolean> | null = null;
function supportsAvif() {
  avif ??= new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.width > 0);
    img.onerror = () => resolve(false);
    img.src =
      "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAACAAIAAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A=";
  });
  return avif;
}

/** The résumé's ink, read once from the page image (the print's opening writes it in light). */
let inkCache: Promise<Float32Array> | null = null;
function loadInk() {
  if (!inkCache) {
    inkCache = (async () => {
      // Read in the background worker when it can; otherwise decode and read it here.
      const r = hasWorker() ? await ask<{ ink: Float32Array | null }>({ kind: "ink", src: INK_SRC }) : null;
      if (r?.ink) return r.ink;
      const img = new Image();
      img.decoding = "async";
      img.src = INK_SRC;
      await img.decode();
      return sampleInk(img);
    })();
    inkCache.catch(() => (inkCache = null));
  }
  return inkCache;
}
function printSeen() {
  try {
    const seen = sessionStorage.getItem("print-seen") === "1";
    sessionStorage.setItem("print-seen", "1");
    return seen;
  } catch {
    return false;
  }
}

/**
 * The one WebGL stage for the whole site, in the root layout. Pages say which scene
 * they want (lib/engine/stage.ts); the stage keeps running across page changes, so the
 * light is handed from one page's scene to the next instead of starting over.
 */
export default function Stage() {
  const [scene, setScene] = useState<SceneRequest | null>(() => getScene());
  const [quality] = useState<Quality | null>(() => detectQuality());
  const [ink, setInk] = useState<Float32Array | null>(null);
  const [ext, setExt] = useState<"avif" | "webp">("webp");
  useEffect(() => {
    void supportsAvif().then((ok) => ok && setExt("avif"));
  }, []);
  const opening = useRef<string | null>(null);
  useEffect(() => onScene(setScene), []);

  useEffect(() => {
    setStatus(quality ? "loading" : "failed");
    if (new URLSearchParams(location.search).has("debug")) (window as unknown as { __live: typeof live }).__live = live;
  }, [quality]);

  // The résumé needs its ink before its first scene can be built; fetch it when asked for,
  // and otherwise in idle time once the site is up, so the page opens without a wait.
  useEffect(() => {
    if (!quality) return;
    if (scene?.key === "resume") {
      loadInk().then(setInk, () => setStatus("failed"));
      return;
    }
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const id = window.setTimeout(() => (w.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1)))(() => void loadInk().then(setInk, () => {})), 6000);
    return () => window.clearTimeout(id);
  }, [scene, quality]);

  // Only the résumé's scene depends on the ink; other scenes must not be rebuilt when it arrives.
  const planInk = scene?.key === "resume" ? ink : null;
  const plan = useMemo(() => {
    if (!scene || (scene.key === "resume" && !planInk)) return null;
    if (opening.current === null) opening.current = scene.key;
    return planFor(scene.key, scene.caseTitle, planInk ?? undefined, opening.current === scene.key && !live.ready, scene.focus);
  }, [scene, planInk]);
  // Keep showing the last scene while the next one gets ready (or on a page without one).
  const [shown, setShown] = useState(plan);
  if (plan && plan !== shown) {
    // A repeat visit to the résumé (same session) opens on the developed page.
    if (plan.viewer && (!shown || !shown.viewer)) live.skipIntro = printSeen();
    setShown(plan);
  }

  // ---- calm motion, pointer, tilt: once for the whole site
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      const stored = readStore("exposure-calm");
      setCalm(stored === null ? mq.matches : stored === "1");
    };
    apply();
    mq.addEventListener("change", apply);
    startTilt();
    startWeather();

    const move = (e: PointerEvent) => {
      live.pointer.x = (e.clientX / innerWidth) * 2 - 1;
      live.pointer.y = -(e.clientY / innerHeight) * 2 + 1;
      live.pointer.last = performance.now();
      // Touch has no hover: a finger never draws the light wand.
      live.pointer.inside = e.pointerType !== "touch";
    };
    const leave = () => (live.pointer.inside = false);
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      // Any press during the print's opening skips to the developed page.
      if (getScene()?.key === "resume" && live.age < PRINT_END) live.skipIntro = true;
    };
    const up = (e: Event) => {
      if ((e as PointerEvent).pointerType === "touch") live.pointer.inside = false;
    };
    // Typing "lumos" anywhere (outside a text field) lights every scene up for a moment.
    let typed = "";
    const key = (e: KeyboardEvent) => {
      if (getScene()?.key === "resume" && live.age < PRINT_END && !e.metaKey && !e.ctrlKey && !e.altKey) live.skipIntro = true;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, [contenteditable='true']") || e.key.length !== 1) return;
      typed = (typed + e.key.toLowerCase()).slice(-5);
      if (typed === "lumos") {
        live.lumos = performance.now();
        emit("toast", "Lumos");
        typed = "";
      }
    };
    const scroll = () => (live.lastScroll = performance.now());
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("blur", up);
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      mq.removeEventListener("change", apply);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("blur", up);
      window.removeEventListener("keydown", key);
      window.removeEventListener("scroll", scroll);
    };
  }, []);

  // Without a scene (the 404 page) the stage rests out of sight.
  const resting = !scene;

  if (!quality || !shown) return <div className="stage" aria-hidden="true" />;
  const dprMax = shown.viewer ? 2 : quality.side >= 512 ? 1.6 : 1.5;
  return (
    <div className={`stage${scene?.scrim ? " stage--scrim" : ""}${resting ? " stage--resting" : ""}`} aria-hidden="true">
      <Boundary>
        <Canvas
          className="exposure-canvas"
          dpr={[1, dprMax]}
          gl={{ antialias: false, alpha: false, stencil: false, depth: true, powerPreference: "high-performance", preserveDrawingBuffer: false }}
          camera={{ fov: 36, near: 0.1, far: 900, position: shown.poses[0]!.pos }}
          onCreated={({ gl }) => {
            gl.setClearColor("#03050b", 1);
            gl.domElement.addEventListener("webglcontextlost", (e) => {
              e.preventDefault();
              // R3F forces a context loss on purpose when the canvas unmounts; that isn't a failure.
              if (!gl.domElement.isConnected) return;
              setStatus("failed");
            });
          }}
          tabIndex={-1}
        >
          <Engine plan={shown} quality={quality} active={!resting} />
          <PrintMesh src={`/assets/resume-print-${quality.side >= 512 ? 2550 : 1700}.${ext}`} active={!!shown.viewer && !resting} />
          <Rain budget={quality.side} />
          <SceneClicks planKey={shown.key} />
        </Canvas>
      </Boundary>
    </div>
  );
}
