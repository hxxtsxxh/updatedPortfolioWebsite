"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getStatus, live, onStatus } from "@/lib/engine/live";
import { scrollPlan } from "@/lib/engine/print";

/**
 * The print's controls: move between the whole page and reading up close, and
 * open the text version. (The PDF links are plain anchors in the page.)
 */
export default function PrintControls() {
  const status = useSyncExternalStore(onStatus, getStatus, () => "idle" as const);
  const [reading, setReading] = useState(false);
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Follows the viewer's own measurement (set after each scroll), not the raw scroll event.
    const sync = (e: Event) => setReading((e as CustomEvent<boolean>).detail);
    window.addEventListener("print-reading", sync);
    return () => window.removeEventListener("print-reading", sync);
  }, []);

  // The text version is a panel over the print; Escape closes it and focus returns to its button.
  useEffect(() => {
    const panel = document.getElementById("text-version");
    if (!panel) return;
    panel.dataset.open = open ? "1" : "0";
    document.documentElement.dataset.textVersion = open ? "1" : "0";
    if (open) panel.querySelector<HTMLElement>("h2")?.focus();
    const key = (e: KeyboardEvent) => {
      // Tabbing into the panel also shows it (see .print-text:focus-within), so Escape closes either way.
      if (e.key === "Escape" && (open || panel.contains(document.activeElement))) {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    const close = () => {
      setOpen(false);
      toggle.current?.focus();
    };
    const btn = panel.querySelector<HTMLButtonElement>("[data-close]");
    btn?.addEventListener("click", close);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      btn?.removeEventListener("click", close);
    };
  }, [open]);

  if (status === "failed" || status === "idle") return null;
  const go = (read: boolean) => {
    const top = read ? scrollPlan(innerWidth, innerHeight).zoom : 0;
    window.scrollTo({ top, left: 0, behavior: live.calm ? "auto" : "smooth" });
  };
  return (
    <div className="print-controls__gl">
      <button type="button" onClick={() => go(!reading)}>
        {reading ? "See the whole page" : "Read up close"}
      </button>
      <button type="button" ref={toggle} aria-expanded={open} aria-controls="text-version" onClick={() => setOpen((o) => !o)}>
        Text version
      </button>
      <button
        type="button"
        className="print-controls__replay"
        onClick={() => {
          window.scrollTo({ top: 0, left: 0, behavior: "auto" });
          live.replay = true;
        }}
      >
        Replay the exposure
      </button>
    </div>
  );
}
