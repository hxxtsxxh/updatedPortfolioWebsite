/** GLSL shared by the simulation and the particle renderer. */
export const COMMON = /* glsl */ `
uniform sampler2D tA0;
uniform sampler2D tA1;
uniform sampler2D tB0;
uniform sampler2D tB1;
uniform float uBlend;
uniform float uStagger;
uniform float uTime;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 targetOf(vec4 a, vec4 b, float time) {
  if (a.w == 0.0) return a.xyz;
  if (a.w > 0.0) return mix(a.xyz, b.xyz, fract(b.w + time * a.w));
  float ang = b.y - time * a.w;
  vec3 l = vec3(cos(ang) * b.x, sin(ang) * b.x, 0.0);
  float ct = cos(b.z), st = sin(b.z);
  l = vec3(l.x, l.y * ct, l.y * st);
  float cy = cos(b.w), sy = sin(b.w);
  l = vec3(l.x * cy + l.z * sy, l.y, -l.x * sy + l.z * cy);
  return a.xyz + l;
}

float flowFade(vec4 a, vec4 b, float time) {
  if (a.w <= 0.0) return 1.0;
  float s = fract(b.w + time * a.w);
  return smoothstep(0.0, 0.07, s) * smoothstep(1.0, 0.93, s);
}

/** Per-particle handover weight from formation A to B, staggered so streams form. */
float weightOf(vec2 uv) {
  float h = hash12(uv * 1024.0 + 3.1);
  float x = uBlend * (1.0 + uStagger) - uStagger * h;
  return smoothstep(0.0, 1.0, clamp(x, 0.0, 1.0));
}
`;

const NOISE = /* glsl */ `
vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + 2.0 * C.xxx;
  vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 1.0 / 7.0;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
vec3 curl(vec3 p) {
  const float e = 0.1;
  vec3 dx = vec3(e, 0.0, 0.0), dy = vec3(0.0, e, 0.0), dz = vec3(0.0, 0.0, e);
  vec3 a = vec3(snoise(p), snoise(p + vec3(31.3, 17.1, 5.7)), snoise(p + vec3(-11.9, 47.3, 23.1)));
  vec3 ax = vec3(snoise(p + dx), snoise(p + dx + vec3(31.3, 17.1, 5.7)), snoise(p + dx + vec3(-11.9, 47.3, 23.1)));
  vec3 ay = vec3(snoise(p + dy), snoise(p + dy + vec3(31.3, 17.1, 5.7)), snoise(p + dy + vec3(-11.9, 47.3, 23.1)));
  vec3 az = vec3(snoise(p + dz), snoise(p + dz + vec3(31.3, 17.1, 5.7)), snoise(p + dz + vec3(-11.9, 47.3, 23.1)));
  return vec3((ay.z - a.z) - (az.y - a.y), (az.x - a.x) - (ax.z - a.z), (ax.y - a.y) - (ay.x - a.x)) / e;
}
`;

