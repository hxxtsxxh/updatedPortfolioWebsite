import { live, readStore, writeStore } from "./live";
import { emit } from "@/lib/ui-events";

/**
 * The weather over the street follows the visitor's own weather. The browser asks for its rough
 * location from its IP address (get.geojs.io), then for the current conditions there (Open-Meteo):
 * rain, drizzle, snow, fog, cloud, thunderstorms and wind all show in the scene. Nothing is sent
 * anywhere else or kept on a server; the result is kept in this browser for half an hour.
 *
 * The Camera panel can pin a sky instead (remembered). Browsers that send Global Privacy Control
 * or Do Not Track get no lookups at all, and a clear night unless they pick a sky themselves.
 * The sky's colour follows the visitor's local hour: blue hour around dusk, deep night after ten.
 */

export type Sky = "clear" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm";
export type SkyChoice = "live" | Exclude<Sky, "drizzle">;
export const SKY_CHOICES: { id: SkyChoice; label: string }[] = [
  { id: "live", label: "Live" },
  { id: "clear", label: "Clear" },
  { id: "cloudy", label: "Cloudy" },
  { id: "rain", label: "Rain" },
  { id: "snow", label: "Snow" },
  { id: "fog", label: "Fog" },
  { id: "storm", label: "Storm" },
];

export interface Conditions {
  sky: Sky;
  /** How hard it is coming down (or how thick the fog is), 0…1. */
  amount: number;
  /** Cloud cover, 0…1. */
  cloud: number;
  /** Sideways push, -1 … 1 (positive: blowing toward the east, drawn left to right). */
  wind: number;
  /** In plain words, e.g. "Light rain". */
  words: string;
}

export interface WeatherState {
  choice: SkyChoice;
  /** What the scene shows now. */
  shown: Conditions;
  /** Live weather: where, and what it is there (null until known, or when unavailable). */
  place: string | null;
  live: Conditions | null;
  status: "idle" | "loading" | "ok" | "off" | "failed";
}

const WMO: Record<number, [Sky, number, string]> = {
  0: ["clear", 0, "Clear sky"],
  1: ["clear", 0, "Mostly clear"],
  2: ["cloudy", 0, "Partly cloudy"],
  3: ["cloudy", 0, "Overcast"],
  45: ["fog", 0.8, "Fog"],
  48: ["fog", 0.9, "Freezing fog"],
  51: ["drizzle", 0.25, "Light drizzle"],
  53: ["drizzle", 0.35, "Drizzle"],
  55: ["drizzle", 0.45, "Heavy drizzle"],
  56: ["drizzle", 0.3, "Freezing drizzle"],
  57: ["drizzle", 0.45, "Freezing drizzle"],
  61: ["rain", 0.5, "Light rain"],
  63: ["rain", 0.75, "Rain"],
  65: ["rain", 1, "Heavy rain"],
  66: ["rain", 0.6, "Freezing rain"],
  67: ["rain", 0.9, "Freezing rain"],
  71: ["snow", 0.45, "Light snow"],
  73: ["snow", 0.7, "Snow"],
  75: ["snow", 1, "Heavy snow"],
  77: ["snow", 0.35, "Snow grains"],
  80: ["rain", 0.5, "Light showers"],
  81: ["rain", 0.75, "Showers"],
  82: ["rain", 1, "Heavy showers"],
  85: ["snow", 0.55, "Snow showers"],
  86: ["snow", 0.9, "Heavy snow showers"],
  95: ["storm", 0.85, "Thunderstorm"],
  96: ["storm", 1, "Thunderstorm with hail"],
  99: ["storm", 1, "Thunderstorm with hail"],
};

