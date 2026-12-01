"use client";

import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "@/lib/engine/live";

/**
 * Rain and snow: thin streaks (or soft flakes) falling through the light near the camera,
 * caught by the shutter. Each one's path comes from its seed and the time, so it costs nothing
 * on the CPU. The wind leans the rain and carries the snow sideways. Off in calm mode and on the
 * smallest budget.
 */
const VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uAmount;
uniform float uSnow;
uniform float uWind;
uniform vec3 uCam;
uniform vec2 uRes;
varying vec2 vL;
varying float vHalf;
varying float vHw;
varying float vA;
const vec3 BOX = vec3(26.0, 14.0, 26.0);
void main() {
  // Only as many drops as the weather asks for: a drizzle is sparse, a downpour isn't.
  if (aSeed.y > uAmount) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float speed = mix(9.0 + aSeed.w * 5.0, 0.9 + aSeed.w * 0.7, uSnow);
  float fall = fract(aSeed.y * 7.31 + uTime * speed / BOX.y);
  vec3 p = vec3(aSeed.x, 1.0 - fall, aSeed.z) * BOX;
  // Wind carries everything sideways; snow also drifts and sways.
  float drift = uWind * mix(1.2, 2.2, uSnow);
  float sway = uSnow * sin(uTime * (0.6 + aSeed.w) + aSeed.z * 40.0) * 0.5;
  p.x += drift * fall * BOX.y / max(speed, 0.5) * 0.35 + sway;
  // The volume follows the camera (wrapping), so it is always around the viewer.
  vec3 origin = uCam - vec3(BOX.x * 0.5, 2.0, BOX.z * 0.75);
  p.xz = origin.xz + mod(p.xz - origin.xz, BOX.xz);
  p.y += max(0.0, origin.y);
  vec3 v = vec3(-0.6 + uWind * 6.0 * (1.0 - uSnow) + uSnow * (drift + cos(uTime + aSeed.z * 40.0) * 0.3), -speed, 0.0);
  float trail = mix(0.014 + 0.012 * aSeed.x, 0.02, uSnow);
  vec4 h = projectionMatrix * viewMatrix * vec4(p, 1.0);
  vec4 t = projectionMatrix * viewMatrix * vec4(p - v * trail, 1.0);
  float depth = h.w;
  if (depth < 0.6 || p.y < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 half_ = 0.5 * uRes;
  vec2 hs = h.xy / h.w * half_;
  vec2 ts = t.w > 0.05 ? t.xy / t.w * half_ : hs;
  vec2 d = hs - ts;
  float len = min(length(d), uRes.y * 0.06);
  vec2 dir = len > 0.001 ? d / max(length(d), 1e-4) : vec2(0.0, 1.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  // Flakes are round and bigger when close; rain is a hairline.
  float hw = mix(0.7, (1.2 + aSeed.x * 1.6) * clamp(6.0 / depth, 0.5, 2.2) * (uRes.y / 900.0), uSnow);
  vec2 c = hs - dir * len * 0.5;
  vec2 local = vec2(position.x * (len * 0.5 + hw), position.y * hw);
  vL = local;
  vHalf = len * 0.5;
  vHw = hw;
  float level = mix(1.0, 2.4, uSnow);
  vA = level * smoothstep(0.6, 3.0, depth) * (1.0 - smoothstep(14.0, 26.0, depth)) * (0.4 + aSeed.w * 0.6);
  gl_Position = vec4((c + dir * local.x + nrm * local.y) / half_ * h.w, h.z, h.w);
}
`;
const FRAG = /* glsl */ `
uniform float uSnow;
uniform float uFade;
varying vec2 vL;
varying float vHalf;
varying float vHw;
varying float vA;
void main() {
  float dx = max(abs(vL.x) - vHalf, 0.0);
  float r = length(vec2(dx, vL.y)) / vHw;
  if (r > 1.0) discard;
  vec3 tint = mix(vec3(0.2, 0.23, 0.29), vec3(0.34, 0.36, 0.42), uSnow);
  float shape = mix(1.0 - r, exp(-r * r * 2.5), uSnow);
  gl_FragColor = vec4(tint * vA * uFade * shape, 1.0);
}
`;

export default function Rain({ budget }: { budget: number }) {
  const { scene, size, gl, camera } = useThree();
  const count = budget >= 512 ? 9000 : budget >= 320 ? 4500 : 0;
  const mesh = useMemo(() => {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const seeds = new Float32Array(Math.max(1, count) * 4);
    let a = 987654;
    const rnd = () => (a = (a * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();
    geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
    geo.instanceCount = count;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAmount: { value: 0 },
        uSnow: { value: 0 },
        uWind: { value: 0 },
        uFade: { value: 0 },
        uCam: { value: new THREE.Vector3() },
        uRes: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.renderOrder = 3;
    m.visible = false;
    return m;
  }, [count]);
  useEffect(() => {
    scene.add(mesh);
    return () => {
      scene.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    };
  }, [scene, mesh]);
  useEffect(() => {
    const r = gl.getPixelRatio();
    ((mesh.material as THREE.ShaderMaterial).uniforms.uRes!.value as THREE.Vector2).set(size.width * r, size.height * r);
  }, [size, gl, mesh]);
  useFrame((_, dt) => {
    if (live.paused) return;
    const u = (mesh.material as THREE.ShaderMaterial).uniforms;
    const on = count && !live.calm;
    // Rain and snow share the drops: switching between them fades out, swaps, and fades back in.
    const snowing = live.snow > 0;
    const want = on ? Math.max(live.rain, live.snow) : 0;
    const mode = snowing ? 1 : 0;
    const k = Math.min(1, dt * 0.8);
    if (u.uSnow!.value !== mode) {
      u.uFade!.value = Math.max(0, u.uFade!.value - dt * 1.5);
      if (u.uFade!.value <= 0.01) u.uSnow!.value = mode;
    } else u.uFade!.value += ((want > 0 ? 1 : 0) - u.uFade!.value) * k;
    // Each drop has a threshold (its seed), so the amount sets how many fall.
    u.uAmount!.value += (Math.min(1, want * 0.9 + (want > 0 ? 0.1 : 0)) - u.uAmount!.value) * k;
    u.uWind!.value += (live.wind - u.uWind!.value) * k;
    u.uTime!.value += dt;
    (u.uCam!.value as THREE.Vector3).copy(camera.position);
    mesh.visible = u.uFade!.value > 0.003 && u.uAmount!.value > 0.003;
  });
  return null;
}
