"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import { live } from "@/lib/engine/live";
import { developAt, PRINT, PRINT_TIMELINE, PRINT_TOP } from "@/lib/engine/print";
import resume from "@/lib/resume.json";

/** External links from the PDF, then the project titles, which open their case studies on this site. */
const EXTERNAL = resume.links.length;
const LINKS = [...resume.links, ...(resume as { internal?: typeof resume.links }).internal ?? []];
const INTERACTIVE = "a, button, input, textarea, select, summary, [role='button'], [data-panel]";

const VERT = /* glsl */ `
uniform float uCurl;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec3 p = position;
  float x = p.x / ${(PRINT.w / 2).toFixed(3)};
  float y = p.y / ${(PRINT.h / 2).toFixed(3)};
  // A print drying on a line bows a little and lifts at a bottom corner.
  p.z += uCurl * (0.07 * x * x + 0.16 * smoothstep(0.35, 1.0, x) * smoothstep(0.2, 1.0, -y));
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAG = /* glsl */ `
uniform sampler2D tPage;
uniform float uDevelop;
uniform float uTime;
uniform vec3 uLight;
uniform float uLightOn;
uniform vec4 uLinks[${LINKS.length}];
uniform float uHover;
uniform float uSafe;
uniform float uFade;
varying vec2 vUv;
varying vec3 vWorld;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
  vec2 page = vec2(vUv.x, 1.0 - vUv.y);
  // Coverage of ink at this point (the page texture is black text on white), sharpened slightly.
  float ink = 1.0 - texture2D(tPage, vUv, -0.6).r;
  // Firm up the type: anti-aliased edges stay soft, but strokes print fully black.
  ink = smoothstep(0.04, 0.72, ink);

  // Developer washes down the sheet with a wavering edge.
  float waver = (vnoise(vec2(page.x * 7.0, uTime * 0.35)) - 0.5) * 0.07 + (vnoise(vec2(page.x * 23.0, 3.0)) - 0.5) * 0.02;
  float edge = uDevelop * 1.3 - 0.12 - page.y + waver;
  float dev = smoothstep(0.0, 0.14, edge);
  float wet = exp(-pow(edge * 11.0, 2.0)) * step(0.0005, uDevelop) * (1.0 - smoothstep(0.92, 1.0, uDevelop));

  // Paper: warm white, a faint fibre texture, lit from above, a little darker at the very edges.
  float fib = vnoise(page * vec2(260.0, 340.0)) * 0.6 + vnoise(page * vec2(37.0, 51.0)) * 0.4;
  vec3 paper = vec3(1.04, 1.01, 0.955) * (0.975 + 0.035 * fib);
  vec2 e = min(page, 1.0 - page);
  float rim = smoothstep(0.0, 0.025, min(e.x * 1.29, e.y));
  float key = 0.9 + 0.1 * (1.0 - page.y);
  float d = distance(vWorld, uLight);
  float pool = exp(-d * d / 1.6) * uLightOn;
  vec3 lit = paper * key * mix(0.8, 1.0, rim) + vec3(0.12, 0.075, 0.035) * pool * (1.0 - ink);

  // Links: a warm rule under each; the hovered one also warms its background.
  vec3 amber = vec3(1.0, 0.45, 0.08);
  for (int i = 0; i < ${LINKS.length}; i++) {
    vec4 r = uLinks[i];
    float inX = step(r.x, page.x) * step(page.x, r.z);
    float under = inX * smoothstep(r.w - 0.0042, r.w - 0.0032, page.y) * smoothstep(r.w - 0.0012, r.w - 0.0022, page.y);
    float hov = uHover == float(i) ? 1.0 : 0.0;
    float box = inX * step(r.y, page.y) * step(page.y, r.w) * hov;
    // Links to this site's case studies are teal; links out are amber.
    vec3 c = i >= ${EXTERNAL} ? vec3(0.05, 0.62, 0.52) : amber;
    lit = mix(lit, lit * (i >= ${EXTERNAL} ? vec3(0.8, 1.0, 0.95) : vec3(1.0, 0.86, 0.66)), box * 0.75);
    lit = mix(lit, c * (0.7 + hov * 0.6), under * (0.55 + 0.45 * hov));
  }

  vec3 col = mix(lit, vec3(0.004, 0.004, 0.006), ink);
  // Before it develops the sheet is barely there: dark paper catching a little light.
  vec3 latent = vec3(0.016, 0.017, 0.022) * mix(0.6, 1.0, rim) + vec3(0.05, 0.035, 0.02) * pool;
  col = mix(latent, col, dev);
  col += wet * vec3(0.55, 0.46, 0.34) * (1.0 - 0.8 * ink);
  // The darkroom: it develops under a red safelight, then the white light comes on once it is fixed.
  col = mix(col, col * vec3(0.95, 0.16, 0.1) + vec3(0.025, 0.0, 0.0) * dev, uSafe);
  gl_FragColor = vec4(mix(vec3(0.012, 0.013, 0.02), col, uFade), 1.0);
}
`;

/** The résumé as a sheet of paper in the scene: developed, lit by the pointer, with clickable links. */
const DEVELOP_END = PRINT_TIMELINE.developStart + PRINT_TIMELINE.developDur;
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * The résumé as a sheet of paper in the scene: developed under a safelight, lit by the pointer,
 * with clickable links. It lives in the persistent stage and fades in and out with the résumé page;
 * its image is only fetched the first time the page is shown.
 */
export default function PrintMesh({ src, active }: { src: string; active: boolean }) {
  const { gl, camera } = useThree();
  const router = useRouter();
  const hover = useRef(-1);
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const mesh = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        tPage: { value: null as THREE.Texture | null },
        uDevelop: { value: 0 },
        uTime: { value: 0 },
        uLight: { value: new THREE.Vector3(0, -50, 0) },
        uLightOn: { value: 0 },
        uLinks: { value: LINKS.map((l) => new THREE.Vector4(l.x0, l.y0, l.x1, l.y1)) },
        uHover: { value: -1 },
        uCurl: { value: 0 },
        uSafe: { value: 0 },
        uFade: { value: 0 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(PRINT.w, PRINT.h, 48, 64), mat);
    m.position.set(PRINT.cx, PRINT.cy, PRINT.cz);
    m.rotation.x = -PRINT.lean;
    m.renderOrder = 1;
    m.visible = false;
    return m;
  }, []);

  // A red safelight hanging above the sheet while it develops.
  const safelight = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,90,60,1)");
    grd.addColorStop(0.2, "rgba(255,40,20,0.5)");
    grd.addColorStop(1, "rgba(255,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: new THREE.Color(3, 0.5, 0.35) }));
    sp.position.set(PRINT.cx - 2.4, PRINT_TOP + 1.5, PRINT.cz + 0.9);
    sp.scale.setScalar(2.6);
    sp.renderOrder = 3;
    sp.visible = false;
    return sp;
  }, []);

  // Fetch the page image the first time the résumé is shown.
  useEffect(() => {
    const mat = mesh.material as THREE.ShaderMaterial;
    if (!active || mat.uniforms.tPage!.value) return;
    const tex = new THREE.TextureLoader().load(src);
    tex.anisotropy = gl.capabilities.getMaxAnisotropy();
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    mat.uniforms.tPage!.value = tex;
  }, [active, src, gl, mesh]);

  const { scene } = useThree();
  useEffect(() => {
    scene.add(mesh, safelight);
    return () => {
      scene.remove(mesh, safelight);
      mesh.geometry.dispose();
      const mat = mesh.material as THREE.ShaderMaterial;
      (mat.uniforms.tPage!.value as THREE.Texture | null)?.dispose();
      mat.dispose();
      safelight.material.map?.dispose();
      safelight.material.dispose();
      document.documentElement.style.cursor = "";
      live.overPrint = 0;
    };
  }, [scene, mesh, safelight]);

  // Clicking (or tapping) a link drawn on the print opens it, like the links in the PDF.
  // The link is found from the click's own position: a tap has no hover before it.
  const linkAt = (clientX: number, clientY: number) => {
    if (!activeRef.current) return -1;
    const develop = live.calm ? 1 : developAt(live.age);
    if (develop <= 0.6) return -1;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1), camera);
    const hit = ray.intersectObject(mesh, false)[0];
    if (!hit?.uv) return -1;
    const px = hit.uv.x, py = 1 - hit.uv.y;
    return LINKS.findIndex((l) => px >= l.x0 - 0.004 && px <= l.x1 + 0.004 && py >= l.y0 - 0.004 && py <= l.y1 + 0.004);
  };
  const linkAtRef = useRef(linkAt);
  useEffect(() => {
    linkAtRef.current = linkAt;
  });
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (t?.closest(INTERACTIVE)) return;
      const at = linkAtRef.current(e.clientX, e.clientY);
      if (at < 0) return;
      const url = LINKS[at]!.url;
      if (url.startsWith("/")) router.push(url);
      else if (url.startsWith("mailto:")) window.location.href = url;
      else window.open(url, "_blank", "noopener,noreferrer");
    };
    window.addEventListener("click", click);
    return () => window.removeEventListener("click", click);
  }, [router]);

  const tmp = useMemo(() => ({ ray: new THREE.Raycaster(), ndc: new THREE.Vector2(), n: new THREE.Vector3() }), []);
  useFrame((_, dt) => {
    const u = (mesh.material as THREE.ShaderMaterial).uniforms;
    // Fade with the page: in as the résumé opens, out as the visitor leaves it.
    const fadeTo = active ? 1 : 0;
    u.uFade!.value += (fadeTo - u.uFade!.value) * (live.calm ? 1 : Math.min(1, dt * (active ? 2.2 : 3.5)));
    mesh.visible = u.uFade!.value > 0.003;
    const age = live.calm ? 1e3 : live.age;
    const safe = smoothstep(PRINT_TIMELINE.developStart - 0.5, PRINT_TIMELINE.developStart, age) * (1 - smoothstep(DEVELOP_END, DEVELOP_END + 0.9, age));
    u.uSafe!.value = safe;
    safelight.visible = active && safe > 0.01;
    safelight.material.opacity = safe;
    if (!active || !mesh.visible) {
      if (hover.current !== -1) {
        hover.current = -1;
        u.uHover!.value = -1;
        document.documentElement.style.cursor = "";
      }
      live.overPrint = 0;
      return;
    }
    const develop = live.calm ? 1 : developAt(live.age);
    u.uDevelop!.value = develop;
    u.uTime!.value += dt;
    u.uCurl!.value = develop * (1 - live.viewer.read) * (live.calm ? 0.5 : 1);

    let hit: THREE.Intersection | undefined;
    if (live.pointer.inside) {
      tmp.ndc.set(live.pointer.x, live.pointer.y);
      tmp.ray.setFromCamera(tmp.ndc, camera);
      hit = tmp.ray.intersectObject(mesh, false)[0];
    }
    let link = -1;
    if (hit?.uv && develop > 0.6) {
      const px = hit.uv.x, py = 1 - hit.uv.y;
      link = LINKS.findIndex((l) => px >= l.x0 - 0.004 && px <= l.x1 + 0.004 && py >= l.y0 - 0.004 && py <= l.y1 + 0.004);
    }
    if (link !== hover.current) {
      hover.current = link;
      u.uHover!.value = link;
      document.documentElement.style.cursor = link >= 0 ? "pointer" : "";
    }
    // The pointer is a small lamp held just in front of the paper.
    const since = (performance.now() - live.pointer.last) / 1000;
    const on = hit ? Math.max(0, Math.min(1, 1.8 - since)) : 0;
    if (hit) {
      tmp.n.set(0, Math.sin(PRINT.lean), Math.cos(PRINT.lean));
      (u.uLight!.value as THREE.Vector3).copy(hit.point).addScaledVector(tmp.n, 0.5);
    }
    u.uLightOn!.value += (on - u.uLightOn!.value) * Math.min(1, dt * 6);
    live.overPrint += ((hit && develop > 0.3 ? 1 : 0) - live.overPrint) * Math.min(1, dt * 8);
  });

  return null;
}