export const VELOCITY_SHADER = /* glsl */ `
${COMMON}
${NOISE}
uniform float uDt;
uniform float uK;
uniform float uNoise;
uniform float uLift;
uniform float uCalm;
uniform vec3 uCA;
uniform vec3 uCB;
uniform vec3 uPointer;
uniform vec3 uPointerVel;
uniform float uPointerR;
uniform float uPointerOn;
uniform float uSweep;
/** How the light travels between scenes: 0 one beam, 1 zoom burst (straight), 2 spiral, 3 camera-movement smear, 4 straight morph in place (after a camera cut). */
uniform float uMode;
/** A drawing carried along with a camera cut: offset for scene A's own particles (not the shared city lights). */
uniform vec3 uOffA;
uniform vec3 uOffB;
uniform vec3 uShift;
uniform float uMain;

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 pos = texture2D(texturePosition, uv).xyz;
  vec3 vel = texture2D(textureVelocity, uv).xyz;
  float w = weightOf(uv);
  vec3 ta = targetOf(texture2D(tA0, uv), texture2D(tA1, uv), uTime);
  vec3 tb = targetOf(texture2D(tB0, uv), texture2D(tB1, uv), uTime);
  // On a camera cut (or a long hop carried with the camera) the drawings move with the camera:
  // their targets, and (this one step) where they are.
  if (floor(gl_FragCoord.y) * resolution.x + floor(gl_FragCoord.x) < uMain) {
    ta += uOffA;
    tb += uOffB;
    pos += uShift;
  }
  float transit = sin(3.14159265 * w);
  float d = distance(ta, tb);
  // Between scenes every particle passes through one shared point, so the
  // hand-over reads as a single beam of light that fans out again.
  vec3 jitter = (vec3(hash12(uv * 913.1), hash12(uv * 377.7 + 1.3), hash12(uv * 211.9 + 7.1)) - 0.5);
  vec3 c = mix(uCA, uCB, 0.5) + vec3(0.0, uLift, 0.0) + jitter * (0.5 + 0.02 * d);
  float iw = 1.0 - w;
  vec3 tgt = d > 1.5 ? iw * iw * ta + 2.0 * iw * w * c + w * w * tb : mix(ta, tb, w);
  if (uMode > 0.5 && d > 1.5) {
    tgt = mix(ta, tb, w);
    if (uMode > 1.5 && uMode < 2.5) {
      // Spiral: every particle corkscrews around the line between its two places.
      vec3 n = normalize(tb - ta);
      vec3 u = normalize(cross(n, abs(n.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
      vec3 v = cross(n, u);
      float a = w * 12.566 + hash12(uv * 51.7) * 6.283;
      tgt += (u * cos(a) + v * sin(a)) * transit * min(d * 0.1, 3.2);
    } else if (uMode > 2.5 && uMode < 3.5) {
      // Smear: the light is dragged sideways, the way a moving camera drags it.
      tgt.x += transit * (hash12(uv * 77.3) - 0.3) * min(d * 0.25, 8.0);
    }
  }
  float k = uK * mix(1.0, 0.6, transit);
  // A writing sweep (the résumé print): only targets above it pull their particles in yet.
  float act = smoothstep(uSweep - 0.35, uSweep + 0.05, ta.y);
  k *= mix(0.004, 1.0, act);
  vec3 acc = (tgt - pos) * k - vel * 2.0 * sqrt(k) * 0.82;
  float turb = uNoise + transit * min(d, 30.0) * 0.06;
  if (turb > 0.001) acc += curl(pos * 0.16 + vec3(0.0, uTime * 0.06, uTime * 0.03)) * turb * (1.0 - uCalm);
  vec3 dp = pos - uPointer;
  float f = exp(-dot(dp, dp) / (uPointerR * uPointerR)) * uPointerOn * (1.0 - uCalm);
  if (f > 0.001) {
    vec3 n = normalize(dp + vec3(1e-4));
    acc += (uPointerVel * 7.0 + n * 10.0 + cross(n, vec3(0.0, 0.0, 1.0)) * 8.0) * f;
  }
  vel += acc * uDt;
  gl_FragColor = vec4(vel, 1.0);
}
`;

export const POSITION_SHADER = /* glsl */ `
${COMMON}
uniform float uDt;
uniform float uCalm;
/** A camera cut: a one-step shift that carries the drawing to the new place, and its offset after. */
uniform vec3 uShift;
uniform vec3 uOffA;
uniform vec3 uOffB;
uniform float uMain;

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 pos = texture2D(texturePosition, uv).xyz;
  vec3 vel = texture2D(textureVelocity, uv).xyz;
  bool own = floor(gl_FragCoord.y) * resolution.x + floor(gl_FragCoord.x) < uMain;
  if (own) pos += uShift;
  vec3 offA = own ? uOffA : vec3(0.0);
  vec3 offB = own ? uOffB : vec3(0.0);
  pos += vel * uDt;
  float w = weightOf(uv);
  vec4 a0 = texture2D(tA0, uv), a1 = texture2D(tA1, uv), b0 = texture2D(tB0, uv), b1 = texture2D(tB1, uv);
  vec3 now = mix(targetOf(a0, a1, uTime) + offA, targetOf(b0, b1, uTime) + offB, w);
  vec3 prev = mix(targetOf(a0, a1, uTime - uDt) + offA, targetOf(b0, b1, uTime - uDt) + offB, w);
  // A flowing particle reached the end of its run: carry it back to the start unseen.
  if (distance(now, prev) > 0.4 && distance(pos, prev) < 1.5) pos += now - prev;
  if (uCalm > 0.5) pos = now;
  gl_FragColor = vec4(pos, 1.0);
}
`;

