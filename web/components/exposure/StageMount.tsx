"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";
import { setStatus } from "@/lib/engine/live";

const Stage = dynamic(() => import("./Stage"), { ssr: false });

/** If the WebGL code can't load (offline, a blocked chunk), pages fall back to their plain HTML instead of an error screen. */
class LoadBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn("[exposure] could not load", err);
    setStatus("failed");
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** The one persistent WebGL stage, mounted once in the root layout. */
export default function StageMount() {
  return (
    <LoadBoundary>
      <Stage />
    </LoadBoundary>
  );
}
