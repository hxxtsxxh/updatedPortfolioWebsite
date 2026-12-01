"use client";

import type { ReactNode } from "react";
import BorderGlow from "../BorderGlow";

/** A design decision on a case study: the card's edge lights up nearest the pointer (React Bits BorderGlow). */
export default function DecisionCard({ children }: { children: ReactNode }) {
  return (
    <BorderGlow
      className="decision-card"
      backgroundColor="#0a0d16"
      glowColor="35 100 65"
      colors={["#ffb04a", "#ffd59a", "#4fd1c5"]}
      borderRadius={14}
      glowRadius={26}
      glowIntensity={0.9}
      edgeSensitivity={26}
      fillOpacity={0.25}
    >
      {children}
    </BorderGlow>
  );
}
