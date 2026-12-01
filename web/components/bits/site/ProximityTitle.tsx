"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import VariableProximity from "../VariableProximity";
import { useCalm } from "@/lib/use-calm";

const FINE = "(hover: hover) and (pointer: fine)";
/** Whether there's a mouse or trackpad: the effect follows a pointer, so touch screens get plain text. */
function useFinePointer() {
  return useSyncExternalStore(
    (cb) => {
      const mq = matchMedia(FINE);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => matchMedia(FINE).matches,
    () => false,
  );
}

/**
 * A heading whose letters grow heavier and narrower as the pointer comes near (React Bits
 * VariableProximity, on the site's variable font). Screen readers read the plain text. On touch
 * screens and in calm motion it's plain text (the effect measures every letter when it mounts,
 * which costs a full layout on a long page, for nothing without a pointer).
 */
export default function ProximityTitle({ text, as: Tag = "h1", className, id }: { text: string; as?: "h1" | "h2"; className?: string; id?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const calm = useCalm();
  const fine = useFinePointer();
  // The effect measures every letter when it starts (a full layout); start it once the new page has
  // settled, not while it is arriving.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setSettled(true), { timeout: 2500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(() => setSettled(true), 1200);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <Tag ref={ref} className={className} id={id}>
      {calm || !fine || !settled ? (
        text
      ) : (
        <VariableProximity
          label={text}
          containerRef={ref}
          fromFontVariationSettings="'wght' 560, 'wdth' 100"
          toFontVariationSettings="'wght' 700, 'wdth' 78"
          radius={140}
          falloff="gaussian"
        />
      )}
    </Tag>
  );
}
