"use client";

import { useSyncExternalStore } from "react";
import { emit } from "@/lib/ui-events";

/** The header's "Jump to" button for the command menu (⌘K on Mac, Ctrl K elsewhere). */
export default function HeaderTools() {
  const mac = useSyncExternalStore(
    () => () => {},
    () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent),
    () => true,
  );
  return (
    <button type="button" className="header-jump" onClick={() => emit("open-command")} aria-keyshortcuts={mac ? "Meta+K" : "Control+K"}>
      <svg className="header-jump__icon" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="7" cy="7" r="4.6" />
        <path d="M10.4 10.4 14 14" />
      </svg>
      <span className="header-jump__label">Jump to</span>
      <kbd className="header-jump__kbd" aria-hidden="true">
        {mac ? "⌘K" : "Ctrl K"}
      </kbd>
    </button>
  );
}
