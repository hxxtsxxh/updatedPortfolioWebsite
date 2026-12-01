/** Small window events that let controls in different places open each other. */
export type UiEvent = "open-command" | "open-help" | "open-camera" | "toast";

export function emit(name: UiEvent, detail?: unknown) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}
export function on(name: UiEvent, fn: (detail: unknown) => void) {
  const h = (e: Event) => fn((e as CustomEvent).detail);
  window.addEventListener(name, h);
  return () => window.removeEventListener(name, h);
}

/** Copies text and confirms it with a short toast. */
export async function copyText(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text);
    emit("toast", `${label} copied`);
  } catch {
    emit("toast", `Couldn't copy; it's ${text}`);
  }
}