export const PARTICLE_VERT = /* glsl */ `
${COMMON}
attribute vec2 aRef;
uniform sampler2D tPos;
uniform sampler2D tVel;
uniform sampler2D tAc;
uniform sampler2D tBc;
uniform float uExposure;
uniform float uFocus;
uniform float uAperture;
uniform float uMaxCoc;
uniform vec2 uRes;
uniform float uProjScale;
uniform vec3 uPointer;
uniform float uPointerOn;
uniform float uGain;
uniform float uCalm;
uniform float uColumn;
/** The transition style (see the velocity shader); anything but the beam spreads light across the frame. */
uniform float uMode;
/** Zoom burst: pulls each streak's tail toward the centre of the frame (0 = off). */
uniform float uRadial;
/** Camera-movement smear: stretches streaks sideways (0 = off). */
uniform float uSmear;
/** Star stacking: how far each formation's star arcs have built up (−1 = not a star field). */
uniform float uCometA;
uniform float uCometB;
/** Experience rings: which role's ring is brightened (-1 none). */
uniform float uRing;

varying vec2 vL;
varying float vHalf;
varying float vHw;
varying vec3 vCol;
varying float vBok;

void main() {
  vec3 pos = texture2D(tPos, aRef).xyz;
  vec3 vel = texture2D(tVel, aRef).xyz;
  float w = weightOf(aRef);
  vec4 a0 = texture2D(tA0, aRef), a1 = texture2D(tA1, aRef), b0 = texture2D(tB0, aRef), b1 = texture2D(tB1, aRef);
  vec4 col = mix(texture2D(tAc, aRef), texture2D(tBc, aRef), w);
  float fade = mix(flowFade(a0, a1, uTime), flowFade(b0, b1, uTime), w);

  vec4 hv = viewMatrix * vec4(pos, 1.0);
  float depth = -hv.z;
  if (depth < 0.2 || col.a <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 h = projectionMatrix * hv;
  vec3 tail = pos - vel * uExposure * (1.0 - uCalm);
  vec4 t = projectionMatrix * viewMatrix * vec4(tail, 1.0);
  vec2 half_ = 0.5 * uRes;
  vec2 hs = h.xy / h.w * half_;
  vec2 ts = t.w > 0.05 ? t.xy / t.w * half_ : hs;
  float trw = sin(3.14159265 * w);
  // Streaks are capped at a tenth of the screen: in a hand-over every particle moves fast enough to
  // hit the cap, and filling quarter-screen streaks for all of them is what slowed transitions down.
  // Drifting light never reaches it, so its look is unchanged.
  float cap = uRes.y * 0.1;
  float len0 = min(length(hs - ts), cap);
  if (uRadial > 0.0) ts = mix(ts, hs * (1.0 - 0.35 * uRadial), trw * uRadial);
  if (uSmear > 0.0) ts = mix(ts, hs - vec2(uSmear * uRes.x * 0.12, 0.0), trw * uSmear);

  float tr = sin(3.14159265 * w);
  float sizePx = max(col.a * (1.0 - 0.35 * tr) * uProjScale / depth, 1.15);
  float coc = min(uAperture * abs(depth - uFocus) / depth * uRes.y, uMaxCoc);
  float wpx = sizePx + coc;
  vec2 d = hs - ts;
  float len = min(length(d), cap);
  vec2 dir = len > 0.001 ? d / max(length(d), 1e-4) : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float hw = wpx * 0.5;
  vec2 centre = hs - dir * len * 0.5;
  vec2 corner = position.xy;
  vec2 local = vec2(corner.x * (len * 0.5 + hw), corner.y * hw);
  vec2 p = centre + dir * local.x + nrm * local.y;
  vL = local;
  vHalf = len * 0.5;
  vHw = hw;
  vBok = clamp(coc / wpx, 0.0, 1.0);

  float energy = (sizePx * sizePx) / (wpx * wpx);
  energy *= mix(1.0, sizePx / (len + sizePx), 0.5);
  // A streak stretched by a transition (zoom burst, smear) spreads the same light over its length.
  float spread = step(0.5, uMode);
  if (uRadial + uSmear > 0.0) energy *= (len0 + sizePx) / (len + sizePx);
  energy *= 1.0 - 0.45 * trw * spread;
  float horizon = smoothstep(-0.05, 0.35, pos.y);
  // Close to the lens the light fades (more so in flight, so nothing passes through the camera as a blur).
  float near = smoothstep(0.4, 2.2 + 4.0 * tr * step(0.5, uMode), depth);
  vec3 dp = pos - uPointer;
  float wand = 1.0 + 1.6 * exp(-dot(dp, dp) / 1.4) * uPointerOn;
  float calmFade = mix(1.0 - 0.35 * tr, 1.0 - tr, uCalm);
  // In flight between scenes every particle burns the same warm white, so the hand-over reads as one beam.
  vec3 base = mix(col.rgb, vec3(1.0, 0.72, 0.42) * (0.35 + dot(col.rgb, vec3(0.33))), tr * 0.75);
  // Light stays out of the reading column on the left (uColumn is its right edge in NDC; -2 disables).
  float ndcx = h.x / h.w;
  float column = mix(0.14, 1.0, smoothstep(uColumn - 0.08, uColumn + 0.22, ndcx));
  // A star arc builds up from its start as the stack grows, brightest at its head (comet mode).
  float comet = 1.0;
  float ca = 1.0, cb = 1.0;
  if (uCometA >= 0.0 && a0.w < 0.0) { float tt = a1.z * 1e4; ca = smoothstep(uCometA + 0.02, uCometA, tt) * mix(0.3, 1.0, clamp(tt / max(uCometA, 0.02), 0.0, 1.0)); }
  if (uCometB >= 0.0 && b0.w < 0.0) { float tt = b1.z * 1e4; cb = smoothstep(uCometB + 0.02, uCometB, tt) * mix(0.3, 1.0, clamp(tt / max(uCometB, 0.02), 0.0, 1.0)); }
  comet = mix(ca, cb, w);
  // A role's ring is marked by a tiny yaw ((index + 1) / 1000 rad) on an otherwise flat orbit.
  if (uRing >= 0.0) {
    vec4 o0 = w < 0.5 ? a0 : b0;
    vec4 o1 = w < 0.5 ? a1 : b1;
    if (o0.w < 0.0 && o1.z == 0.0 && o1.w > 0.0005 && o1.w < 0.0055) {
      float id = floor(o1.w * 1000.0 + 0.5) - 1.0;
      comet *= abs(id - uRing) < 0.5 ? 2.4 : 0.35;
    }
  }
  vCol = base * energy * fade * horizon * near * wand * uGain * calmFade * column * comet;
  gl_Position = vec4(p / half_ * h.w, h.z, h.w);
}
`;

