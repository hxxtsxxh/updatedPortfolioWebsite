import type { Architecture as Arch } from "@/content/types";

const CW = 220, RH = 120, BW = 176, BH = 54, PAD = 24;

/**
 * A project's architecture drawn as light: boxes on a grid joined in order, with a pulse of
 * light travelling along each connection (still in calm motion). The same steps are listed
 * as text for screen readers and for anyone who prefers reading.
 */
export default function Architecture({ a, id }: { a: Arch; id: string }) {
  const cols = Math.max(...a.nodes.map((n) => n.at[0])) + 1;
  const rows = Math.max(...a.nodes.map((n) => n.at[1])) + 1;
  const W = cols * CW + PAD * 2 - (CW - BW);
  const H = rows * RH + PAD * 2 - (RH - BH);
  const pos = Object.fromEntries(a.nodes.map((n) => [n.id, { x: PAD + n.at[0] * CW, y: PAD + n.at[1] * RH }]));
  const path = (from: string, to: string) => {
    const p = pos[from]!, q = pos[to]!;
    const a1 = { x: p.x + BW / 2, y: p.y + BH / 2 }, b1 = { x: q.x + BW / 2, y: q.y + BH / 2 };
    if (p.y === q.y) {
      const dir = q.x > p.x ? 1 : -1;
      return `M ${a1.x + (dir * BW) / 2} ${a1.y} L ${b1.x - (dir * BW) / 2} ${b1.y}`;
    }
    // Down to the next row.
    return `M ${a1.x} ${a1.y + BH / 2} L ${b1.x} ${b1.y - BH / 2}`;
  };
  const order = a.edges.map(([, t]) => a.nodes.findIndex((n) => n.id === t));

  // Phones: the same steps stacked in one column, in the order the light travels.
  const seq: string[] = [];
  for (const [f, t] of a.edges) for (const n of [f, t]) if (!seq.includes(n)) seq.push(n);
  for (const n of a.nodes) if (!seq.includes(n.id)) seq.push(n.id);
  const SW = 300, SBW = 300 - PAD * 2 + 24, SRH = 82;
  const sPos = Object.fromEntries(seq.map((nid, i) => [nid, { x: PAD - 12, y: PAD + i * SRH }]));
  const SH = seq.length * SRH + PAD * 2 - (SRH - BH);
  const sPath = (from: string, to: string) => {
    const p = sPos[from]!, q = sPos[to]!;
    const x = p.x + SBW / 2;
    return q.y > p.y ? `M ${x} ${p.y + BH} L ${x} ${q.y}` : `M ${x} ${p.y} L ${x} ${q.y + BH}`;
  };

  return (
    <figure className="arch">
      <svg viewBox={`0 0 ${SW} ${SH}`} role="img" aria-labelledby={`${id}-cap`} className="arch__svg arch__svg--stacked">
        <defs>
          <filter id={`${id}-glow-s`} x="-20%" y="-50%" width="140%" height="200%">
            <feGaussianBlur stdDeviation="3.2" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {a.edges.map(([f, t], i) => (
          <g key={`${f}-${t}`}>
            <path d={sPath(f, t)} className="arch__wire" />
            <path d={sPath(f, t)} className="arch__pulse" style={{ animationDelay: `${i * 0.45}s` }} filter={`url(#${id}-glow-s)`} />
          </g>
        ))}
        {a.nodes.map((n, i) => {
          const p = sPos[n.id]!;
          return (
            <g key={n.id} className="arch__node" style={{ animationDelay: `${Math.max(0, order.indexOf(i)) * 0.45 + 0.3}s` }}>
              <rect x={p.x} y={p.y} width={SBW} height={BH} rx="10" filter={`url(#${id}-glow-s)`} />
              <text x={p.x + SBW / 2} y={p.y + BH / 2 - (n.source ? 4 : -5)} textAnchor="middle" className="arch__label">
                {n.label}
              </text>
              {n.source && (
                <text x={p.x + SBW / 2} y={p.y + BH / 2 + 14} textAnchor="middle" className="arch__src">
                  {n.source.length > 40 ? `…${n.source.slice(-39)}` : n.source}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${id}-cap`} className="arch__svg arch__svg--wide">
        <defs>
          <filter id={`${id}-glow`} x="-20%" y="-50%" width="140%" height="200%">
            <feGaussianBlur stdDeviation="3.2" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {a.edges.map(([f, t], i) => (
          <g key={`${f}-${t}`}>
            <path d={path(f, t)} className="arch__wire" />
            <path d={path(f, t)} className="arch__pulse" style={{ animationDelay: `${i * 0.45}s` }} filter={`url(#${id}-glow)`} />
          </g>
        ))}
        {a.nodes.map((n, i) => {
          const p = pos[n.id]!;
          return (
            <g key={n.id} className="arch__node" style={{ animationDelay: `${Math.max(0, order.indexOf(i)) * 0.45 + 0.3}s` }}>
              <rect x={p.x} y={p.y} width={BW} height={BH} rx="10" filter={`url(#${id}-glow)`} />
              <text x={p.x + BW / 2} y={p.y + BH / 2 - (n.source ? 4 : -5)} textAnchor="middle" className="arch__label">
                {n.label}
              </text>
              {n.source && (
                <text x={p.x + BW / 2} y={p.y + BH / 2 + 14} textAnchor="middle" className="arch__src">
                  {n.source.length > 30 ? `…${n.source.slice(-29)}` : n.source}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption id={`${id}-cap`}>
        {a.caption} <span className="sr-only">Steps: {a.edges.map(([f]) => a.nodes.find((n) => n.id === f)!.label).concat(a.nodes.find((n) => n.id === a.edges[a.edges.length - 1]![1])!.label).join(", then ")}.</span>
        <span className="arch__source">Source: {a.source}</span>
      </figcaption>
    </figure>
  );
}