/** Open-Meteo's current conditions → what the scene shows. */
export function fromOpenMeteo(c: { weather_code: number; cloud_cover?: number; wind_speed_10m?: number; wind_direction_10m?: number }): Conditions {
  const [sky, amount, words] = WMO[c.weather_code] ?? ["clear", 0, "Clear sky"];
  const cloudFromCode = sky === "clear" ? (c.weather_code === 1 ? 0.2 : 0) : sky === "cloudy" ? (c.weather_code === 2 ? 0.5 : 1) : 1;
  const cloud = typeof c.cloud_cover === "number" ? Math.max(cloudFromCode * 0.6, c.cloud_cover / 100) : cloudFromCode;
  // Meteorological direction is where the wind comes FROM; it pushes toward the opposite side.
  const speed = c.wind_speed_10m ?? 0;
  const dir = ((c.wind_direction_10m ?? 270) * Math.PI) / 180;
  const wind = Math.max(-1, Math.min(1, (-Math.sin(dir) * speed) / 12));
  return { sky, amount, cloud: Math.min(1, cloud), wind, words };
}

/** A sky picked in the Camera panel. */
export function pinned(choice: Exclude<SkyChoice, "live">): Conditions {
  const table: Record<typeof choice, Conditions> = {
    clear: { sky: "clear", amount: 0, cloud: 0, wind: 0, words: "Clear sky" },
    cloudy: { sky: "cloudy", amount: 0, cloud: 1, wind: 0.1, words: "Overcast" },
    rain: { sky: "rain", amount: 0.8, cloud: 1, wind: 0.15, words: "Rain" },
    snow: { sky: "snow", amount: 0.7, cloud: 1, wind: 0.1, words: "Snow" },
    fog: { sky: "fog", amount: 0.85, cloud: 1, wind: 0, words: "Fog" },
    storm: { sky: "storm", amount: 1, cloud: 1, wind: 0.45, words: "Thunderstorm" },
  };
  return table[choice];
}

const CLEAR = pinned("clear");
const CACHE_KEY = "exposure-wx";
const CHOICE_KEY = "exposure-sky";
const CACHE_MS = 30 * 60 * 1000;

const state: WeatherState = { choice: "live", shown: CLEAR, place: null, live: null, status: "idle" };
const listeners = new Set<(s: WeatherState) => void>();
export const getWeather = () => state;
export function onWeather(l: (s: WeatherState) => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

/** Sets the scene's weather targets (the engine eases toward them). */
function show(c: Conditions) {
  state.shown = c;
  const wet = c.sky === "rain" || c.sky === "drizzle" || c.sky === "storm";
  live.rain = wet ? c.amount : 0;
  live.snow = c.sky === "snow" ? c.amount : 0;
  live.fog = c.sky === "fog" ? c.amount : c.sky === "drizzle" ? 0.25 : c.sky === "snow" ? 0.2 : 0;
  live.storm = c.sky === "storm" ? 1 : 0;
  live.cloud = c.cloud;
  live.wind = c.wind;
  notify();
}
function notify() {
  const next = { ...state };
  listeners.forEach((l) => l(next));
}

function optedOut() {
  if (typeof navigator === "undefined") return true;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.globalPrivacyControl === true || nav.doNotTrack === "1";
}

async function getJson(url: string, ms: number) {
  const ctl = new AbortController();
  const timer = window.setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctl.signal, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as Record<string, unknown>;
  } finally {
    window.clearTimeout(timer);
  }
}

