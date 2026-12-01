"use client";

/*
 * ChromaGrid, from React Bits (https://reactbits.dev, MIT + Commons Clause), adapted for this site.
 * The grid stays in black and white; the pointer carries a light that brings colour back to
 * whatever it passes over, like a torch moved across prints on a light table. The pointer
 * tracking, falloff and masks are React Bits' own; the cards are this site's (internal links,
 * any media, any content), and the palette is the site's.
 */
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import "./ChromaGrid.css";

export interface ChromaGridProps {
  children: ReactNode;
  columns?: number;
  minCardWidth?: number;
  gap?: number;
  radius?: number;
  softness?: number;
  damping?: number;
  fadeOut?: number;
  grayscale?: number;
  dim?: number;
  glow?: number;
  borderGlow?: number;
  aspectRatio?: string;
  cardRadius?: number;
  className?: string;
  /** Changes whenever the cards move (a filter), so the light's offsets are measured again. */
  layoutKey?: string;
}

/** The site's night palette in place of React Bits' default dark theme. */
const THEME: Record<string, string> = {
  "--chroma-tile": "linear-gradient(180deg, rgba(22, 26, 38, 0.92) 0%, rgba(10, 12, 20, 0.92) 100%)",
  "--chroma-tile-edge": "rgba(232, 237, 247, 0.08)",
  "--chroma-tile-highlight": "rgba(232, 237, 247, 0.1)",
  "--chroma-tile-shadow": "0 10px 30px -14px rgba(0, 0, 0, 0.9)",
  "--chroma-media-edge": "rgba(232, 237, 247, 0.07)",
  "--chroma-well": "#05070d",
  "--chroma-ink": "#eef1f8",
  "--chroma-muted": "rgba(232, 237, 247, 0.62)",
  "--chroma-hover": "brightness(1.08)",
  "--chroma-press": "brightness(0.9)",
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const falloffStops = (softness: number) => {
  const core = clamp(1 - softness, 0, 0.95);
  const stops = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const u = clamp((t - core) / Math.max(0.0001, 1 - core), 0, 1);
    const alpha = 1 - u * u * u * (u * (u * 6 - 15) + 10);
    stops.push(`rgba(0, 0, 0, ${alpha.toFixed(3)}) ${(t * 100).toFixed(1)}%`);
  }
  return stops.join(", ");
};

