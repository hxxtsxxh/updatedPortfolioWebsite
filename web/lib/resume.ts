import raw from "./resume.json";

/**
 * The résumé's text, as extracted from the PDF by scripts/build-resume.mjs,
 * arranged into a document for the text version of /resume.
 */
export interface Seg {
  t: string;
  b: boolean;
  i: boolean;
  /** The link these words are printed under. */
  u?: string;
}
interface Row {
  y: number;
  x: number;
  size: number;
  caps: boolean;
  cols: Seg[][];
}
export interface ResumeLink {
  url: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const RESUME = raw as { page: { w: number; h: number }; links: ResumeLink[]; internal: ResumeLink[]; rows: Row[] };

/** The words a link is printed as on the page. */
export function linkText(url: string) {
  if (url.startsWith("mailto:")) return url.slice(7);
  const u = new URL(url);
  if (u.hostname === "chromewebstore.google.com") return "Chrome Web Store";
  return (u.hostname.replace(/^www\./, "") + u.pathname).replace(/\/$/, "");
}

export type Block =
  | { kind: "entry"; left: Seg[]; right: string; role?: boolean }
  | { kind: "item"; segs: Seg[]; sub: boolean };
export interface Section {
  title: string;
  blocks: Block[];
}
export interface ResumeDoc {
  name: string;
  contact: string[];
  sections: Section[];
}

const BULLET = /^[•◦]\s*$/;
const plain = (segs: Seg[]) => segs.map((s) => s.t).join("").trim();

/**
 * Rows become: the name and contact lines, then sections (the small-caps headings),
 * each a run of entries (organisation / role lines with a right-hand column) and
 * bulleted items (continuation lines joined back into their item).
 * The phone number is left out, as elsewhere on the site.
 */
export function resumeDoc(): ResumeDoc {
  const rows = RESUME.rows;
  const first = rows.findIndex((r) => r.caps);
  const head = rows.slice(0, first);
  const name = plain(head[0]!.cols[0]!);
  const contact = head
    .flatMap((r, i) => (i === 0 ? r.cols.slice(1) : r.cols))
    .map(plain)
    .filter((t) => !/^mobile:/i.test(t));
  const sections: Section[] = [];
  let cur: Section | null = null;
  for (const r of rows.slice(first)) {
    if (r.caps) {
      sections.push((cur = { title: plain(r.cols[0]!), blocks: [] }));
      continue;
    }
    if (!cur) continue;
    const segs = r.cols[0]!;
    if (r.cols.length >= 2) {
      cur.blocks.push({ kind: "entry", left: segs, right: plain(r.cols[r.cols.length - 1]!), role: segs.every((s) => s.i) });
      continue;
    }
    if (segs[0] && BULLET.test(segs[0].t)) {
      const rest = segs.slice(1).map((s, i) => (i === 0 ? { ...s, t: s.t.replace(/^\s+/, "") } : s));
      cur.blocks.push({ kind: "item", segs: rest, sub: segs[0].t.trim() === "◦" });
      continue;
    }
    const last = cur.blocks[cur.blocks.length - 1];
    if (last?.kind === "item") {
      // A wrapped line continues the item above it.
      const joined = [...last.segs];
      segs.forEach((s, i) => {
        const prev = joined[joined.length - 1];
        const t = (i === 0 && prev && !/\s$/.test(prev.t) ? " " : "") + s.t;
        if (prev && prev.b === s.b && prev.i === s.i && prev.u === s.u) joined[joined.length - 1] = { ...prev, t: prev.t + t };
        else if (s.u && t !== s.t) {
          // Keep the joining space outside the link.
          if (prev) joined[joined.length - 1] = { ...prev, t: prev.t + " " };
          joined.push(s);
        } else joined.push({ ...s, t });
      });
      last.segs = joined;
    } else cur.blocks.push({ kind: "item", segs, sub: false });
  }
  return { name, contact, sections };
}
