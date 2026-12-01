import { live, readStore, writeStore } from "@/lib/engine/live";

/**
 * Optional sound, off by default and generated on the fly (no audio files):
 * a night street (distant traffic, light rain, crickets), a filtered rush of air while the
 * light travels between scenes, and thunder in a storm. Browsers only allow audio after a click or
 * key press, so the context is created from one.
 */
type Graph = {
  ctx: AudioContext;
  master: GainNode;
  whoosh: { gain: GainNode; filter: BiquadFilterNode };
  ambience: GainNode;
  /** The rain hiss, as loud as the weather outside. */
  rain: GainNode;
  /** Brown noise kept for thunder. */
  brown: AudioBuffer;
  timers: number[];
};

let graph: Graph | null = null;
let enabled = false;
let raf = 0;
let lastBolt = -1e9;
const listeners = new Set<(on: boolean) => void>();

function noiseBuffer(ctx: AudioContext, seconds: number, shape: (i: number, n: number) => number) {
  const n = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = shape(i, n);
  return buf;
}
function loop(ctx: AudioContext, buf: AudioBuffer, out: AudioNode) {
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.connect(out);
  s.start();
  return s;
}

function build(): Graph {
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const white = noiseBuffer(ctx, 2, () => Math.random() * 2 - 1);
  // Brown noise for the far traffic rumble.
  let last = 0;
  const brown = noiseBuffer(ctx, 4, () => (last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02) * 3.5);
  // Rain: sparse soft ticks.
  const rain = noiseBuffer(ctx, 3, () => (Math.random() < 0.0016 ? (Math.random() * 2 - 1) * 0.9 : (Math.random() * 2 - 1) * 0.04));

  const ambience = ctx.createGain();
  ambience.gain.value = 1;
  ambience.connect(master);
  const traffic = ctx.createBiquadFilter();
  traffic.type = "lowpass";
  traffic.frequency.value = 220;
  const trafficGain = ctx.createGain();
  trafficGain.gain.value = 0.22;
  traffic.connect(trafficGain).connect(ambience);
  loop(ctx, brown, traffic);
  const rainHp = ctx.createBiquadFilter();
  rainHp.type = "highpass";
  rainHp.frequency.value = 1800;
  const rainGain = ctx.createGain();
  rainGain.gain.value = 0.16;
  rainHp.connect(rainGain).connect(ambience);
  loop(ctx, rain, rainHp);

  // Air rushing while the light travels: band-passed noise that rises with the transit.
  const wf = ctx.createBiquadFilter();
  wf.type = "bandpass";
  wf.Q.value = 0.9;
  wf.frequency.value = 400;
  const wg = ctx.createGain();
  wg.gain.value = 0;
  wf.connect(wg).connect(master);
  loop(ctx, white, wf);


  const g: Graph = { ctx, master, whoosh: { gain: wg, filter: wf }, ambience, rain: rainGain, brown, timers: [] };
  // Crickets: short trains of high chirps at irregular intervals, left and right.
  const chirp = () => {
    if (!graph || graph.ctx.state !== "running") return;
    const t = ctx.currentTime + 0.02;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(ambience);
    const f = 4100 + Math.random() * 600;
    const pulses = 3 + Math.floor(Math.random() * 3);
    for (let k = 0; k < pulses; k++) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const e = ctx.createGain();
      e.gain.setValueAtTime(0, t + k * 0.055);
      e.gain.linearRampToValueAtTime(0.018, t + k * 0.055 + 0.008);
      e.gain.exponentialRampToValueAtTime(0.0001, t + k * 0.055 + 0.04);
      o.connect(e).connect(pan);
      o.start(t + k * 0.055);
      o.stop(t + k * 0.055 + 0.05);
    }
    g.timers.push(window.setTimeout(chirp, 700 + Math.random() * 1800));
  };
  g.timers.push(window.setTimeout(chirp, 900));
  return g;
}

function tick() {
  raf = requestAnimationFrame(tick);
  if (!graph) return;
  const now = graph.ctx.currentTime;
  const tr = live.paused ? 0 : live.transit;
  graph.whoosh.gain.gain.setTargetAtTime(tr * 0.16, now, 0.08);
  graph.whoosh.filter.frequency.setTargetAtTime(300 + tr * 1500, now, 0.1);
  graph.ambience.gain.setTargetAtTime(live.paused ? 0 : 1, now, 0.3);
  // Rain is loud in a downpour, a whisper in a drizzle; snow is nearly silent.
  graph.rain.gain.setTargetAtTime(live.paused ? 0 : 0.02 + live.rain * 0.3 + live.snow * 0.02, now, 0.8);
  if (live.bolt !== lastBolt) {
    lastBolt = live.bolt;
    // Only for a strike just now (not one from before the sound was switched on).
    if (performance.now() - live.bolt < 1000) thunder(0.8 + Math.random() * 2);
  }
}

/** A low roll of thunder, a moment after the flash (light arrives first). */
function thunder(delay: number) {
  if (!graph || live.paused) return;
  const { ctx, ambience, brown } = graph;
  const t = ctx.currentTime + delay;
  const s = ctx.createBufferSource();
  s.buffer = brown;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 140;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.9, t + 0.25);
  g.gain.exponentialRampToValueAtTime(0.25, t + 1.2);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 3.8);
  s.connect(lp).connect(g).connect(ambience);
  s.start(t, Math.random() * 2);
  s.stop(t + 4);
}

function apply() {
  if (!graph) return;
  const now = graph.ctx.currentTime;
  graph.master.gain.cancelScheduledValues(now);
  graph.master.gain.setTargetAtTime(enabled ? 0.55 : 0, now, 0.25);
  if (enabled) {
    void graph.ctx.resume();
    if (!raf) raf = requestAnimationFrame(tick);
  } else {
    window.setTimeout(() => {
      if (!enabled && graph) void graph.ctx.suspend();
    }, 900);
    cancelAnimationFrame(raf);
    raf = 0;
  }
}

/** Turns sound on or off. Must be called from a click or key press the first time. */
export function setSound(on: boolean) {
  enabled = on;
  writeStore("exposure-sound", on ? "1" : "0");
  if (on && !graph) {
    try {
      graph = build();
    } catch {
      enabled = false;
    }
  }
  apply();
  listeners.forEach((l) => l(enabled));
}
export function soundOn() {
  return enabled;
}
export function onSound(l: (on: boolean) => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

/**
 * Someone who turned sound on before is remembered, but audio still has to wait for
 * their first click or key press on this visit.
 */
export function restoreSound() {
  if (readStore("exposure-sound") !== "1" || enabled) return;
  const once = () => {
    window.removeEventListener("pointerdown", once, true);
    window.removeEventListener("keydown", once, true);
    if (readStore("exposure-sound") === "1" && !enabled) setSound(true);
  };
  window.addEventListener("pointerdown", once, true);
  window.addEventListener("keydown", once, true);
}
