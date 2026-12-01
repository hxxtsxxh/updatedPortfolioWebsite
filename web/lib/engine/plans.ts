import { CASE_POSE, POSES, PRINT_POSE, setSkillSky, type FormationId } from "./formations";
import { skills } from "@/content/site";
import type { EnginePlan, TransitionMode } from "@/components/exposure/Engine";

// The About page's sky: one constellation per skill group.
setSkillSky(
  skills.map((g, i) => ({
    label: g.label.toLowerCase(),
    // Two columns, three rows.
    at: ([[-4.5, 8], [10.5, 8], [-4.5, -1], [10.5, -1], [-4.5, -10], [10.5, -10]] as [number, number][])[i % 6]!,
    items: g.items,
  })),
);

/**
 * The home page: the name, then every project (the gallery; its scene is whichever project is in
 * focus, "repo" until one is), then experience, then contact.
 */
export const HOME_PLAN_IDS: FormationId[] = ["hero", "repo", "stars", "hello"];
/** The gallery's place in the home sequence. */
export const HOME_WORK = 1;
/** The gallery's framing on wide screens: the drawing sits behind the left-hand focus panel. */
export const GALLERY_FRAME = { usable: 0.3, centre: -0.56, raise: 0.04 };
/** Where a scene sits in the home page's sequence (scroll progress = this index when it's centred). */
/** The light drawings the gallery can show (content/gallery.ts picks one per project). */
export const GALLERY_SCENES = ["repo", "lumos", "syncB", "syllabi", "medx", "sheet"] as const satisfies readonly FormationId[];

export const homeIndex = (id: FormationId) => HOME_PLAN_IDS.indexOf(id);

/**
 * How the light travels between the home page's scenes, each a light-painting technique:
 * dragging the camera into the work, a rotating camera into the star trails, a zoom burst into
 * the hello.
 */
export const HOME_TRANSITIONS: TransitionMode[] = ["smear", "spiral", "zoom"];

const galleryScene = (id?: string) => ((GALLERY_SCENES as readonly string[]).includes(id ?? "") ? (id as (typeof GALLERY_SCENES)[number]) : null);

export function planFor(key: string, caseTitle?: string, ink?: Float32Array, opening = false, focus?: string): EnginePlan {
  if (key === "home") {
    const work = galleryScene(focus) ?? "repo";
    const formations = HOME_PLAN_IDS.map((id, i): FormationId => (i === HOME_WORK ? `${work}~plain` : id));
    const poses = HOME_PLAN_IDS.map((id, i) => (i === HOME_WORK ? { ...POSES[work]!, frame: GALLERY_FRAME } : POSES[id]!));
    return { key, formations, poses, intro: opening, transitions: HOME_TRANSITIONS };
  }
  if (key === "about")
    return { key, formations: ["stars", "skills"], poses: [POSES.stars!, POSES.stars!], frame: { usable: 0.6, centre: 0.32, raise: 0 }, transitions: ["beam"] };
  if (key === "plain") return { key, formations: ["sheet~plain"], poses: [POSES.sheet!], frame: { usable: 0.5, centre: 0.42, raise: 0.05 } };
  if (key === "lost") return { key, formations: ["lost"], poses: [{ pos: [0.4, 2.8, 11], look: [0.6, 2.6, 0], fit: 11 }], overexpose: true };
  if (key === "resume") return { key, formations: ["printInk", "printRest"], poses: [PRINT_POSE, PRINT_POSE], intro: opening, viewer: true, ink };
  // The project gallery: the scene of whichever project is in focus, drawn in the left-hand panel.
  if (key.startsWith("gallery:")) {
    const scene = galleryScene(key.slice("gallery:".length)) ?? "sheet";
    return { key, formations: [`${scene}~plain`], poses: [POSES[scene]!], frame: GALLERY_FRAME };
  }
  const slug = key.replace(/^case:/, "");
  const frame = { usable: 0.52, centre: 0.42, raise: 0.08 };
  // Case studies show their scene without its light-drawn title: the page's heading says it.
  if (slug === "repo-ai") return { key, formations: ["repo~plain"], poses: [POSES.repo!], frame };
  if (slug === "lumos-ai") return { key, formations: ["lumos~plain"], poses: [POSES.lumos!], frame };
  if (slug === "syncspec") return { key, formations: ["syncB~plain"], poses: [POSES.syncB!], frame };
  if (slug === "syllabi") return { key, formations: ["syllabi~plain"], poses: [POSES.syllabi!], frame };
  if (slug === "medx") return { key, formations: ["medx~plain"], poses: [POSES.medx!], frame };
  return { key, formations: [`case:${slug}~plain`], poses: [CASE_POSE], caseTitle, frame };
}
