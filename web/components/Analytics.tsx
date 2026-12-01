"use client";

import { useEffect } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { live } from "@/lib/engine/live";

import { ANALYTICS_URL } from "@/lib/analytics";

/**
 * Visit counting (see lib/analytics.ts), off by default. When on, it also reports how the 3D
 * scene ran on real devices: the particle budget and the frame rate after ten seconds, as
 * anonymous events like "perf/262k/60fps".
 */

type GC = { count?: (o: { path: string; title?: string; event?: boolean }) => void };

export default function Analytics() {
  const path = usePathname();
  useEffect(() => {
    if (!ANALYTICS_URL) return;
    const id = window.setTimeout(() => {
      const gc = (window as unknown as { goatcounter?: GC }).goatcounter;
      if (!gc?.count) return;
      const budget = live.particles ? `${Math.round(live.particles / 1000)}k` : "no-webgl";
      const fps = live.frameMs ? `${Math.round(1000 / live.frameMs / 5) * 5}fps` : "n/a";
      gc.count({ path: `perf/${budget}/${fps}`, title: "3D performance", event: true });
    }, 10000);
    return () => window.clearTimeout(id);
  }, [path]);
  if (!ANALYTICS_URL) return null;
  return <Script data-goatcounter={ANALYTICS_URL} src="https://gc.zgo.at/count.js" strategy="afterInteractive" />;
}
