"use client";

import { useEffect, useState } from "react";

export interface PlateLink {
  href: string;
  label: string;
  /** Formation indices this entry covers. */
  from: number;
  to: number;
}

/** The order of the exposures, with the current one marked. */
export default function PlateIndex({ plates }: { plates: PlateLink[] }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const on = (e: Event) => setP((e as CustomEvent<number>).detail);
    window.addEventListener("plate", on);
    return () => window.removeEventListener("plate", on);
  }, []);
  return (
    <nav className={`plates${plates.find((pl) => pl.href === "#work" && Math.round(p) === pl.from) ? " plates--away" : ""}`} aria-label="Exposures on this page">
      <ol>
        {plates.map((pl) => {
          const current = p >= pl.from && p <= pl.to;
          return (
            <li key={pl.href}>
              <a href={pl.href} aria-current={current ? "location" : undefined}>
                <span className="plates__tick" aria-hidden="true" />
                <span className="plates__label">{pl.label}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
