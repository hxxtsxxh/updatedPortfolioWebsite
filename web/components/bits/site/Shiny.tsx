"use client";

import ShinyText from "../ShinyText";
import { useCalm } from "@/lib/use-calm";

/** A glint crossing an award line, like light catching a medal (React Bits ShinyText). */
export default function Shiny({ text }: { text: string }) {
  const calm = useCalm();
  return <ShinyText text={text} color="#ffb04a" shineColor="#fff4de" speed={3.2} delay={1.6} disabled={calm} />;
}
