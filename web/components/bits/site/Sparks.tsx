"use client";

import type { ReactNode } from "react";
import ClickSpark from "../ClickSpark";
import { useCalm } from "@/lib/use-calm";

/** Every click throws a few small warm sparks (React Bits ClickSpark). */
export default function Sparks({ children }: { children: ReactNode }) {
  const calm = useCalm();
  return (
    <ClickSpark
      sparkColor={["#fff3dc", "#ffd59a", "#ffb04a", "#ff7a3d"]}
      sparkCount={10}
      sparkSize={11}
      sparkRadius={28}
      duration={520}
      shape="line"
      gravity={0.6}
      glow={0.7}
      randomness={0.6}
      disabled={calm}
      style={{ height: "auto" }}
    >
      {children}
    </ClickSpark>
  );
}
