import type { Art } from "@/content/gallery";

/**
 * Light drawings for the projects that have no screenshot: the same motifs the home page's contact
 * sheet draws in light (a shipping route, a dancer, waves, a wall), as glowing strokes on black.
 * Illustrations only, labelled as such.
 */
const PATHS: Record<Art, { d: string[]; dots?: [number, number][] }> = {
  // A delivery route winding between depots, with a leaf where it ends.
  ecoship: {
    d: [
      "M28 128 C 70 70, 110 150, 150 102 S 214 60, 236 92",
      "M236 92 c 14 -26 40 -32 52 -28 c 2 18 -10 40 -36 46 c -8 2 -14 -6 -16 -18 Z",
      "M244 100 c 10 -10 22 -18 36 -28",
    ],
    dots: [
      [28, 128],
      [150, 102],
      [96, 108],
    ],
  },
  // Two dancers, the second following the first: matched joints joined by faint trails.
  trace: {
    d: [
      "M96 40 a 11 11 0 1 0 0.1 0",
      "M96 62 L 92 104 M 92 104 L 74 146 M 92 104 L 112 144 M 94 72 L 66 58 M 94 72 L 128 86",
      "M204 46 a 11 11 0 1 0 0.1 0",
      "M204 68 L 202 110 M 202 110 L 184 150 M 202 110 L 222 148 M 204 78 L 176 62 M 204 78 L 236 94",
      "M66 58 Q 120 30 176 62",
      "M128 86 Q 182 70 236 94",
    ],
  },
  // Waves, and a quote checked against its source.
  tide: {
    d: [
      "M24 110 q 22 -26 44 0 t 44 0 t 44 0 t 44 0 t 44 0 t 44 0",
      "M24 140 q 22 -26 44 0 t 44 0 t 44 0 t 44 0 t 44 0 t 44 0",
      "M114 26 h 72 a 10 10 0 0 1 10 10 v 30 a 10 10 0 0 1 -10 10 h -44 l -14 14 v -14 h -14 a 10 10 0 0 1 -10 -10 v -30 a 10 10 0 0 1 10 -10 Z",
      "M134 51 l 10 10 l 22 -24",
    ],
  },
  // A brick wall with a code bracket on it.
  codewall: {
    d: [
      "M40 60 H 260 M 40 92 H 260 M 40 124 H 260 M 40 156 H 260 M 40 60 V 156 M 260 60 V 156",
      "M84 60 V 92 M 150 60 V 92 M 216 60 V 92 M 62 92 V 124 M 128 92 V 124 M 194 92 V 124 M 84 124 V 156 M 150 124 V 156 M 216 124 V 156",
      "M128 30 l -16 12 l 16 12 M 172 30 l 16 12 l -16 12 M 158 26 l -16 32",
    ],
  },
};

export default function LineArt({ art, accent, label }: { art: Art; accent: string; label: string | null }) {
  const p = PATHS[art];
  return (
    <svg
      className="lineart"
      viewBox="0 0 300 187.5"
      preserveAspectRatio="xMidYMid meet"
      role={label ? "img" : undefined}
      aria-label={label ?? undefined}
      aria-hidden={label ? undefined : true}
      style={{ color: accent }}
    >
      <g className="lineart__glow">
        {p.d.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g className="lineart__core">
        {p.d.map((d) => (
          <path key={d} d={d} />
        ))}
        {p.dots?.map(([x, y]) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r={3.2} />
        ))}
      </g>
    </svg>
  );
}
