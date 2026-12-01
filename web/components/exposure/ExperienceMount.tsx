"use client";

import { useEffect } from "react";
import { live } from "@/lib/engine/live";
import { scrollPlan } from "@/lib/engine/print";
import { requestScene } from "@/lib/engine/stage";

/** Maps the page's scroll position onto the plan: each [data-plate] section's centre is one formation. */
function useScrollProgress(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const plates = Array.from(document.querySelectorAll<HTMLElement>("[data-plate]"));
      if (!plates.length) return;
      const vh = window.innerHeight;
      const vc = window.scrollY + vh / 2;
      // A section holds its scene for as long as it fills the screen (a point, for one no taller
      // than the screen); the light travels to the next scene while the boundary crosses the screen.
      const anchors = plates.map((el) => {
        const r = el.getBoundingClientRect();
        const top = r.top + window.scrollY;
        const half = Math.min(r.height, vh) / 2;
        return { i: Number(el.dataset.plate), from: top + half, to: top + r.height - half };
      });
      let p = anchors[0]!.i;
      if (vc >= anchors[anchors.length - 1]!.from) p = anchors[anchors.length - 1]!.i;
      else
        for (let k = 0; k < anchors.length; k++) {
          const a = anchors[k]!, b = anchors[k + 1];
          if (vc < a.to || !b) {
            p = a.i;
            break;
          }
          if (vc < b.from) {
            p = a.i + ((vc - a.to) / (b.from - a.to)) * (b.i - a.i);
            break;
          }
        }
      live.progress = p;
      // The current plate is the section under the middle of the screen.
      let current = anchors[0]!.i;
      for (const el of plates) {
        const r = el.getBoundingClientRect();
        if (r.top <= window.innerHeight / 2 && r.bottom > window.innerHeight / 2) current = Number(el.dataset.plate);
      }
      window.dispatchEvent(new CustomEvent("plate", { detail: current }));
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    // Anchor links land where their scene is fully formed: the section's centre, not its top.
    const centreOn = (id: string, smooth: boolean) => {
      const el = document.getElementById(id);
      if (!el || !el.hasAttribute("data-plate")) return false;
      const r = el.getBoundingClientRect();
      // A section taller than the screen (the gallery) lands at its top instead.
      const top = r.height > window.innerHeight ? r.top + window.scrollY : r.top + window.scrollY + r.height / 2 - window.innerHeight / 2;
      // Next door: glide there. Further (the hero to Contact): go at once, and the scene hands its
      // light straight to the new one instead of flying through every scene in between.
      const far = Math.abs(Number(el.dataset.plate) - live.progress) > 1.2;
      window.scrollTo({ top, behavior: smooth && !live.calm && !far ? "smooth" : "instant" });
      return true;
    };
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest("a");
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const url = new URL(a.href, location.href);
      if (url.pathname !== location.pathname || !url.hash) return;
      if (centreOn(url.hash.slice(1), true)) {
        e.preventDefault();
        history.pushState(null, "", url.hash);
        const target = document.getElementById(url.hash.slice(1));
        target?.querySelector<HTMLElement>("h2, h1, p")?.setAttribute("tabindex", "-1");
        target?.querySelector<HTMLElement>("h2, h1, p")?.focus({ preventScroll: true });
      }
    };
    // Capture phase, so this runs before next/link handles the header's "Work" link on the home page.
    document.addEventListener("click", click, true);
    if (location.hash) requestAnimationFrame(() => centreOn(location.hash.slice(1), false));
    measure();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      document.removeEventListener("click", click, true);
      cancelAnimationFrame(raf);
    };
  }, [enabled]);
}

/**
 * The résumé print's scroll: the document is sized so the first stretch of scrolling
 * moves in from the whole page to its top and the rest reads down to the bottom.
 * When the page is wider than the screen up close (phones), sideways swipes, horizontal
 * wheel/trackpad movement and the arrow keys pan along the lines. The document itself is
 * never made wider than the screen: mobile browsers would widen the whole layout to fit it.
 */
function useViewerScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    const spacer = document.querySelector<HTMLElement>("[data-print-scroll]");
    let plan = scrollPlan(innerWidth, innerHeight);
    let across = 0;
    let raf = 0;
    const smooth = (t: number) => t * t * (3 - 2 * t);
    const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
    const measure = () => {
      raf = 0;
      live.viewer.read = smooth(clamp01(scrollY / plan.zoom));
      live.viewer.along = plan.along > 0 ? clamp01((scrollY - plan.zoom) / plan.along) : 0;
      live.viewer.across = plan.across > 0 ? across / plan.across : 0.5;
      const reading = live.viewer.read > 0.5 ? "1" : "0";
      if (root.dataset.reading !== reading) {
        root.dataset.reading = reading;
        window.dispatchEvent(new CustomEvent("print-reading", { detail: reading === "1" }));
      }
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const pan = (dx: number) => {
      if (plan.across <= 0 || live.viewer.read < 0.5) return false;
      across = Math.min(plan.across, Math.max(0, across + dx));
      queue();
      return true;
    };
    const size = () => {
      plan = scrollPlan(innerWidth, innerHeight);
      across = Math.min(across, plan.across);
      if (spacer) spacer.style.height = `${innerHeight + plan.zoom + plan.along}px`;
      measure();
    };
    const wheel = (e: WheelEvent) => {
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      if (Math.abs(dx) > Math.abs(e.deltaY) || e.shiftKey) pan(dx);
    };
    let touch: { id: number; x: number; y: number; axis: "" | "x" | "y" } | null = null;
    const down = (e: PointerEvent) => {
      if (e.pointerType === "touch" && !touch) touch = { id: e.pointerId, x: e.clientX, y: e.clientY, axis: "" };
    };
    const move = (e: PointerEvent) => {
      if (!touch || e.pointerId !== touch.id) return;
      const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
      if (!touch.axis && Math.hypot(dx, dy) > 8) touch.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (touch.axis === "x") {
        pan(-dx);
        touch.x = e.clientX;
      }
    };
    const up = (e: PointerEvent) => {
      if (touch && e.pointerId === touch.id) touch = null;
    };
    const key = (e: KeyboardEvent) => {
      const t = e.target as Element | null;
      if (e.altKey || e.metaKey || e.ctrlKey || t?.closest("input, textarea, select, [contenteditable], #text-version[data-open='1']")) return;
      if (e.key === "ArrowRight" && pan(80)) e.preventDefault();
      if (e.key === "ArrowLeft" && pan(-80)) e.preventDefault();
    };
    root.dataset.print = "1";
    size();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", size);
    window.addEventListener("wheel", wheel, { passive: true });
    window.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", size);
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("keydown", key);
      cancelAnimationFrame(raf);
      if (spacer) spacer.style.height = "";
      delete root.dataset.print;
      delete root.dataset.reading;
      live.viewer.read = live.viewer.along = 0;
      live.viewer.across = 0.5;
    };
  }, [enabled]);
}

/**
 * A page's scene. The WebGL stage itself lives in the root layout (StageMount) and stays up
 * across page changes; each page only says which scene it wants and maps its own scroll.
 * Nothing here loads three.js.
 */
export default function ExperienceMount({ planKey, caseTitle, scroll = false, scrim = false }: { planKey: string; caseTitle?: string; scroll?: boolean; scrim?: boolean }) {
  useEffect(() => {
    if (!scroll) live.progress = 0;
    requestScene({ key: planKey, caseTitle, scrim });
    return () => requestScene(null);
  }, [planKey, caseTitle, scroll, scrim]);
  useScrollProgress(scroll);
  useViewerScroll(planKey === "resume");
  return null;
}
