"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GPUComputationRenderer, type Variable } from "three/examples/jsm/misc/GPUComputationRenderer.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import {
  BloomEffect,
  BlendFunction,
  ChromaticAberrationEffect,
  EffectComposer,
  EffectPass,
  GodRaysEffect,
  NoiseEffect,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from "postprocessing";
import { buildFormation, POSES, type FormationId, type Pose } from "@/lib/engine/formations";
import { mulberry32, type FormationData } from "@/lib/engine/builder";
import { live, setStatus } from "@/lib/engine/live";
import { cameraEffect } from "@/lib/engine/camera";
import { skyWeights } from "@/lib/engine/weather";
import { ROLE_RINGS, SHEET_FRAME, sharedCount, sheetFrameCentre, STAR_POLE } from "@/lib/engine/formations";
import { GALLERY_SCENES } from "@/lib/engine/plans";
import { ask, hasWorker } from "@/lib/engine/worker-client";
import { PRINT, PRINT_TIMELINE, PRINT_TOP, sweepAt, viewOf } from "@/lib/engine/print";
import {
  FLOOR_FRAG,
  FLOOR_VERT,
  PARTICLE_FRAG,
  PARTICLE_VERT,
  POSITION_SHADER,
  SKY_FRAG,
  SKY_VERT,
  VELOCITY_SHADER,
} from "@/lib/engine/shaders";

export interface Quality {
  side: number;
  float: boolean;
  reflectScale: number;
  aberration: boolean;
}

/** How the light travels from one scene to the next (named after light-painting techniques). */
/** How light travels between scenes; "morph" (straight, in place) is for camera cuts. */
export type TransitionMode = "beam" | "zoom" | "spiral" | "smear" | "morph";
const MODE_ID: Record<TransitionMode, number> = { beam: 0, zoom: 1, spiral: 2, smear: 3, morph: 4 };

export interface EnginePlan {
  /** Identifies the page's scene; a new plan means a new page (the light is handed over). */
  key: string;
  formations: FormationId[];
  poses: Pose[];
  caseTitle?: string;
  /** Whether particles start scattered and gather (only when the site is first opened on this page). */
  intro?: boolean;
  /** Framing on wide screens: share of the width the scene may use, its centre in NDC x, and a lift in screen heights. */
  frame?: { usable: number; centre: number; raise: number };
  /** The résumé print: the camera follows live.viewer and the opening writes the page in light. */
  viewer?: boolean;
  /** Ink samples of the page (u, v pairs) for the print's first formation. */
  ink?: Float32Array;
  /** Per hand-over i → i+1; defaults to the beam. */
  transitions?: TransitionMode[];
  /** The 404: the frame opens badly overexposed and recovers. */
  overexpose?: boolean;
}

interface FormationTex {
  t0: THREE.DataTexture;
  t1: THREE.DataTexture;
  c: THREE.DataTexture;
}

function dataTex(data: Float32Array | Uint16Array, side: number, type: THREE.TextureDataType) {
  const t = new THREE.DataTexture(data, side, side, THREE.RGBAFormat, type);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}
/** Textures from a formation the worker built (colours already in half floats). */
function fromWorker(d: { t0: Float32Array; t1: Float32Array; c: Uint16Array }, side: number): FormationTex {
  return { t0: dataTex(d.t0, side, THREE.FloatType), t1: dataTex(d.t1, side, THREE.FloatType), c: dataTex(d.c, side, THREE.HalfFloatType) };
}
/** Textures from a formation built here on the main thread (colours stay full floats: no conversion pass). */
function toTextures(f: FormationData, side: number): FormationTex {
  return { t0: dataTex(f.t0, side, THREE.FloatType), t1: dataTex(f.t1, side, THREE.FloatType), c: dataTex(f.c, side, THREE.FloatType) };
}
const disposeTex = (f: FormationTex) => {
  f.t0.dispose();
  f.t1.dispose();
  f.c.dispose();
};

const MIST_VERT = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
const MIST_FRAG = /* glsl */ `
uniform float uTime;
uniform vec3 uColor;
varying vec3 vWorld;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  vec2 p = vWorld.xz * 0.09 + vec2(uTime * 0.03, uTime * 0.012);
  float m = n2(p) * 0.6 + n2(p * 2.3 - uTime * 0.02) * 0.4;
  m = smoothstep(0.35, 0.95, m);
  float d = length(vWorld.xz - cameraPosition.xz);
  float fade = smoothstep(2.5, 9.0, d) * (1.0 - smoothstep(60.0, 140.0, d));
  gl_FragColor = vec4(uColor * m * fade, 1.0);
}
`;

/** Sky moods (top, horizon, glow), blended by the visitor's local hour (lib/engine/weather.ts). */
const SKY = {
  night: [new THREE.Color("#02030a"), new THREE.Color("#0a0f1e"), new THREE.Color("#2a1a10")],
  deep: [new THREE.Color("#010206"), new THREE.Color("#050811"), new THREE.Color("#140c07")],
  blue: [new THREE.Color("#060c26"), new THREE.Color("#1c2350"), new THREE.Color("#5a2c16")],
  dawn: [new THREE.Color("#050819"), new THREE.Color("#1a1b33"), new THREE.Color("#4c2c22")],
};

/** The sky under each kind of weather (top, horizon, glow): low cloud lit by the street lights, fog, snow, storm. */
const WX_SKY = {
  cloud: [new THREE.Color("#0a0b10"), new THREE.Color("#1a1719"), new THREE.Color("#4a2a16")],
  fog: [new THREE.Color("#0e1014"), new THREE.Color("#23262c"), new THREE.Color("#3a2a20")],
  snow: [new THREE.Color("#0c0f18"), new THREE.Color("#222838"), new THREE.Color("#3c3030")],
  storm: [new THREE.Color("#020306"), new THREE.Color("#07090f"), new THREE.Color("#1c120c")],
};
const BOLT = new THREE.Color("#5d6890");
const MIST_BASE = new THREE.Color(0.022, 0.028, 0.045);
const MIST_FOG = new THREE.Color(0.075, 0.078, 0.088);

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
/** Where in a hand-over the formation blend sits, so each scene holds while its text is read. */
const holdRemap = (f: number) => clamp01((f - 0.14) / 0.72);
const PRINT_DONE = PRINT_TIMELINE.developStart + PRINT_TIMELINE.developDur;
const HANDOFF_SECONDS = 1.9;
/** Beyond this distance (world units) a hand-over cuts the camera instead of flying it. */
const CUT_HOP = 80;

export default function Engine({ plan, quality, active = true }: { plan: EnginePlan; quality: Quality; active?: boolean }) {
  const { gl, scene, camera, size } = useThree();
  const dpr = useThree((s) => s.viewport.dpr);
  const cam = camera as THREE.PerspectiveCamera;
  const side = quality.side;
  const n = side * side;

  // ---- formations, cached across pages (bounded; the least recently used goes first). They are
  // built in a worker so the page never stalls; until one arrives the scene keeps what it shows.
  const cache = useRef(new Map<string, FormationTex>());
  const pending = useRef(new Set<string>());
  /** Set once this engine is unmounted, so late worker replies are dropped. */
  const gone = useRef(false);
  /** Textures that arrived from the worker, uploaded to the GPU one per frame ahead of use. */
  const uploads = useRef<THREE.Texture[]>([]);
  const keyFor = (id: string, caseTitle?: string) => `${id}|${id.startsWith("case:") ? caseTitle ?? "" : ""}`;
  const touch = (key: string) => {
    const f = cache.current.get(key);
    if (f) {
      cache.current.delete(key);
      cache.current.set(key, f);
    }
    return f ?? null;
  };
  /** Asks for a formation; returns it if it's ready, otherwise null (it will arrive shortly). */
  const request = (id: FormationId, caseTitle?: string, ink?: Float32Array) => {
    const key = keyFor(id, caseTitle);
    const have = touch(key);
    if (have || pending.current.has(key)) return have;
    if (!hasWorker()) {
      const f = toTextures(buildFormation(id, side, caseTitle, ink), side);
      cache.current.set(key, f);
      return f;
    }
    pending.current.add(key);
    void ask<{ side: number; t0?: Float32Array; t1?: Float32Array; c?: Uint16Array }>({ kind: "build", formation: id, side, caseTitle, ink }).then((d) => {
      pending.current.delete(key);
      if (!d || d.side !== side || !d.t0 || !d.t1 || !d.c || cache.current.has(key) || gone.current) return;
      const f = fromWorker({ t0: d.t0, t1: d.t1, c: d.c }, side);
      cache.current.set(key, f);
      uploads.current.push(f.t0, f.t1, f.c);
    });
    return null;
  };
  const want = (p: EnginePlan, i: number) => {
    const k = Math.max(0, Math.min(p.formations.length - 1, i));
    return request(p.formations[k]!, p.caseTitle, p.ink);
  };
  const limit = side >= 512 ? 11 : 16;
  const prune = (keep: Set<FormationTex>) => {
    for (const [key, f] of cache.current) {
      if (cache.current.size <= limit) break;
      if (keep.has(f)) continue;
      disposeTex(f);
      cache.current.delete(key);
    }
  };

  const U = useMemo(
    () => ({
      tA0: { value: null as THREE.Texture | null },
      tA1: { value: null as THREE.Texture | null },
      tB0: { value: null as THREE.Texture | null },
      tB1: { value: null as THREE.Texture | null },
      tAc: { value: null as THREE.Texture | null },
      tBc: { value: null as THREE.Texture | null },
      uBlend: { value: 0 },
      uStagger: { value: 0.6 },
      uTime: { value: 0 },
      uDt: { value: 1 / 60 },
      uK: { value: 60 },
      uNoise: { value: 0.12 },
      uLift: { value: 1.2 },
      uCA: { value: new THREE.Vector3() },
      uOffA: { value: new THREE.Vector3() },
      /** Scene B's drawing carried with the camera (a long scroll hop; see "carry"). */
      uOffB: { value: new THREE.Vector3() },
      uShift: { value: new THREE.Vector3() },
      /** How many particles belong to the drawing (the rest are the shared city lights); set with the simulation. */
      uMain: { value: 0 },
      uCB: { value: new THREE.Vector3() },
      uCalm: { value: 0 },
      uPointer: { value: new THREE.Vector3(0, -100, 0) },
      uPointerVel: { value: new THREE.Vector3() },
      uPointerR: { value: 1.3 },
      uPointerOn: { value: 0 },
      tPos: { value: null as THREE.Texture | null },
      tVel: { value: null as THREE.Texture | null },
      uExposure: { value: 0.045 },
      uFocus: { value: 13 },
      uAperture: { value: 0.012 },
      uMaxCoc: { value: 26 },
      uRes: { value: new THREE.Vector2(1, 1) },
      uProjScale: { value: 1 },
      uGain: { value: 1 },
      uColumn: { value: -2 },
      uSweep: { value: -1e3 },
      uMode: { value: 0 },
      uRadial: { value: 0 },
      uSmear: { value: 0 },
      uCometA: { value: -1 },
      uCometB: { value: -1 },
      uRing: { value: -1 },
    }),
    [],
  );

  // ---- simulation (built once, from whichever page the site was opened on)
  const firstPlan = useRef(plan);
  const sim = useMemo(() => {
    const p0 = firstPlan.current;
    const gpu = new GPUComputationRenderer(side, side, gl);
    if (!quality.float) gpu.setDataType(THREE.HalfFloatType);
    const pos0 = gpu.createTexture();
    const vel0 = gpu.createTexture();
    const p = pos0.image.data as Float32Array;
    const pose = p0.poses[0]!;
    const rnd = mulberry32(11);
    for (let i = 0; i < n; i++) {
      if (p0.intro && p0.viewer) {
        // The print: the light waits in a deep cloud behind the sheet and is called forward line by line.
        p[i * 4] = (rnd() - 0.5) * 46;
        p[i * 4 + 1] = 0.6 + Math.pow(rnd(), 0.8) * 17;
        p[i * 4 + 2] = -7 - rnd() * 34;
      } else if (p0.intro) {
        // Start scattered in a wide shell around the first scene; they gather into it.
        const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = 9 + rnd() * 26;
        const s = Math.sqrt(1 - u * u);
        p[i * 4] = pose.look[0] + Math.cos(a) * s * r;
        p[i * 4 + 1] = Math.max(0.2, pose.look[1] + u * r * 0.5 + 6);
        p[i * 4 + 2] = pose.look[2] + Math.sin(a) * s * r - 10;
      } else {
        // Any other first page: a small loose cloud where its scene will be; it gathers in a moment
        // (the scene itself is built in the worker meanwhile, so the page never waits for it).
        const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = 2 + rnd() * 6;
        const s = Math.sqrt(1 - u * u);
        p[i * 4] = pose.look[0] + Math.cos(a) * s * r;
        p[i * 4 + 1] = Math.max(0.2, pose.look[1] + u * r * 0.5);
        p[i * 4 + 2] = pose.look[2] + Math.sin(a) * s * r;
      }
      p[i * 4 + 3] = 1;
    }
    const velVar = gpu.addVariable("textureVelocity", VELOCITY_SHADER, vel0);
    const posVar = gpu.addVariable("texturePosition", POSITION_SHADER, pos0);
    gpu.setVariableDependencies(velVar, [posVar, velVar]);
    gpu.setVariableDependencies(posVar, [posVar, velVar]);
    U.uMain.value = n - sharedCount(side);
    const bindU = (v: Variable, keys: (keyof typeof U)[]) => keys.forEach((k) => (v.material.uniforms[k] = U[k]));
    const shared: (keyof typeof U)[] = ["tA0", "tA1", "tB0", "tB1", "uBlend", "uStagger", "uTime", "uDt", "uCalm"];
    bindU(velVar, [...shared, "uK", "uNoise", "uLift", "uCA", "uCB", "uPointer", "uPointerVel", "uPointerR", "uPointerOn", "uSweep", "uMode", "uOffA", "uOffB", "uShift", "uMain"]);
    bindU(posVar, [...shared, "uShift", "uOffA", "uOffB", "uMain"]);
    const err = gpu.init();
    if (err) console.warn("[exposure] simulation unavailable:", err);
    return { gpu, velVar, posVar, ok: !err };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, side]);

  // ---- particles
  const particles = useMemo(() => {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const refs = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      refs[i * 2] = ((i % side) + 0.5) / side;
      refs[i * 2 + 1] = (Math.floor(i / side) + 0.5) / side;
    }
    geo.setAttribute("aRef", new THREE.InstancedBufferAttribute(refs, 2));
    geo.instanceCount = n;
    const mat = new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      transparent: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  }, [U, n, side]);

  // ---- floor: wet asphalt with rough, blurred reflections, sharp puddles and rain on them
  const floor = useMemo(() => {
    const loader = new THREE.TextureLoader();
    // Until each image arrives the floor uses a 1×1 placeholder; the real texture is swapped in on
    // load (an image-less texture would be "marked for update" and warn on every frame until then).
    const placeholder = (v: number) => {
      const t = new THREE.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1);
      t.needsUpdate = true;
      return t;
    };
    const pending: [string, string, boolean][] = [];
    const load = (key: string, url: string, srgb = false) => {
      pending.push([key, url, srgb]);
      return placeholder(key === "tNormal" ? 128 : 60);
    };
    const shader = {
      name: "WetAsphalt",
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        tAlbedo: { value: load("tAlbedo", "/assets/asphalt_diff.jpg", true) as THREE.Texture },
        tNormal: { value: load("tNormal", "/assets/asphalt_nor_gl.jpg") as THREE.Texture },
        tRough: { value: load("tRough", "/assets/asphalt_rough.jpg") as THREE.Texture },
        uMaxLod: { value: 7 },
        uFog: { value: new THREE.Color("#04060c") },
        uWet: { value: 1 },
        uReflect: { value: 1 },
        uTime: { value: 0 },
        // Rain rings on the puddles (set per frame from the weather; not on the smallest budget).
        uRain: { value: 0 },
        // Where the distance haze starts (closer in fog).
        uFogNear: { value: 45 },
      },
      vertexShader: FLOOR_VERT,
      fragmentShader: FLOOR_FRAG,
    };
    const mesh = new Reflector(new THREE.PlaneGeometry(460, 260), {
      textureWidth: 512,
      textureHeight: 512,
      clipBias: 0.002,
      multisample: 0,
      shader,
    });
    const uniforms = (mesh.material as THREE.ShaderMaterial).uniforms;
    for (const [key, url, srgb] of pending)
      loader.load(url, (t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 4;
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.needsUpdate = true;
        (uniforms[key]!.value as THREE.Texture).dispose();
        uniforms[key]!.value = t;
      });
    const rt = mesh.getRenderTarget();
    rt.texture.generateMipmaps = true;
    rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(100, 0, -60);
    mesh.renderOrder = 1;
    return mesh;
  }, []);

  // ---- low mist over the street (not on the smallest budget)
  const mist = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0.022, 0.028, 0.045) } },
      vertexShader: MIST_VERT,
      fragmentShader: MIST_FRAG,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    const g = new THREE.Group();
    for (const y of [0.25, 0.7]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(420, 120), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(100, y, -35);
      m.renderOrder = 1.5;
      g.add(m);
    }
    g.visible = side >= 320;
    return Object.assign(g, { material: mat });
  }, [side]);

  // ---- sky and the ridge behind the star trails
  const sky = useMemo(() => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(500, 32, 16),
      new THREE.ShaderMaterial({
        uniforms: { uTop: { value: new THREE.Color("#02030a") }, uHorizon: { value: new THREE.Color("#0a0f1e") }, uGlow: { value: new THREE.Color("#2a1a10") } },
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = -10;
    return m;
  }, []);
  const ridge = useMemo(() => {
    const shape = new THREE.Shape();
    const x0 = -160, x1 = 360;
    shape.moveTo(x0, -2);
    for (let x = x0; x <= x1; x += 1.5) {
      const h = 7 + Math.sin(x * 0.031) * 5 + Math.sin(x * 0.083 + 1.3) * 2.6 + Math.sin(x * 0.23) * 0.8 + Math.max(0, Math.sin((x - 120) * 0.018)) * 8;
      shape.lineTo(x, h);
    }
    shape.lineTo(x1, -2);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: "#020308" }));
    m.position.z = -175;
    return m;
  }, []);
  const wand = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,240,220,1)");
    grd.addColorStop(0.15, "rgba(255,200,140,0.6)");
    grd.addColorStop(1, "rgba(255,160,80,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    // A short chain of glows between the last two pointer positions, so a fast stroke paints a continuous line.
    const mat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: new THREE.Color(2.2, 1.7, 1.2) });
    const chain = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Sprite(mat);
      sp.renderOrder = 3;
      chain.add(sp);
    }
    return Object.assign(chain, { material: mat, prev: new THREE.Vector3(), cur: new THREE.Vector3() });
  }, []);
  // The point every particle passes through in a hand-over: the (unseen) source of the light shafts.
  // It is never added to the scene; the light-shaft effect renders it into its own mask only.
  const beamCore = useMemo(() => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.7, 1.05), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    m.renderOrder = 2;
    m.visible = false;
    return m;
  }, []);

  // ---- post-processing
  const post = useMemo(() => {
    const composer = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    composer.addPass(new RenderPass(scene, cam));
    // Light shafts from the beam's core while the light travels (high budget only).
    const rays = new GodRaysEffect(cam, beamCore, { density: 0.92, decay: 0.93, weight: 0.22, exposure: 0.35, samples: 36, clampMax: 1, resolutionScale: 0.3, blur: true });
    const raysPass = new EffectPass(cam, rays);
    raysPass.enabled = false;
    if (side >= 512) composer.addPass(raysPass);
    const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.32, luminanceSmoothing: 0.3, intensity: 1.25, radius: 0.8, levels: 8 });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX });
    const noise = new NoiseEffect({ premultiply: true, blendFunction: BlendFunction.SCREEN });
    noise.blendMode.opacity.value = 0.32;
    const vignette = new VignetteEffect({ darkness: 0.6, offset: 0.3 });
    const ca = quality.aberration ? new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.0007, 0.0005), radialModulation: true, modulationOffset: 0.3 }) : null;
    // One full-screen pass for all of them (each separate pass re-reads and re-writes every pixel).
    composer.addPass(new EffectPass(cam, ...[bloom, tone, ...(ca ? [ca] : []), noise, vignette]));
    return { composer, bloom, noise, vignette, ca, rays, raysPass };
  }, [gl, scene, cam, quality.aberration, side, beamCore]);

  useEffect(() => {
    scene.add(sky, ridge, floor, mist, particles, wand);
    gl.toneMapping = THREE.NoToneMapping;
    live.particles = n;
    return () => {
      scene.remove(sky, ridge, floor, mist, particles, wand);
    };
  }, [scene, gl, sky, ridge, floor, mist, particles, wand, beamCore, n]);

  useEffect(() => {
    void dpr; // re-run when the pixel ratio drops, so post buffers and the reflection shrink too
    const ratio = gl.getPixelRatio();
    post.composer.setSize(size.width, size.height);
    // The reflection is rough and blurred: sized by the screen, not its pixel density.
    const rr = Math.min(ratio, 1) * quality.reflectScale;
    floor.getRenderTarget().setSize(Math.round(size.width * rr), Math.round(size.height * rr));
    (floor.material as THREE.ShaderMaterial).uniforms.uMaxLod!.value = Math.log2(Math.max(64, size.height * rr)) - 2.5;
    U.uRes.value.set(size.width * ratio, size.height * ratio);
  }, [size, gl, post, floor, U, quality.reflectScale, dpr]);

  // Per-scene post settings: on the print the paper must not bloom (it would haze the text).
  useEffect(() => {
    const v = !!plan.viewer;
    post.bloom.luminanceMaterial.threshold = v ? 1.25 : 0.32;
    post.bloom.luminanceMaterial.smoothing = v ? 0.25 : 0.3;
    post.vignette.darkness = v ? 0.42 : 0.6;
    post.ca?.offset.set(v ? 0 : 0.0007, v ? 0 : 0.0005);
  }, [plan, post]);

  // Ask the worker for the rest of this page's formations now, and on pages with the gallery, for
  // every project's drawing too, so pointing at a card never waits.
  useEffect(() => {
    plan.formations.forEach((_, i) => want(plan, i));
    if (plan.key === "home" || plan.key.startsWith("gallery:")) for (const g of GALLERY_SCENES) request(`${g}~plain`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);
  useEffect(
    () => () => {
      gone.current = true;
    },
    [],
  );

  useEffect(() => {
    const built = cache.current;
    // "ready" waits for the first frame actually drawn (see the frame loop); the still image stays until then.
    if (!sim.ok) setStatus("failed");
    return () => {
      post.composer.dispose();
      sim.gpu.dispose();
      particles.geometry.dispose();
      (particles.material as THREE.Material).dispose();
      floor.dispose();
      floor.geometry.dispose();
      const fu = (floor.material as THREE.ShaderMaterial).uniforms;
      for (const k of ["tAlbedo", "tNormal", "tRough"]) (fu[k]!.value as THREE.Texture).dispose();
      sky.geometry.dispose();
      (sky.material as THREE.Material).dispose();
      ridge.geometry.dispose();
      (ridge.material as THREE.Material).dispose();
      wand.material.map?.dispose();
      wand.material.dispose();
      mist.children.forEach((m) => (m as THREE.Mesh).geometry.dispose());
      mist.material.dispose();
      beamCore.geometry.dispose();
      (beamCore.material as THREE.Material).dispose();
      built.forEach(disposeTex);
      built.clear();
    };
  }, [sim, post, particles, floor, sky, ridge, wand, mist, beamCore]);

  // ---- per-frame state
  const st = useRef({
    plan: null as EnginePlan | null,
    p: plan.intro ? 0 : live.progress,
    time: 0,
    age: 0,
    printAge: 0,
    pointerPrev: new THREE.Vector3(),
    pointerVel: new THREE.Vector3(),
    boundA: null as FormationTex | null,
    boundB: null as FormationTex | null,
    look: new THREE.Vector3(),
    pos: new THREE.Vector3(),
    camInit: false,
    frameAvg: 16,
    lowered: false,
    /** Frames counted for the resolution step-down, and how many of them ran long. */
    win: { n: 0, slow: 0 },
    offX: 0,
    offY: 0,
    /** A page change in progress: the light leaves `from` and gathers into the new scene. */
    handoff: null as null | { from: FormationTex; look: THREE.Vector3; pos: THREE.Vector3; t: number; cut?: boolean },
    grow: 0,
    skip: false,
    carry: 0,
    capped: 0,
    roll: 0,
    fov: 36,
    pageAge: 0,
    skyAt: -1e9,
    /** The sky's colours for the hour (before the weather), refreshed every few seconds. */
    skyBase: [new THREE.Color(), new THREE.Color(), new THREE.Color()],
    /** The weather as shown, eased toward live.* so changes roll in rather than snap. */
    wx: { cloud: 0, fog: 0, snow: 0, storm: 0 },
    /** Lightning: how bright the current flash is, and when the next strike comes. */
    flash: 0,
    flicker: -1,
    nextBolt: 0,
    ringZ: 0,
    diveZ: 0,
    /** A long scroll hop being carried with the camera: which pair, and how far along it was last frame. */
    ride: null as null | { key: string; e: number },
  });
  const tmp = useMemo(
    () => ({ ray: new THREE.Raycaster(), plane: new THREE.Plane(), v: new THREE.Vector3(), fwd: new THREE.Vector3(), ndc: new THREE.Vector2(), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() }),
    [],
  );

  useEffect(() => {
    // Opt-in test hook (?debug): the engine's uniforms and state, for measurements.
    if (new URLSearchParams(location.search).has("debug")) (window as unknown as { __engine: unknown }).__engine = { U, st, scene, post };
  }, [U, scene, post]);

  const bind = (A: FormationTex, B: FormationTex) => {
    const s = st.current;
    if (s.boundA === A && s.boundB === B) return;
    U.tA0.value = A.t0; U.tA1.value = A.t1; U.tAc.value = A.c;
    U.tB0.value = B.t0; U.tB1.value = B.t1; U.tBc.value = B.c;
    s.boundA = A;
    s.boundB = B;
  };

  useFrame((state, rawDt) => {
    if (!sim.ok || !active || live.paused) return;
    // One waiting texture to the GPU per frame, so no single frame carries a whole scene's upload.
    const up = uploads.current.shift();
    if (up) gl.initTexture(up);
    const s = st.current;
    // Nothing to draw until this page's first scene arrives from the worker.
    if (!s.boundA) {
      const k = Math.round(Math.min(plan.formations.length - 1, Math.max(0, live.progress)));
      const firstTex = want(plan, k);
      if (!firstTex) return;
      bind(firstTex, firstTex);
      if (!live.ready) {
        // One frame with every pass on, while the still image is still up, so the shaders that only
        // run during a transition are compiled now and not mid-animation.
        const rays = post.raysPass.enabled, core = beamCore.visible;
        post.raysPass.enabled = beamCore.visible = true;
        sim.gpu.compute();
        U.tPos.value = sim.gpu.getCurrentRenderTarget(sim.posVar).texture;
        U.tVel.value = sim.gpu.getCurrentRenderTarget(sim.velVar).texture;
        post.composer.render(0);
        post.raysPass.enabled = rays;
        beamCore.visible = core;
        live.ready = true;
        setStatus("ready");
      }
    }
    const now = performance.now();
    const calm = live.calm;

    // ---- a new page: hand the light over from what is on screen now
    const samePage = !!s.plan && s.plan.key === plan.key && s.plan.caseTitle === plan.caseTitle;
    if (s.plan !== plan && samePage) {
      // Same page, new scene in one place (the home gallery's focus): the light moves from what is
      // showing into the new drawing, the way it does between pages.
      const prev = s.plan;
      s.plan = plan;
      const k = Math.round(s.p);
      const changed = !!prev && prev.formations.some((id, j) => id !== plan.formations[j]);
      // Only while that scene is the one resting on screen does the light hand over to the new
      // drawing; mid-scroll the travel between scenes simply carries on toward the new one, so two
      // animations never run at once.
      if (prev && prev.formations[k] !== plan.formations[k] && !calm && Math.abs(s.p - k) < 0.08 && Math.abs(live.progress - k) < 0.08) {
        const showing = U.uBlend.value < 0.5 ? s.boundA : s.boundB;
        if (showing) s.handoff = { from: showing, look: s.look.clone(), pos: s.pos.clone(), t: 0 };
        s.boundA = s.boundB = null;
      } else if (changed) s.boundA = s.boundB = null;
    }
    if (s.plan !== plan) {
      const prev = s.plan;
      s.plan = plan;
      if (prev) {
        const showing = U.uBlend.value < 0.5 ? s.boundA : s.boundB;
        s.handoff = !plan.viewer && showing && !calm ? { from: showing, look: s.look.clone(), pos: s.pos.clone(), t: 0 } : null;
        s.p = Math.min(plan.formations.length - 1, Math.max(0, live.progress));
        s.boundA = s.boundB = null;
      }
      s.pageAge = 0;
      if (plan.viewer) s.printAge = live.skipIntro || calm ? PRINT_DONE : 0;
      live.skipIntro = false;
      s.grow = 0;
      prune(new Set([s.handoff?.from].filter(Boolean) as FormationTex[]));
    }

    // ---- ease off when nothing is happening: half the frame rate, same motion
    const settled = !s.handoff && Math.abs(live.progress - s.p) < 1e-3;
    const starsBuilding = (U.uCometA.value >= 0 || U.uCometB.value >= 0) && s.grow < 1;
    const quiet =
      settled && s.age > 4 && !starsBuilding && now - live.pointer.last > 3000 && now - live.lastScroll > 2000 && (!plan.viewer || s.printAge > PRINT_DONE + 1);
    if (quiet && !s.skip) {
      s.skip = true;
      s.carry += rawDt;
      return;
    }
    s.skip = false;
    const dt = Math.min(Math.max(rawDt + s.carry, 1 / 240), 1 / 24);
    s.carry = 0;
    s.age += dt;
    s.pageAge += dt;
    s.time += dt * (calm ? 0.5 : 1);

    // ---- the sky follows the visitor's clock (checked every few seconds)
    if (now - s.skyAt > 5000) {
      s.skyAt = now;
      const d = new Date();
      live.hour = d.getHours() + d.getMinutes() / 60;
      const w = skyWeights(live.hour);
      s.skyBase.forEach((c, j) => c.copy(SKY.night[j]!).lerp(SKY.deep[j]!, w.deep).lerp(SKY.blue[j]!, w.blue).lerp(SKY.dawn[j]!, w.dawn));
    }

    // ---- the weather: cloud, fog and snow change the sky and the mist; storms bring lightning
    {
      const k = Math.min(1, dt * 0.5);
      s.wx.cloud += (live.cloud - s.wx.cloud) * k;
      s.wx.fog += (live.fog - s.wx.fog) * k;
      s.wx.snow += (live.snow - s.wx.snow) * k;
      s.wx.storm += (live.storm - s.wx.storm) * k;
      // Lightning: a strike every 6 to 15 seconds, a bright flicker and a fainter second one.
      // Never in calm motion, and only ever the sky (and its reflection), never the whole screen.
      if (live.storm > 0.5 && !calm) {
        if (!s.nextBolt) s.nextBolt = now + 2500 + Math.random() * 4000;
        if (now > s.nextBolt) {
          s.flash = 1;
          s.flicker = now + 110 + Math.random() * 90;
          s.nextBolt = now + 6000 + Math.random() * 9000;
          live.bolt = now;
        }
        if (s.flicker > 0 && now > s.flicker) {
          s.flash = Math.max(s.flash, 0.6);
          s.flicker = -1;
        }
      } else s.nextBolt = 0;
      s.flash *= Math.exp(-dt * 9);
      const su = (sky.material as THREE.ShaderMaterial).uniforms;
      (["uTop", "uHorizon", "uGlow"] as const).forEach((key, j) => {
        const c = su[key]!.value as THREE.Color;
        c.copy(s.skyBase[j]!)
          .lerp(WX_SKY.cloud[j]!, s.wx.cloud * 0.75)
          .lerp(WX_SKY.fog[j]!, s.wx.fog)
          .lerp(WX_SKY.snow[j]!, s.wx.snow * 0.7)
          .lerp(WX_SKY.storm[j]!, s.wx.storm * 0.6);
        if (s.flash > 0.002 && j < 2) {
          const f = s.flash * (j === 0 ? 0.35 : 0.6);
          c.r += BOLT.r * f;
          c.g += BOLT.g * f;
          c.b += BOLT.b * f;
        }
      });
      (mist.material.uniforms.uColor!.value as THREE.Color).copy(MIST_BASE).lerp(MIST_FOG, Math.min(1, s.wx.fog + s.wx.snow * 0.3));
      const fu = (floor.material as THREE.ShaderMaterial).uniforms;
      (fu.uFog!.value as THREE.Color).copy(su.uHorizon!.value as THREE.Color).multiplyScalar(0.55);
      fu.uFogNear!.value = 45 - s.wx.fog * 27;
    }

    // ---- the résumé print's timeline
    if (plan.viewer) {
      if (live.replay) {
        live.replay = false;
        s.printAge = 0;
      }
      // A tap, a key or reading skips ahead to the last moments of the development.
      if (live.skipIntro && s.printAge < PRINT_DONE - 0.6) s.printAge = PRINT_DONE - 0.6;
      live.skipIntro = false;
      if (live.viewer.read > 0.2 && s.printAge < PRINT_DONE - 0.6) s.printAge = PRINT_DONE - 0.6;
      s.printAge += dt;
      live.progress = calm || s.printAge >= PRINT_TIMELINE.release ? plan.formations.length - 1 : 0;
      U.uSweep.value = calm ? -1e3 : sweepAt(s.printAge);
      live.age = calm ? 1e3 : s.printAge;
    } else {
      U.uSweep.value = -1e3;
    }

    // ---- where along this page's scenes we are
    const max = plan.formations.length - 1;
    const target = Math.min(max, Math.max(0, live.progress));
    // A long jump (the hero straight to Contact, a dragged scrollbar): hand the light straight to
    // where the page now is, rather than flying through every scene in between.
    if (Math.abs(target - s.p) > 1.2 && !s.handoff && !calm && !plan.viewer) {
      const showing = U.uBlend.value < 0.5 ? s.boundA : s.boundB;
      if (showing) s.handoff = { from: showing, look: s.look.clone(), pos: s.pos.clone(), t: 0 };
      s.p = target;
      s.boundA = s.boundB = null;
    } else if (s.handoff && Math.abs(target - s.p) > 1.2) s.p = target;
    // Move on only once every formation between here and there has arrived from the worker;
    // until then the scene holds still rather than snapping later.
    let ready = true;
    const lo = Math.max(0, Math.floor(Math.min(s.p, target)));
    const hi = Math.min(max, Math.floor(Math.max(s.p, target)) + 1);
    for (let k = lo; k <= hi; k++) if (!want(plan, k)) ready = false;
    if (ready) {
      s.p += (target - s.p) * (1 - Math.exp(-dt * (calm ? 20 : 4.5)));
      if (Math.abs(target - s.p) < 1e-4) s.p = target;
    }
    const i = Math.min(Math.floor(s.p), Math.max(0, max - 1));
    const f = max === 0 ? 0 : s.p - i;
    const blend = holdRemap(f);
    let mode: TransitionMode = calm ? "beam" : plan.transitions?.[i] ?? "beam";
    const pa = plan.poses[i]!, pb = plan.poses[Math.min(i + 1, max)]!;
    const A = want(plan, i), B = want(plan, Math.min(i + 1, max));
    const idA = plan.formations[i], idB = plan.formations[Math.min(i + 1, max)];

    let cometA = idA === "stars", cometB = idB === "stars";
    const toB = blend >= 0.5;
    const handTo = toB ? B : A;
    if (s.handoff && !handTo) {
      // The next scene is still being built: keep showing where the light is coming from.
      bind(s.handoff.from, s.handoff.from);
      U.uBlend.value = 0;
      U.uCA.value.copy(s.handoff.look);
      U.uCB.value.copy(s.handoff.look);
      cometA = cometB = false;
      mode = "beam";
    } else if (s.handoff && handTo) {
      // From the previous page's scene into this page's current one.
      s.handoff.t = Math.min(1, s.handoff.t + dt / HANDOFF_SECONDS);
      bind(s.handoff.from, handTo);
      U.uBlend.value = smooth(s.handoff.t);
      U.uCA.value.copy(s.handoff.look);
      U.uCB.value.set(...(toB ? pb : pa).look);
      cometA = false;
      cometB = (toB ? idB : idA) === "stars";
      // After a camera cut the scenes share a place: travel straight, not through one beam point.
      mode = s.handoff.cut ? "morph" : "beam";
      if (s.handoff.t >= 1) {
        s.handoff = null;
        s.boundA = s.boundB = null;
      }
    } else if (A && B) {
      bind(A, B);
      U.uBlend.value = blend;
      U.uCA.value.set(...pa.look);
      U.uCB.value.set(...pb.look);
    } else if (A || B) {
      // Only one side has arrived: show what there is, still.
      const only = (A ?? B)!;
      bind(only, only);
      U.uBlend.value = 0;
      U.uCA.value.set(...(A ? pa : pb).look);
      U.uCB.value.copy(U.uCA.value);
    }
    if (plan.viewer) {
      // On the print, the written light lifts off into a point above the sheet before it spreads out.
      U.uCA.value.set(PRINT.cx, PRINT_TOP + 1.6, PRINT.cz + 1.2);
      U.uCB.value.copy(U.uCA.value);
    }
    const transit = Math.sin(Math.PI * U.uBlend.value);
    live.transit = calm ? 0 : transit;
    U.uTime.value = s.time;
    U.uDt.value = dt;
    U.uCalm.value = calm ? 1 : 0;
    U.uMode.value = MODE_ID[mode];
    U.uRadial.value = mode === "zoom" ? transit : 0;
    U.uSmear.value = mode === "smear" ? transit : 0;

    // ---- star stacking: a star field builds its arcs up while it is on screen (comet mode)
    const showingStars = (cometA && U.uBlend.value < 0.5) || (cometB && U.uBlend.value >= 0.5);
    if (calm) s.grow = 1;
    else if (showingStars) s.grow = Math.min(1, s.grow + dt / 2.8);
    else if (!cometA && !cometB) s.grow = 0;
    U.uCometA.value = cometA ? s.grow : -1;
    U.uCometB.value = cometB ? s.grow : -1;

    // the opening: particles drift in slowly, then lock on (only on the page the site was opened on)
    const opening = !!plan.intro && plan === firstPlan.current;
    const intro = opening ? smooth(clamp01(((plan.viewer ? s.printAge : s.age) - 0.15) / 2.4)) : 1;
    U.uK.value = 1.5 + 58.5 * intro * intro;
    U.uNoise.value = 0.1 + (1 - intro) * (plan.viewer ? 0.7 : 2.4);

    // ---- camera: interpolate the two poses, with a little arc and pointer parallax
    const e = smooth(blend);
    const aspect = size.width / size.height;
    const pos = tmp.a.set(...pa.pos).lerp(tmp.v.set(...pb.pos), e);
    const look = tmp.b.set(...pa.look).lerp(tmp.v.set(...pb.look), e);
    const fit = pa.fit + (pb.fit - pa.fit) * e;
    const travel = Math.hypot(pb.pos[0] - pa.pos[0], pb.pos[2] - pa.pos[2]);
    // A long hop while scrolling (the gallery's project far down the street, then the star trails):
    // flying the camera there would drag every particle past the lens as a smear. Instead the two
    // drawings ride with the camera, so on screen one re-forms into the other in place while the
    // street slides by behind them.
    const hopD = tmp.c.set(pb.look[0] - pa.look[0], pb.look[1] - pa.look[1], pb.look[2] - pa.look[2]);
    const carried = !calm && !plan.viewer && !s.handoff && !!A && !!B && A !== B && hopD.length() > CUT_HOP;
    if (carried) {
      const key = `${idA}>${idB}`;
      const prevE = s.ride && s.ride.key === key ? s.ride.e : e;
      U.uOffA.value.copy(hopD).multiplyScalar(e);
      U.uOffB.value.copy(hopD).multiplyScalar(e - 1);
      U.uShift.value.copy(hopD).multiplyScalar(e - prevE);
      s.ride = { key, e };
    } else {
      s.ride = null;
      U.uOffB.value.set(0, 0, 0);
    }
    pos.y += Math.sin(Math.PI * e) * Math.min(travel * 0.05, 3);
    // Frame the scene: on wide screens it must fit in the right ~63% (the text owns the left),
    // on narrow screens across the full width, in the upper part of the screen.
    const wide = aspect > 1.15;
    const fd = plan.frame ?? { usable: 0.58, centre: 0.36, raise: 0 };
    const fa = pa.frame ?? fd, fb = pb.frame ?? fd;
    const fr = { usable: fa.usable + (fb.usable - fa.usable) * e, centre: fa.centre + (fb.centre - fa.centre) * e, raise: fa.raise + (fb.raise - fa.raise) * e };
    const usable = wide ? fr.usable : 0.94;
    const halfV = THREE.MathUtils.degToRad(36 / 2);
    const dist = pos.distanceTo(look);
    const need = fit / usable / (2 * Math.tan(halfV) * aspect);
    const d = Math.max(dist, need);
    if (d > dist) pos.sub(look).multiplyScalar(d / dist).add(look);
    const offX = wide ? fr.centre : 0;
    const offY = wide ? fr.raise * 2 : 0.34;
    s.offX += (offX - s.offX) * (calm ? 1 : 1 - Math.exp(-dt * 6));
    s.offY += (offY - s.offY) * (calm ? 1 : 1 - Math.exp(-dt * 6));
    U.uColumn.value = wide && plan.formations.length > 1 ? fr.centre - fr.usable : -2;
    const ra = pa.reflect ?? 1, rb = pb.reflect ?? 1;
    const fu = (floor.material as THREE.ShaderMaterial).uniforms;
    fu.uReflect!.value = ra + (rb - ra) * e;
    fu.uTime!.value = s.time;
    fu.uRain!.value += ((calm || side < 320 ? 0 : live.rain) - fu.uRain!.value) * Math.min(1, dt * 0.8);
    mist.material.uniforms.uTime!.value = s.time;
    // The pointer (or, on phones, the tilt of the device) moves the camera a little.
    const usePointer = live.pointer.inside && !calm;
    const px = usePointer ? live.pointer.x : live.tilt.on && !calm ? live.tilt.x : 0;
    const py = usePointer ? live.pointer.y : live.tilt.on && !calm ? live.tilt.y : 0;
    if (plan.viewer) {
      // The print: look at the point of the page being read, square to the sheet, at the distance
      // that gives the wanted pixels per point. No view offset; the page is centred.
      const v = viewOf(live.viewer, size.width, size.height);
      const dPrint = size.height / v.s / 100 / (2 * Math.tan(halfV));
      const lx = (v.x - 306) / 100, ly = (396 - v.y) / 100;
      const c = Math.cos(PRINT.lean), sn = Math.sin(PRINT.lean);
      look.set(PRINT.cx + lx, PRINT.cy + ly * c, PRINT.cz - ly * sn);
      pos.set(0, sn, c).multiplyScalar(dPrint).add(look);
      const sway = 1 - live.viewer.read;
      pos.x += px * 0.45 * sway;
      pos.y += py * 0.25 * sway;
      s.offX = s.offY = 0;
      U.uColumn.value = -2;
    } else {
      pos.x += px * 0.55;
      pos.y += py * 0.3;
    }
    // Experience rings: brighten the chosen role; clicking it brings the camera in to its label.
    const showingStarsNow = (blend < 0.5 ? idA : idB) === "stars" && !s.handoff;
    U.uRing.value = showingStarsNow ? live.ring : -1;
    s.ringZ += ((showingStarsNow && live.ringZoom && live.ring >= 0 ? 1 : 0) - s.ringZ) * (calm ? 1 : 1 - Math.exp(-dt * 3));
    if (s.ringZ > 0.001 && live.ring >= 0) {
      const r = ROLE_RINGS[live.ring]!.r;
      tmp.c.set(STAR_POLE[0], STAR_POLE[1] + r * 0.82, STAR_POLE[2]);
      const ez = smooth(s.ringZ);
      look.lerp(tmp.c, ez);
      pos.lerp(tmp.c.clone().add(new THREE.Vector3(0, -2, 26)), ez * 0.8);
    }
    // Diving into a contact-sheet frame (the page then opens that project).
    const diveT = (now - live.dive.start) / 850;
    s.diveZ = live.dive.frame >= 0 && diveT >= 0 && diveT < 1.6 && (blend < 0.5 ? idA : idB) === "sheet" ? Math.min(1, diveT) : 0;
    if (s.diveZ > 0) {
      const [fx, fy] = sheetFrameCentre(live.dive.frame);
      const ez = s.diveZ * s.diveZ * (3 - 2 * s.diveZ);
      tmp.c.set(fx, fy, 0);
      look.lerp(tmp.c, ez);
      pos.lerp(tmp.c.clone().add(new THREE.Vector3(0, 0, SHEET_FRAME.h * 0.9)), ez);
    }
    // During a page change the camera travels with the light, arcing up over long distances.
    if (s.handoff) {
      const he = smooth(s.handoff.t);
      const hop = s.handoff.look.distanceTo(look);
      // A long way down the street (the hero straight to Contact): flying the camera there drags
      // the light past the lens as a blur, so the camera cuts to the new place, as the page did,
      // and the light streams in from where it was. Short hops keep the glide.
      if (s.handoff.cut === undefined) {
        s.handoff.cut = hop > CUT_HOP;
        if (s.handoff.cut) {
          // Carry the drawing that's on screen to the new place with the camera, then let it
          // re-form there into the new one.
          const d = tmp.v.copy(look).sub(s.handoff.look);
          U.uShift.value.copy(d);
          U.uOffA.value.copy(d);
          s.handoff.look.add(d);
          s.handoff.pos.add(d);
          s.camInit = false;
          // The framing cuts too (the gallery sits left, most scenes right), so nothing slides across.
          s.offX = offX;
          s.offY = offY;
        }
      }
      if (!s.handoff.cut) {
        look.lerpVectors(s.handoff.look, look, he);
        pos.lerpVectors(s.handoff.pos, pos, he);
        pos.y += Math.sin(Math.PI * he) * Math.min(hop * 0.06, 4);
      }
    }
    // Intentional camera movement: a quick pan with a little shake while the light is dragged.
    if (mode === "smear") look.x += transit * fit * 0.1 + Math.sin(s.time * 23.0) * transit * fit * 0.012;
    // Riding drawings are placed by the eased scroll itself, so the camera must keep exact pace with them.
    const k = calm || carried ? 1 : 1 - Math.exp(-dt * 6);
    if (!s.camInit) {
      s.pos.copy(pos);
      s.look.copy(look);
      s.camInit = true;
    }
    s.pos.lerp(pos, k);
    s.look.lerp(look, k);
    if (opening && !calm && !plan.viewer) s.pos.z += (1 - intro) * 4;
    cam.position.copy(s.pos);
    cam.lookAt(s.look);
    // Spiral: the camera rolls. Zoom burst: the lens zooms in and back out.
    const rollTo = mode === "spiral" ? transit * (carried ? 0.16 : 0.3) : 0;
    s.roll += (rollTo - s.roll) * (calm ? 1 : 1 - Math.exp(-dt * 5));
    if (Math.abs(s.roll) > 1e-4) cam.rotateZ(s.roll);
    const fovTo = mode === "zoom" ? 36 * (1 - 0.42 * transit) : 36;
    s.fov += (fovTo - s.fov) * (calm ? 1 : 1 - Math.exp(-dt * 7));
    if (Math.abs(cam.fov - s.fov) > 1e-3) {
      cam.fov = s.fov;
      cam.updateProjectionMatrix();
    }
    if (plan.viewer) cam.clearViewOffset();
    else cam.setViewOffset(size.width, size.height, (-s.offX * size.width) / 2, (s.offY * size.height) / 2, size.width, size.height);
    cam.updateMatrixWorld();

    // ---- the camera panel and the shutter
    const ce = cameraEffect(live.camera);
    const curHalfV = THREE.MathUtils.degToRad(cam.fov / 2);
    // A scene without a set focus is sharp at the drawing, wherever the framing has put the camera
    // (the gallery's narrow frame stands it well back from its pose's distance).
    const seen = s.pos.distanceTo(s.look);
    const focus = (pa.focus ?? seen) * (1 - e) + (pb.focus ?? seen) * e;
    // When the camera moves in to a ring or a frame, focus follows it.
    const near = s.ringZ > 0.001 || s.diveZ > 0 ? s.pos.distanceTo(s.look) : focus;
    U.uFocus.value = focus + (near - focus) * Math.max(smooth(s.ringZ), s.diveZ);
    U.uAperture.value = (0.011 + transit * 0.005 + (1 - intro) * (plan.viewer ? 0.004 : 0.03)) * ce.blur;
    U.uProjScale.value = U.uRes.value.y / (2 * Math.tan(curHalfV));
    U.uMaxCoc.value = 28 * (U.uRes.value.y / 900) * Math.max(1, ce.blur * 0.8);
    // In flight the light spreads over the whole frame; hold its brightness (and its bloom) down so it never washes out.
    // "lumos" typed anywhere: everything burns brighter for a few seconds. The 404 opens overexposed.
    const lumos = Math.max(0, 1 - (now - live.lumos) / 3500);
    const over = plan.overexpose && !calm ? 1 + 9 * Math.exp(-s.pageAge / 0.9) : 1;
    U.uGain.value = ce.gain * (1 - transit * (carried ? 0.55 : 0.4)) * (1 + 1.8 * Math.sin(Math.PI * Math.min(1, lumos * 1.4)) * (lumos > 0 ? 1 : 0)) * over;
    post.bloom.intensity = (plan.viewer ? 1.15 : 1.25) * (1 - 0.5 * transit) * (plan.overexpose ? 1 + 1.5 * Math.exp(-s.pageAge / 1.2) : 1);
    post.noise.blendMode.opacity.value = (plan.viewer ? 0.18 : 0.32) * (ce.grain / 0.32);

    U.uExposure.value = 0.045 * ce.streak;

    // ---- the light wand: the pointer, projected onto the focal plane
    const since = (now - live.pointer.last) / 1000;
    const on = live.pointer.inside && !calm ? clamp01(1.6 - since) : 0;
    tmp.ndc.set(live.pointer.x, live.pointer.y);
    tmp.ray.setFromCamera(tmp.ndc, cam);
    cam.getWorldDirection(tmp.fwd);
    tmp.plane.setFromNormalAndCoplanarPoint(tmp.fwd, s.look);
    if (tmp.ray.ray.intersectPlane(tmp.plane, tmp.v)) {
      s.pointerVel.subVectors(tmp.v, s.pointerPrev).divideScalar(dt).clampLength(0, 30);
      U.uPointerVel.value.lerp(s.pointerVel, 0.3);
      s.pointerPrev.copy(tmp.v);
      U.uPointer.value.copy(tmp.v);
      wand.prev.copy(wand.cur);
      wand.cur.copy(tmp.v);
      wand.children.forEach((sp, j) => sp.position.lerpVectors(wand.prev, wand.cur, j / (wand.children.length - 1)));
    }
    U.uPointerOn.value = on;
    U.uPointerR.value = 0.9 + fit * 0.04;
    wand.material.color.setRGB(2.2, 1.7, 1.2);
    wand.children.forEach((sp, j) => sp.scale.setScalar(0.03 * fit * (j === wand.children.length - 1 ? 1 : 0.6)));
    wand.material.opacity = on * 0.375 * (1 - 0.85 * live.overPrint);
    wand.visible = on > 0.01;

    // ---- light shafts from the beam's core while the light is in flight
    const raysOn = side >= 512 && !calm && mode === "beam" && transit > 0.04 && !plan.viewer;
    post.raysPass.enabled = raysOn;
    beamCore.visible = raysOn;
    if (raysOn) {
      tmp.c.copy(U.uCA.value).lerp(U.uCB.value, 0.5);
      tmp.c.y += U.uLift.value;
      beamCore.position.copy(tmp.c);
      beamCore.scale.setScalar(0.6 + transit * 1.6);
      (beamCore.material as THREE.MeshBasicMaterial).opacity = transit;
      post.rays.blendMode.opacity.value = transit * 0.6;
    }

    // ---- simulate, then render
    if (!s.handoff?.cut && !s.ride) U.uOffA.value.set(0, 0, 0);
    sim.gpu.compute();
    U.uShift.value.set(0, 0, 0);
    U.tPos.value = sim.gpu.getCurrentRenderTarget(sim.posVar).texture;
    U.tVel.value = sim.gpu.getCurrentRenderTarget(sim.velVar).texture;
    post.composer.render(dt);

    // ---- frame timing and the slow-device fallback
    s.frameAvg += (rawDt * 1000 - s.frameAvg) * 0.05;
    live.frameMs = s.frameAvg;
    // iPhones in Low Power Mode hold animation at a steady 30 fps: that's a cap, not a slow GPU.
    const capped = Math.abs(rawDt * 1000 - 33.3) < 2.5;
    s.capped += ((capped ? 1 : 0) - s.capped) * 0.05;
    // Resolution steps down when too many frames run long, counted over a short window (transitions
    // are brief, so an average would hide them): 1.6 → 1.25 → 1. Glowing particles under bloom look
    // the same at the lower density; the page's text isn't affected. It never steps back up.
    if (s.age > 2 && s.capped < 0.7) {
      s.win.n++;
      if (rawDt * 1000 > 24) s.win.slow++;
      if (s.win.n >= 60) {
        const cur = state.viewport.dpr;
        if (s.win.slow / s.win.n > 0.3 && cur > 1.01) {
          const next = cur > 1.3 ? 1.25 : 1;
          state.setDpr(next);
          s.lowered = next <= 1;
        }
        s.win.n = s.win.slow = 0;
      }
    }
  }, 1);

  return null;
}

export { POSES };
