import type { Quality } from "@/components/exposure/Engine";

/** Picks a particle budget from the device and an optional ?q=low|mid|high override. */
export function detectQuality(): Quality | null {
  // Data saver: the page stays a still until the visitor asks for the 3D (see components/ui/SaverNote.tsx).
  if (document.documentElement.dataset.saver === "1") return null;
  const c = document.createElement("canvas");
  const gl = c.getContext("webgl2");
  if (!gl) return null;
  const float = !!gl.getExtension("EXT_color_buffer_float");
  // A weak or integrated GPU gets the middle budget even on a many-core machine.
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  const weakGpu = /intel|mali|adreno|powervr|swiftshader|llvmpipe|software/i.test(gpu);
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  const q = new URLSearchParams(location.search).get("q");
  const coarse = matchMedia("(pointer: coarse)").matches;
  const small = Math.min(screen.width, screen.height) < 700;
  const cores = navigator.hardwareConcurrency || 4;
  const tier = q === "low" || q === "mid" || q === "high" ? q : coarse || small || weakGpu ? "mid" : cores <= 4 ? "mid" : "high";
  if (tier === "high") return { side: 512, float, reflectScale: 0.5, aberration: true };
  if (/swiftshader|llvmpipe|software/i.test(gpu) && !q) return { side: 160, float, reflectScale: 0.25, aberration: false };
  if (tier === "mid") return { side: 320, float, reflectScale: 0.35, aberration: false };
  return { side: 224, float, reflectScale: 0.25, aberration: false };
}