export const PARTICLE_FRAG = /* glsl */ `
varying vec2 vL;
varying float vHalf;
varying float vHw;
varying vec3 vCol;
varying float vBok;
void main() {
  float dx = max(abs(vL.x) - vHalf, 0.0);
  float r = length(vec2(dx, vL.y)) / vHw;
  if (r > 1.0) discard;
  float core = exp(-r * r * 4.0);
  float disc = smoothstep(1.0, 0.8, r) * (0.72 + 0.4 * smoothstep(0.45, 0.93, r));
  gl_FragColor = vec4(vCol * mix(core, disc * 0.8, vBok), 1.0);
}
`;

export const FLOOR_VERT = /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vRefl;
varying vec3 vWorld;
void main() {
  vRefl = textureMatrix * vec4(position, 1.0);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const FLOOR_FRAG = /* glsl */ `
${NOISE}
uniform sampler2D tDiffuse;
uniform sampler2D tAlbedo;
uniform sampler2D tNormal;
uniform sampler2D tRough;
uniform float uMaxLod;
uniform vec3 uFog;
uniform float uFogNear;
uniform float uWet;
uniform float uReflect;
uniform float uTime;
uniform float uRain;
varying vec4 vRefl;
varying vec3 vWorld;

float rhash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
/** Rain on the puddles: rings that spread and fade, one possible drop per cell. Returns a normal offset. */
vec2 ripples(vec2 p, float t) {
  vec2 acc = vec2(0.0);
  for (int k = 0; k < 2; k++) {
    vec2 q = p * (k == 0 ? 1.6 : 2.3) + float(k) * 7.1;
    vec2 cell = floor(q);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = cell + vec2(float(i), float(j));
      float h = rhash(c);
      vec2 centre = c + vec2(rhash(c + 3.1), rhash(c + 9.7));
      float life = fract(t * (0.35 + 0.3 * h) + h);
      vec2 dv = q - centre;
      float r = length(dv);
      float ring = sin((r - life * 1.2) * 34.0) * smoothstep(0.18, 0.0, abs(r - life * 1.2)) * (1.0 - life);
      acc += dv / max(r, 1e-3) * ring;
    }
  }
  return acc;
}

float fbm(vec2 p) {
  float s = 0.0, a = 0.55;
  for (int i = 0; i < 3; i++) { s += a * snoise(vec3(p, 1.7)); p *= 2.07; a *= 0.5; }
  return s * 0.5 + 0.5;
}

void main() {
  vec2 uv = vWorld.xz / 4.5;
  vec3 n = texture2D(tNormal, uv).xyz * 2.0 - 1.0;
  float rough = texture2D(tRough, uv).g;
  float pud = smoothstep(0.44, 0.53, fbm(vWorld.xz * 0.07 + 3.0)) * uWet;
  float r = mix(0.25 + rough * 0.75, 0.04, pud);
  vec2 rip = uRain > 0.0 ? ripples(vWorld.xz, uTime) * pud * uRain : vec2(0.0);
  vec2 distort = n.xy * mix(0.035, 0.004, pud) + rip * 0.012;
  vec2 ruv = vRefl.xy / vRefl.w + distort;
  // Wet roads smear reflections vertically, not in a round blur.
  float streak = mix(0.05, 0.006, pud);
  float lod = r * uMaxLod * 0.45;
  vec3 refl = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float o = (float(i) / 5.0 - 0.35) * streak;
    refl += textureLod(tDiffuse, ruv + vec2(0.0, o), lod).rgb;
  }
  refl /= 6.0;
  vec3 V = normalize(cameraPosition - vWorld);
  float fres = 0.05 + 0.95 * pow(1.0 - max(V.y, 0.0), 4.0);
  float spec = mix(0.25, 1.0, fres) * mix(0.12, 1.1, pud) * uReflect;
  float dist = length(vWorld.xz - cameraPosition.xz);
  spec *= smoothstep(2.0, 9.0, dist);
  vec3 alb = texture2D(tAlbedo, uv).rgb;
  vec3 glow = textureLod(tDiffuse, ruv, uMaxLod).rgb;
  vec3 col = alb * (vec3(0.003, 0.0035, 0.006) + glow * 0.04) + refl * spec;
  float fog = smoothstep(uFogNear, uFogNear + 105.0, dist);
  gl_FragColor = vec4(mix(col, uFog, fog), 1.0);
}
`;

export const SKY_FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uGlow;
varying vec3 vDir;
void main() {
  float y = normalize(vDir).y;
  vec3 c = mix(uHorizon, uTop, smoothstep(0.0, 0.45, y));
  c += uGlow * exp(-max(y, 0.0) * 14.0);
  gl_FragColor = vec4(c, 1.0);
}
`;
export const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}
`;