/** The visitor's rough location, then the conditions there. */
async function lookup(): Promise<{ place: string; conditions: Conditions }> {
  const geo = await getJson("https://get.geojs.io/v1/ip/geo.json", 5000);
  const lat = Number(geo.latitude), lon = Number(geo.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error("no location");
  // Rounded to about 10 km: enough for the weather, and all that is passed on.
  const q = `latitude=${lat.toFixed(1)}&longitude=${lon.toFixed(1)}`;
  const wx = await getJson(
    `https://api.open-meteo.com/v1/forecast?${q}&current=weather_code,cloud_cover,wind_speed_10m,wind_direction_10m&wind_speed_unit=ms`,
    6000,
  );
  const current = wx.current as { weather_code: number; cloud_cover?: number; wind_speed_10m?: number; wind_direction_10m?: number } | undefined;
  if (!current || typeof current.weather_code !== "number") throw new Error("no weather");
  const place = [geo.city, geo.region, geo.country].find((x) => typeof x === "string" && x.trim()) as string | undefined;
  return { place: place ?? "your area", conditions: fromOpenMeteo(current) };
}

let started = false;
export function startWeather() {
  const now = new Date();
  live.hour = now.getHours() + now.getMinutes() / 60;
  if (started) return;
  started = true;
  const stored = readStore(CHOICE_KEY) as SkyChoice | null;
  state.choice = stored && SKY_CHOICES.some((c) => c.id === stored) ? stored : "live";
  if (state.choice !== "live") show(pinned(state.choice));
  void loadLive();
}

async function loadLive() {
  if (optedOut()) {
    state.status = "off";
    if (state.choice === "live") show(CLEAR);
    else notify();
    return;
  }
  try {
    const cached = JSON.parse(readStore(CACHE_KEY) ?? "null") as { t: number; place: string; conditions: Conditions } | null;
    if (cached && Date.now() - cached.t < CACHE_MS && cached.conditions?.sky) {
      state.place = cached.place;
      state.live = cached.conditions;
      state.status = "ok";
      if (state.choice === "live") show(cached.conditions);
      else notify();
      return;
    }
  } catch {
    /* a bad cache entry is just looked up again */
  }
  state.status = "loading";
  if (state.choice === "live") show(CLEAR);
  else notify();
  try {
    const { place, conditions } = await lookup();
    state.place = place;
    state.live = conditions;
    state.status = "ok";
    writeStore(CACHE_KEY, JSON.stringify({ t: Date.now(), place, conditions }));
    if (state.choice === "live") {
      show(conditions);
      announce(conditions, place);
    } else notify();
  } catch {
    state.status = "failed";
    if (state.choice === "live") show(CLEAR);
    else notify();
  }
}

/** Once per visit, say why the street looks the way it does (only when it isn't simply clear). */
function announce(c: Conditions, place: string) {
  if (c.sky === "clear" || readStore("exposure-wx-said") === new Date().toDateString()) return;
  writeStore("exposure-wx-said", new Date().toDateString());
  const word: Record<Sky, string> = { clear: "clear", cloudy: "cloudy", fog: "foggy", drizzle: "drizzling", rain: "raining", snow: "snowing", storm: "stormy" };
  emit("toast", `It's ${word[c.sky]} in ${place} right now, so it's ${word[c.sky]} here too`);
}

export function chooseSky(choice: SkyChoice) {
  state.choice = choice;
  writeStore(CHOICE_KEY, choice);
  if (choice === "live") show(state.live ?? CLEAR);
  else show(pinned(choice));
}

/** How each sky mood shows at an hour of the day (the rest is ordinary night). */
export function skyWeights(hour: number) {
  const h = ((hour % 24) + 24) % 24;
  const bump = (centre: number, width: number) => {
    const d = Math.min(Math.abs(h - centre), 24 - Math.abs(h - centre));
    return Math.max(0, 1 - d / width);
  };
  return {
    // Blue hour around dusk (strongest near 7 pm), deep night after midnight, a faint dawn near 6 am.
    blue: Math.min(1, bump(19, 2.2) + bump(18, 2.8) * 0.4),
    deep: Math.min(1, bump(2, 3.2)),
    dawn: Math.min(1, bump(6, 1.8)),
  };
}

/** One line for the Camera panel: what the street shows, and why. */
export function describe(w: WeatherState): string {
  if (w.choice !== "live") return `Showing ${w.shown.words.toLowerCase()}. Choose Live to match the weather where you are.`;
  if (w.status === "ok" && w.live) return `${w.live.words} in ${w.place}, so the street shows the same.`;
  if (w.status === "loading" || w.status === "idle") return "Looking up the weather where you are…";
  if (w.status === "off") return "Live weather is off because your browser asks sites not to share data, so it's a clear night. Pick a sky to change it.";
  return "Couldn't get the weather where you are, so it's a clear night. Pick a sky to change it.";
}
