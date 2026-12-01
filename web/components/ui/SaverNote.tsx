"use client";

import { useSyncExternalStore } from "react";
import { writeStore } from "@/lib/engine/live";

const noop = () => () => {};

/** When the device asks to save data, the site shows a still; this offers the 3D anyway . */
export default function SaverNote() {
  const saver = useSyncExternalStore(noop, () => document.documentElement.dataset.saver === "1", () => false);
  if (!saver) return null;
  return (
    <p className="saver" data-panel>
      Showing a still image to save data.{" "}
      <button
        type="button"
        onClick={() => {
          writeStore("exposure-3d", "1");
          location.reload();
        }}
      >
        Load the 3D scene
      </button>
    </p>
  );
}
