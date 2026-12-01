import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import Gallery from "@/components/gallery/Gallery";
import { gallery } from "@/content/gallery";

export const metadata: Metadata = pageMeta(
  "/work/",
  "All projects",
  `All ${gallery.length} of Heet Shah's projects side by side: agentic developer tools, AI products, mobile apps and hackathon winners.`,
  "/media/og-exposure.jpg",
  "Light drawings of Heet Shah's projects over wet asphalt at night.",
);

export default function WorkIndex() {
  return (
    <Gallery />
  );
}
