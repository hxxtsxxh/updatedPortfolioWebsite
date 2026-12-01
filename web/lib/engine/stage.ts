/**
 * Which scene the persistent stage should show. Each page registers its scene
 * (components/exposure/ExperienceMount.tsx); the one canvas in the root layout
 * follows it, so moving between pages carries the light across instead of
 * starting over.
 */
export interface SceneRequest {
  key: string;
  caseTitle?: string;
  /** A light shade behind the reading column (case pages). */
  scrim?: boolean;
  /** The home gallery's project in focus (its light drawing takes the gallery's place in the sequence). */
  focus?: string;
}

type Listener = (s: SceneRequest | null) => void;
let current: SceneRequest | null = null;
const listeners = new Set<Listener>();

export function requestScene(s: SceneRequest | null) {
  if (s && current && s.key === current.key && s.caseTitle === current.caseTitle && s.scrim === current.scrim && s.focus === current.focus) return;
  current = s;
  listeners.forEach((l) => l(s));
}
/** Changes the home gallery's project in focus (no effect on other pages). */
export function focusScene(scene: string) {
  if (current?.key === "home") requestScene({ ...current, focus: scene });
}
export function getScene() {
  return current;
}
export function onScene(l: Listener) {
  listeners.add(l);
  return () => void listeners.delete(l);
}