export function ChromaGrid({
  children,
  columns = 3,
  minCardWidth = 220,
  gap = 14,
  radius = 280,
  softness = 0.6,
  damping = 0.45,
  fadeOut = 0.6,
  grayscale = 1,
  dim = 0.28,
  glow = 0.5,
  borderGlow = 1,
  aspectRatio = "16 / 10",
  cardRadius = 16,
  className = "",
  layoutKey = "",
}: ChromaGridProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef({ damping, fadeOut });
  const placeRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    settingsRef.current = { damping, fadeOut };
  }, [damping, fadeOut]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const state = { x: 0, y: 0, tx: 0, ty: 0, power: 0, target: 0, primed: false };
    let raf = 0;
    let last = 0;

    const place = () => {
      const box = root.getBoundingClientRect();
      root.querySelectorAll<HTMLElement>("[data-chroma-area]").forEach((node) => {
        const rect = node.getBoundingClientRect();
        node.style.setProperty("--chroma-ox", `${rect.left - box.left}px`);
        node.style.setProperty("--chroma-oy", `${rect.top - box.top}px`);
      });
    };
    placeRef.current = () => {
      if (placed) place();
    };

    const frame = (now: number) => {
      raf = 0;
      const s = settingsRef.current;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const follow = reduce ? 1 : 1 - Math.exp(-dt / Math.max(0.01, s.damping * 0.32));
      state.x += (state.tx - state.x) * follow;
      state.y += (state.ty - state.y) * follow;
      const span = state.target > state.power ? 0.1 : Math.max(0.02, s.fadeOut * 0.35);
      state.power += (state.target - state.power) * (reduce ? 1 : 1 - Math.exp(-dt / span));
      root.style.setProperty("--chroma-x", `${state.x.toFixed(2)}px`);
      root.style.setProperty("--chroma-y", `${state.y.toFixed(2)}px`);
      root.style.setProperty("--chroma-power", state.power.toFixed(4));
      const settled = Math.abs(state.tx - state.x) < 0.1 && Math.abs(state.ty - state.y) < 0.1 && Math.abs(state.target - state.power) < 0.002;
      if (settled) {
        state.power = state.target;
        root.style.setProperty("--chroma-power", state.power.toFixed(4));
        last = 0;
      } else {
        raf = requestAnimationFrame(frame);
      }
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const aim = (x: number, y: number) => {
      const box = root.getBoundingClientRect();
      state.tx = x - box.left;
      state.ty = y - box.top;
      if (!state.primed || state.power < 0.02) {
        state.x = state.tx;
        state.y = state.ty;
        state.primed = true;
      }
      state.target = 1;
      wake();
    };
    const onMove = (event: PointerEvent) => {
      ensurePlaced();
      aim(event.clientX, event.clientY);
    };
    const onLeave = () => {
      state.target = 0;
      wake();
    };
    // Keyboard users get the light too: it moves to the card that has focus.
    const onFocus = (event: FocusEvent) => {
      const card = (event.target as Element | null)?.closest<HTMLElement>(".chroma-card");
      if (!card || !card.matches(":focus-visible")) return;
      ensurePlaced();
      const r = card.getBoundingClientRect();
      aim(r.left + r.width / 2, r.top + r.height * 0.4);
    };
    const onBlur = (event: FocusEvent) => {
      if (!root.contains(event.relatedTarget as Node | null)) onLeave();
    };

    // Offsets are only needed once the light moves; measuring them on mount would force a layout of
    // the whole page while it is arriving. Measure on first use, and again whenever the grid resizes.
    let placed = false;
    const ensurePlaced = () => {
      if (!placed) {
        placed = true;
        place();
      }
    };
    const resizeObserver = new ResizeObserver(() => {
      if (placed) place();
    });
    resizeObserver.observe(root);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerdown", onMove);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointercancel", onLeave);
    root.addEventListener("focusin", onFocus);
    root.addEventListener("focusout", onBlur);

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerdown", onMove);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("pointercancel", onLeave);
      root.removeEventListener("focusin", onFocus);
      root.removeEventListener("focusout", onBlur);
      placeRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    placeRef.current?.();
  }, [layoutKey]);

  const rootStyle = {
    ...THEME,
    "--chroma-cols": Math.max(1, Math.round(columns)),
    "--chroma-min": `${Math.max(80, minCardWidth)}px`,
    "--chroma-gap": `${Math.max(0, gap)}px`,
    "--chroma-r": `${Math.max(20, radius)}px`,
    "--chroma-stops": falloffStops(clamp(softness, 0, 1)),
    "--chroma-gray": clamp(grayscale, 0, 1),
    "--chroma-dim": clamp(dim, 0, 0.9),
    "--chroma-glow": clamp(glow, 0, 1),
    "--chroma-border": clamp(borderGlow, 0, 1),
    "--chroma-fade": `${Math.max(0, fadeOut)}s`,
    "--chroma-ratio": aspectRatio,
    "--chroma-radius": `${Math.max(0, cardRadius)}px`,
  } as CSSProperties;

  return (
    <div ref={rootRef} className={`chroma-grid${className ? ` ${className}` : ""}`} data-reveal="spotlight" style={rootStyle}>
      <div className="chroma-grid-inner">{children}</div>
    </div>
  );
}

/** One card's insides: the media twice (black and white, and the colour the light reveals), then its text. */
export function ChromaCardBody({ media, children }: { media: (decorative: boolean) => ReactNode; children: ReactNode }) {
  return (
    <>
      <span className="chroma-wash" aria-hidden="true" />
      <div className="chroma-media" data-chroma-area="">
        <div className="chroma-layer chroma-mono">{media(false)}</div>
        <div className="chroma-layer chroma-color" aria-hidden="true">
          {media(true)}
        </div>
        <span className="chroma-media-rim" aria-hidden="true" />
      </div>
      <div className="chroma-info">{children}</div>
      <span className="chroma-card-rim" aria-hidden="true" />
      <span className="chroma-card-glow" aria-hidden="true" />
    </>
  );
}
