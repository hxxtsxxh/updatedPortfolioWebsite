"use client";

import { useEffect, useRef, useState } from "react";
import { live } from "@/lib/engine/live";
import { emit, on } from "@/lib/ui-events";
import { runAction } from "./CommandMenu";

const SHORTCUTS: [string, string][] = [
  ["J  or  K", "Next or previous exposure (home page)"],
  ["C", "Camera settings: shutter, aperture, ISO, ND filter"],
  ["P", "Pause or play all motion"],
  ["S", "Sound on or off"],
  ["⌘K, Ctrl K  or  /", "Jump to a project, page or skill"],
  ["?", "This help"],
];

/** Moves to the centre of the next/previous scene on the home page. */
function step(dir: 1 | -1) {
  const plates = Array.from(document.querySelectorAll<HTMLElement>("[data-plate]"));
  if (!plates.length) return;
  const mid = scrollY + innerHeight / 2;
  const centres = plates.map((el) => {
    const r = el.getBoundingClientRect();
    return r.top + scrollY + r.height / 2;
  });
  // The scene nearest the middle of the screen is the current one; go to its neighbour.
  let cur = 0;
  centres.forEach((c, i) => {
    if (Math.abs(c - mid) < Math.abs(centres[cur]! - mid)) cur = i;
  });
  const target = centres[Math.min(centres.length - 1, Math.max(0, cur + dir))];
  if (target === undefined) return;
  window.scrollTo({ top: target - innerHeight / 2, behavior: live.calm ? "auto" : "smooth" });
}

/**
 * Keyboard shortcuts for the whole site, the "?" help dialog that lists them
 * (with how to use the page), and a small toast for confirmations.
 */
export default function Keys() {
  const [help, setHelp] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => on("open-help", () => setHelp(true)), []);
  useEffect(() => {
    let t = 0;
    return on("toast", (msg) => {
      setToast(String(msg));
      window.clearTimeout(t);
      // Long enough to read: about 70 ms a character, never under 2.4 s.
      t = window.setTimeout(() => setToast(null), Math.max(2400, String(msg).length * 70));
    });
  }, []);

  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t?.closest("input, textarea, select, [contenteditable='true'], dialog[open]");
    };
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
      const k = e.key.toLowerCase();
      if (k === "?" || (k === "/" && e.shiftKey)) {
        e.preventDefault();
        setHelp(true);
      } else if (k === "j") step(1);
      else if (k === "k") step(-1);
      else if (k === "p") runAction("pause");
      else if (k === "s") runAction("sound");
      else if (k === "c") emit("open-camera");
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (help && !d.open) d.showModal();
    else if (!help && d.open) d.close();
  }, [help]);

  return (
    <>
      <dialog ref={dialog} className="help" aria-labelledby="help-title" onClose={() => setHelp(false)} onClick={(e) => e.target === dialog.current && setHelp(false)}>
        <div className="help__box">
          <h2 id="help-title">How this works</h2>
          <p>
            The whole site is one night photograph made of light. <strong>Scroll</strong> to develop each exposure; the light follows
            your pointer.
          </p>
          <h3>Keyboard</h3>
          <dl className="help__keys">
            {SHORTCUTS.map(([k, d]) => (
              <div key={k}>
                <dt>
                  <kbd>{k}</kbd>
                </dt>
                <dd>{d}</dd>
              </div>
            ))}
          </dl>
          <p className="help__note">Everything here is also plain text: each project has its own page, and the résumé has a text version.</p>
          <button type="button" onClick={() => setHelp(false)} autoFocus>
            Close
          </button>
        </div>
      </dialog>
      <p className="toast" role="status" aria-live="polite">
        {toast}
      </p>
    </>
  );
}
