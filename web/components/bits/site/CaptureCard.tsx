"use client";

import TiltedCard from "../TiltedCard";
import { useCalm } from "@/lib/use-calm";

/** A screenshot that tilts a little toward the pointer, with a glare across the glass (React Bits TiltedCard). */
export default function CaptureCard({ src, alt, width, height }: { src: string; alt: string; width: number; height: number }) {
  const calm = useCalm();
  return (
    <TiltedCard
      className="capture-tilt"
      style={{ ["--capture-ratio" as string]: `${width} / ${height}` }}
      imageSrc={`${src}-1440.webp`}
      altText={alt}
      containerHeight="auto"
      imageWidth="100%"
      imageHeight="auto"
      rotateAmplitude={calm ? 0 : 5}
      scaleOnHover={calm ? 1 : 1.015}
      showTooltip={false}
      flipOnClick={false}
      parallax={0}
      glare={calm ? 0 : 0.28}
      shadow={0.55}
      radius={12}
      intro={false}
      gyroscope={false}
    />
  );
}
