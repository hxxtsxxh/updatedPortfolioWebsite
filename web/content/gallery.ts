/**
 * The project gallery (/work/): every project on one page. Facts come from content/projects.ts and
 * content/site.ts (moreWork); this file only adds how each one is shown: a one-line description,
 * filter tags, a colour, a picture, and which light drawing the scene shows for it.
 */
import { projects } from "./projects";
import { moreWork } from "./site";
import type { ExternalLink } from "./types";

export type Tag = "AI" | "Web" | "Mobile" | "Developer tools" | "Award";

export const FILTERS: { id: "all" | Tag; label: string }[] = [
  { id: "all", label: "All" },
  { id: "AI", label: "AI" },
  { id: "Web", label: "Web" },
  { id: "Mobile", label: "Mobile" },
  { id: "Developer tools", label: "Dev tools" },
  { id: "Award", label: "Awards" },
];

/** Line art for projects without a screenshot: the same motifs the home page's contact sheet draws. */
export type Art = "ecoship" | "trace" | "tide" | "codewall";

export interface GalleryItem {
  id: string;
  title: string;
  /** One line, for the card. */
  line: string;
  /** The longer description, for the focus panel. */
  summary: string;
  context: string;
  recognition?: string;
  tags: Tag[];
  stack: string[];
  accent: string;
  /** Where the card goes: a case study here, or the project's own page. */
  href: string;
  external: boolean;
  /** For projects with a hands-on walkthrough. */
  tryHref?: string;
  links: ExternalLink[];
  image?: { src: string; alt: string };
  art?: Art;
  /** The light drawing shown behind the gallery while this one is in focus (see lib/engine/plans.ts). */
  scene: string;
}

const CASE: Record<string, { line: string; tags: Tag[]; accent: string; alt: string; scene: string }> = {
  "repo-ai": {
    line: "Shows what a code change touches, then runs only the tests that can catch a break.",
    tags: ["AI", "Developer tools"],
    accent: "#ffb347",
    alt: "repo-ai's walkthrough on this site: an import graph with two failing tests lit red, next to the pytest output.",
    scene: "repo",
  },
  "lumos-ai": {
    line: "Scores walking routes street by street for the hour you leave, now across 13 U.S. cities.",
    tags: ["AI", "Web", "Award"],
    accent: "#ffcf5a",
    alt: "Lumos comparing two walking routes on a dark map of Atlanta, with a score gauge for each.",
    scene: "lumos",
  },
  syncspec: {
    line: "Several people edit one JSON schema at once, with TypeScript generated as they type.",
    tags: ["Web", "Developer tools"],
    accent: "#4fd1c5",
    alt: "Two side-by-side editors holding the same JSON schema, from SyncSpec's live demo on this site.",
    scene: "syncB",
  },
  syllabi: {
    line: "Turns course syllabi into one dashboard of deadlines that syncs with your calendar.",
    tags: ["AI", "Web"],
    accent: "#a78bfa",
    alt: "Syllabi.dev's landing page: “Comprehend your syllabus in seconds”, with a course card and deadline counts.",
    scene: "syllabi",
  },
  medx: {
    line: "Scan a medication's barcode and check it against your others with FDA data.",
    tags: ["AI", "Mobile", "Award"],
    accent: "#6d9bff",
    alt: "Two MedX phone screens: scanning the barcode on a bottle of Advil, then setting the dosage.",
    scene: "medx",
  },
};

/** Images from the project media on Heet's LinkedIn (Tide's and Trace AI's from their Devpost galleries); without one, a card gets a light drawing. */
const MORE: Record<string, { line: string; tags: Tag[]; accent: string; art: Art; image?: { slug: string; alt: string } }> = {
  EcoShip: {
    line: "Compares the carbon cost of UPS shipping options across 15+ U.S. corridors.",
    tags: ["AI", "Mobile"],
    accent: "#5fd68a",
    art: "ecoship",
    image: {
      slug: "ecoship",
      alt: "Three EcoShip phone screens: a New York to Los Angeles shipping quote with its CO₂, a package in transit, and the UPS assistant chat.",
    },
  },
  "Trace AI": {
    line: "Compares dance moves across videos with pose estimation, to credit choreographers.",
    tags: ["AI", "Web"],
    accent: "#d08cff",
    art: "trace",
    image: { slug: "trace-ai-feed", alt: "Trace AI's feed: the same dance in two videos side by side, the second with the tracked pose skeleton drawn over the dancer." },
  },
  Tide: {
    line: "Research that keeps only quote-verified facts and rechecks what a source change touches.",
    tags: ["AI", "Web"],
    accent: "#5cc8ff",
    art: "tide",
    image: {
      slug: "tide",
      alt: "Tide's dependency map for “Gold in market crashes”: source pages, the quote-verified facts drawn from them, and the answers they support.",
    },
  },
  CodeWall: {
    line: "A Chrome extension that puts distracting sites behind a coding challenge.",
    tags: ["Web", "Developer tools"],
    accent: "#ff9a52",
    art: "codewall",
    image: {
      slug: "codewall",
      alt: "CodeWall's challenge page: a binary-string problem beside a Java solution, with every test passed and the site unlocking.",
    },
  },
};

const TRY = new Set(["repo-ai", "lumos-ai", "syncspec", "syllabi", "medx"]);

export const gallery: GalleryItem[] = [
  ...projects.map((p): GalleryItem => {
    const c = CASE[p.slug]!;
    return {
      id: p.slug,
      title: p.title,
      line: c.line,
      summary: p.summary,
      context: p.year && !p.context.includes(p.year) ? `${p.context}, ${p.year}` : p.context,
      recognition: p.recognition,
      tags: c.tags,
      stack: p.stack,
      accent: c.accent,
      href: `/work/${p.slug}/`,
      external: false,
      tryHref: TRY.has(p.slug) ? `/work/${p.slug}/#try` : undefined,
      links: p.links,
      image: { src: `/media/gallery/${p.slug}`, alt: c.alt },
      scene: c.scene,
    };
  }),
  ...moreWork.map((m): GalleryItem => {
    const c = MORE[m.title]!;
    const first = m.links[0]!;
    return {
      id: m.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      title: m.title,
      line: c.line,
      summary: m.summary,
      context: m.context,
      tags: c.tags,
      stack: m.stack,
      accent: c.accent,
      href: first.href,
      external: true,
      links: m.links,
      image: c.image ? { src: `/media/gallery/${c.image.slug}`, alt: c.image.alt } : undefined,
      art: c.art,
      scene: "sheet",
    };
  }),
];

export const countFor = (id: "all" | Tag) => (id === "all" ? gallery.length : gallery.filter((g) => g.tags.includes(id)).length);
