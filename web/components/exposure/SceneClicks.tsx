"use client";

import { useEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import { live } from "@/lib/engine/live";
import { ROLE_RINGS, SHEET_FRAME, SHEET_ITEMS, sheetFrameCentre, STAR_POLE } from "@/lib/engine/formations";
import { moreWork } from "@/content/site";
import { homeIndex } from "@/lib/engine/plans";

const INTERACTIVE = "a, button, input, textarea, select, summary, [role='button'], [data-panel], p, h1, h2, h3, li, dd, dt";

/** Where each contact-sheet frame leads: a case study, or the project's own page. */
function frameTarget(i: number): { href: string; external: boolean } {
  const title = SHEET_ITEMS[i]!;
  const m = moreWork.find((w) => w.title === title);
  return { href: m?.links[0]?.href ?? "/#work", external: !!m?.links[0] };
}

/**
 * Pointer interactions with the scenes themselves:
 * - Experience: hovering a role's star-trail ring brightens it, clicking zooms the camera to it.
 *   (Hovering a role in the page's list does the same; see RingLinks.)
 * - More work: clicking a frame of the contact sheet dives into it, then opens that project's page.
 */
export default function SceneClicks({ planKey }: { planKey: string }) {
  const { camera } = useThree();
  const router = useRouter();
  const tmp = useRef({ ray: new THREE.Raycaster(), ndc: new THREE.Vector2(), hit: new THREE.Vector3() });

  useEffect(() => {
    const showing = (id: "stars" | "sheet") => {
      if (planKey === "about") return id === "stars" && live.progress < 0.5;
      if (planKey !== "home") return false;
      return Math.abs(live.progress - homeIndex(id)) < 0.25;
    };
    const project = (x: number, y: number, z: number) => {
      const t = tmp.current;
      t.ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
      t.ray.setFromCamera(t.ndc, camera);
      const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -z);
      return t.ray.ray.intersectPlane(plane, t.hit);
    };
    const ringAt = (x: number, y: number) => {
      const p = project(x, y, STAR_POLE[2] + 0.1);
      if (!p) return -1;
      const r = Math.hypot(p.x - STAR_POLE[0], p.y - STAR_POLE[1]);
      let best = -1, bd = 0.9;
      ROLE_RINGS.forEach((ring, i) => {
        const d = Math.abs(ring.r - r);
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      return best;
    };
    const frameAt = (x: number, y: number) => {
      const p = project(x, y, 0);
      if (!p) return -1;
      for (let i = 0; i < SHEET_ITEMS.length; i++) {
        const [cx, cy] = sheetFrameCentre(i);
        if (Math.abs(p.x - cx) < SHEET_FRAME.w / 2 && Math.abs(p.y - cy) < SHEET_FRAME.h / 2) return i;
      }
      return -1;
    };
    let hoverRing = -1;
    if (planKey !== "home" && planKey !== "about") return;
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const t = e.target as Element | null;
      const overText = !!t?.closest(INTERACTIVE);
      let cursor = "";
      if (showing("stars") && !overText) {
        const r = ringAt(e.clientX, e.clientY);
        if (r !== hoverRing) {
          hoverRing = r;
          if (!live.ringZoom) live.ring = r;
        }
        if (r >= 0) cursor = "zoom-in";
      } else if (hoverRing !== -1) {
        hoverRing = -1;
        if (!live.ringZoom) live.ring = -1;
      }
      if (showing("sheet") && !overText && frameAt(e.clientX, e.clientY) >= 0) cursor = "pointer";
      document.documentElement.style.cursor = cursor;
    };
    let downAt = { x: 0, y: 0, t: 0 };
    const down = (e: PointerEvent) => (downAt = { x: e.clientX, y: e.clientY, t: performance.now() });
    const click = (e: MouseEvent) => {
      // A click, not the end of a drag.
      if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6 || performance.now() - downAt.t > 450) return;
      const t = e.target as Element | null;
      if (t?.closest(INTERACTIVE)) return;
      if (showing("stars")) {
        const r = ringAt(e.clientX, e.clientY);
        if (r >= 0 && !(live.ringZoom && live.ring === r)) {
          live.ring = r;
          live.ringZoom = true;
        } else live.ringZoom = false;
        return;
      }
      if (showing("sheet")) {
        const f = frameAt(e.clientX, e.clientY);
        if (f < 0) return;
        const target = frameTarget(f);
        live.dive = { frame: f, start: live.calm ? performance.now() - 2000 : performance.now() };
        window.setTimeout(
          () => {
            if (target.external) {
              window.open(target.href, "_blank", "noopener,noreferrer");
              live.dive = { frame: -1, start: -1e9 };
            } else router.push(target.href);
          },
          live.calm ? 0 : 780,
        );
      }
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("click", click);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("click", click);
      live.ring = -1;
      live.ringZoom = false;
      live.dive = { frame: -1, start: -1e9 };
    };
  }, [planKey, camera, router]);

  return null;
}
