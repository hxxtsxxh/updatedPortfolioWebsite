/**
 * Content model for the portfolio. Every fact here must trace to a public
 * source recorded in `source` fields.
 */

export interface ExternalLink {
  label: string;
  href: string;
  /** What kind of destination this is, so the UI can describe it honestly. */
  kind: "live" | "code" | "devpost" | "package" | "store" | "video" | "document";
}

export interface Capture {
  /** Path without width suffix; files exist at `${src}-1440.webp` and `${src}-900.webp`. */
  src: string;
  alt: string;
  width: number;
  height: number;
  /** Where the capture came from, shown as a caption. */
  caption: string;
}

export interface CaseSection {
  heading: string;
  body: string[];
}

/** A system drawn as light: boxes on a grid, joined in order, with where each part lives in the code. */
export interface Architecture {
  caption: string;
  /** Grid positions (column, row); edges join nodes by id. */
  nodes: { id: string; label: string; at: [number, number]; source?: string }[];
  edges: [string, string][];
  source: string;
}

/** A finding sourced from the project's public history. */
export interface Finding {
  text: string;
  source: string;
  href?: string;
}

/** Recorded evidence: a real terminal session (asciicast) or a screen recording. */
export type Recording =
  | { kind: "cast"; src: string; caption: string; title: string }
  | { kind: "video"; mp4: string; webm: string; poster: string; width: number; height: number; caption: string; alt: string };

export interface Project {
  slug: string;
  title: string;
  /** One plain sentence: what it is. */
  summary: string;
  /** Short context line: event, year, or status. */
  context: string;
  /** Only set when a public source gives it. */
  year?: string;
  stack: string[];
  links: ExternalLink[];
  role: string;
  recognition?: string;
  captures: Capture[];
  /** Verbatim evidence quoted from a public source, e.g. real CLI output. */
  evidence?: { caption: string; lines: string[] };
  /** Case-study body. */
  problem: string[];
  constraints: string[];
  decisions: CaseSection[];
  status: string[];
  /** Public sources used to write this entry. */
  sources: string[];
  recording?: Recording;
  architecture?: Architecture;
  /** Problems the project's history shows were hit and fixed. */
  broke?: Finding[];
  /** What the project's own repository lists as next or not yet shown. */
  next?: Finding[];
  /** The hands-on walkthrough shown near the top of the case study. */
  demo?: "syncspec" | "repo-ai" | "lumos" | "syllabi" | "medx";
}

export interface MinorProject {
  title: string;
  summary: string;
  context: string;
  stack: string[];
  links: ExternalLink[];
}

export interface Role {
  company: string;
  title: string;
  location: string;
  start: string;
  end: string;
  /** ISO-ish sortable values for the timeline. */
  startISO: string;
  endISO: string | null;
  lead: string;
  highlights: { label?: string; text: string }[];
}

export interface SkillGroup {
  label: string;
  items: string[];
}
