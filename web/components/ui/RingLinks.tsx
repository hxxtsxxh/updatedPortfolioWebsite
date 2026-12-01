"use client";

import { useEffect } from "react";
import { live } from "@/lib/engine/live";

/** Hovering or focusing a role in the text brightens its ring in the star trails. */
export default function RingLinks() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-ring]"));
    const enter = (e: Event) => {
      if (!live.ringZoom) live.ring = Number((e.currentTarget as HTMLElement).dataset.ring);
    };
    const leave = () => {
      if (!live.ringZoom) live.ring = -1;
    };
    els.forEach((el) => {
      el.addEventListener("pointerenter", enter);
      el.addEventListener("pointerleave", leave);
      el.addEventListener("focusin", enter);
      el.addEventListener("focusout", leave);
    });
    return () =>
      els.forEach((el) => {
        el.removeEventListener("pointerenter", enter);
        el.removeEventListener("pointerleave", leave);
        el.removeEventListener("focusin", enter);
        el.removeEventListener("focusout", leave);
      });
  }, []);
  return null;
}
