"use client";

import { useSyncExternalStore } from "react";

/** Whether calm motion is on (the site's setting, which follows the system's reduced-motion setting). */
export function useCalm() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("calm", cb);
      return () => window.removeEventListener("calm", cb);
    },
    () => document.documentElement.dataset.calm === "1",
    () => false,
  );
}
