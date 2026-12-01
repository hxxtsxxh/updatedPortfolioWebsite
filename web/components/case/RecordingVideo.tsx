"use client";

import { useEffect, useRef } from "react";
import { live } from "@/lib/engine/live";

/**
 * A screen recording that plays (muted, looping) while it's on screen and pauses when it
 * isn't. In calm motion it doesn't start by itself; the controls are always there.
 */
export default function RecordingVideo({ mp4, webm, poster, width, height, alt }: { mp4: string; webm: string; poster: string; width: number; height: number; alt: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting && !live.calm) void v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.4 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <video ref={ref} className="rec" width={width} height={height} poster={poster} muted loop playsInline controls preload="none" aria-label={alt}>
      <source src={webm} type="video/webm" />
      <source src={mp4} type="video/mp4" />
    </video>
  );
}
