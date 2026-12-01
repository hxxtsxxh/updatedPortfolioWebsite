"use client";

import { useEffect, useRef, useState } from "react";
import data from "@/content/walkthroughs/lumos.json";
import { BrowserFrame, Walkthrough } from "./Frames";

type Walk = (typeof data.walks)[number];
type Route = Walk["plan"]["routes"][number];

const LEVEL_TEXT: Record<string, string> = {
  typical: "Typical for Atlanta at this hour",
  higher: "Higher than typical at this hour",
  lower: "Lower than typical at this hour",
};
const place = (s: string) => s.replace(/([a-z.)])([A-Z0-9])/, "$1, $2").split(",")[0]!;

/** A score gauge like the app's: an arc filled to the score out of 100. */
function Gauge({ score, tone }: { score: number; tone: "amber" | "slate" }) {
  const a0 = Math.PI * 0.85, a1 = Math.PI * 2.15;
  const arc = (t: number) => {
    const a = a0 + (a1 - a0) * t;
    return [50 + Math.cos(a) * 38, 52 + Math.sin(a) * 38];
  };
  const [sx, sy] = arc(0), [ex, ey] = arc(1), [fx, fy] = arc(score / 100);
  const large = (t: number) => ((a1 - a0) * t > Math.PI ? 1 : 0);
  return (
    <svg viewBox="0 0 100 80" className="lm__gauge" aria-hidden="true">
      <path d={`M ${sx} ${sy} A 38 38 0 ${large(1)} 1 ${ex} ${ey}`} className="lm__gauge-bg" />
      <path d={`M ${sx} ${sy} A 38 38 0 ${large(score / 100)} 1 ${fx} ${fy}`} className={`lm__gauge-fg lm__gauge-fg--${tone}`} />
      <text x="50" y="58" textAnchor="middle" className="lm__gauge-n">
        {score}
      </text>
    </svg>
  );
}

/** The routes on a plain dark map: projected from the recorded geometry, each stretch coloured by its level. */
function RouteMap({ walk, focus, step, onHover }: { walk: Walk; focus: string | null; step: number | null; onHover: (t: string | null) => void }) {
  const W = 520, H = 400, pad = 26;
  const routes = walk.plan.routes;
  const pts = routes.flatMap((r) => r.geometry as number[][]);
  const lat0 = pts.reduce((s, p) => s + p[1]!, 0) / pts.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const xs = pts.map((p) => p[0]! * k), ys = pts.map((p) => p[1]!);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = Math.min((W - 2 * pad) / (x1 - x0 || 1), (H - 2 * pad) / (y1 - y0 || 1));
  const ox = (W - (x1 - x0) * s) / 2, oy = (H - (y1 - y0) * s) / 2;
  const P = (p: number[]) => [ox + (p[0]! * k - x0) * s, H - (oy + (p[1]! - y0) * s)] as const;
  const line = (g: number[][]) => g.map((p, i) => `${i ? "L" : "M"}${P(p)[0].toFixed(1)} ${P(p)[1].toFixed(1)}`).join(" ");
  const geo = (r: Route) => r.geometry as number[][];
  const order = [...routes].sort((a) => (a.id === "recommended" ? 1 : -1));
  const stepAt = step !== null ? (routes.find((r) => r.id === "recommended") ?? routes[0]!).steps[step] : null;
  const first = geo(routes[0]!)[0]!, last = geo(routes[0]!)[geo(routes[0]!).length - 1]!;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="lm__map" role="img" aria-label={`Map of ${routes.length} route${routes.length > 1 ? "s" : ""} from ${place(walk.from)} to ${place(walk.to)}`}>
      <defs>
        <pattern id="lm-grid" width="26" height="26" patternUnits="userSpaceOnUse">
          <path d="M 26 0 L 0 0 0 26" fill="none" stroke="rgba(150,170,210,0.07)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="#0d1220" />
      <rect width={W} height={H} fill="url(#lm-grid)" />
      {order.map((r) => {
        const dim = focus && focus !== r.id;
        return (
          <g key={r.id} opacity={dim ? 0.28 : 1}>
            <path d={line(geo(r))} className={`lm__casing lm__casing--${r.id}`} />
            {r.segments.map((sg, i) => (
              <path
                key={i}
                d={line(geo(r).slice(sg.fromIdx, sg.toIdx + 1))}
                className={`lm__seg lm__seg--${sg.level}`}
                onPointerEnter={() => onHover(`${r.label}: ${LEVEL_TEXT[sg.level] ?? sg.level}`)}
                onPointerLeave={() => onHover(null)}
              />
            ))}
          </g>
        );
      })}
      {walk.places?.places?.slice(0, 8).map((pl) => {
        const [x, y] = P([pl.lng, pl.lat]);
        return <rect key={pl.name} x={x - 3} y={y - 3} width={6} height={6} className="lm__place" onPointerEnter={() => onHover(`${pl.name}: open until ${pl.openUntil}`)} onPointerLeave={() => onHover(null)} />;
      })}
      {stepAt && (() => {
        const r = routes.find((x) => x.id === "recommended") ?? routes[0]!;
        const [x, y] = P(geo(r)[stepAt.geometryIndex]!);
        return <circle cx={x} cy={y} r={9} className="lm__step-dot" />;
      })()}
      {[
        [first, "Start"],
        [last, "End"],
      ].map(([p, l]) => {
        const [x, y] = P(p as number[]);
        return (
          <g key={l as string}>
            <circle cx={x} cy={y} r={6} className="lm__pin" />
            <text x={x + 13} y={y + 4} className="lm__pin-label">
              {l as string}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const STEPS = ["Plan a walk", "Compare the routes", "See why", "Follow the directions"];

export default function LumosWalkthrough() {
  const [walkId, setWalkId] = useState(data.walks[0]!.id);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [dirStep, setDirStep] = useState<number | null>(null);
  const t = useRef(0);
  useEffect(() => () => clearTimeout(t.current), []);
  const walk = data.walks.find((w) => w.id === walkId)!;
  const plan = walk.plan;
  const rec = plan.routes.find((r) => r.id === "recommended") ?? plan.routes[0]!;
  const std = plan.routes.find((r) => r.id === "standard");
  const mins = (s: number) => Math.round(s / 60);
  const km = (m: number) => (m / 1000).toFixed(1);

  const compare = () => {
    setLoading(true);
    t.current = window.setTimeout(() => {
      setLoading(false);
      setStep(1);
    }, document.documentElement.dataset.calm === "1" ? 0 : 900);
  };
  const restart = () => {
    setStep(0);
    setFocus(null);
    setDirStep(null);
  };
  // The departure is Atlanta local time as recorded; shown as written, not converted to the visitor's zone.
  const [, hh, mm] = plan.departAt.match(/T(\d\d):(\d\d)/) ?? [];
  const time = `Saturday ${Number(hh) % 12 || 12}:${mm} ${Number(hh) >= 12 ? "PM" : "AM"}`;

  const page = (
    <div className="lm">
      <div className="lm__top">
        <span className="lm__logo">Lumos</span>
        <span className="lm__nav">How it works · Methods and sources · Privacy</span>
      </div>
      {step === 0 ? (
        <div className="lm__plan">
          <h3>Know Before You Go</h3>
          <p>Compare the standard walking route with the Lumos Recommended Route. Each gets a Lumos Route Score from 0 to 100 for predicted reported incidents at that hour.</p>
          <div className="lm__form" role="group" aria-label="Choose a recorded walk">
            {data.walks.map((w) => (
              <button key={w.id} type="button" aria-pressed={w.id === walkId} onClick={() => setWalkId(w.id)}>
                <span>From</span> {place(w.from)} <span>To</span> {place(w.to)}
              </button>
            ))}
          </div>
          <button type="button" className="lm__go" onClick={compare} disabled={loading}>
            {loading ? "Comparing…" : "Compare routes"}
          </button>
        </div>
      ) : (
        <div className="lm__result">
          <div className="lm__panel">
            <p className="lm__h">Route comparison</p>
            <p className="lm__muted">Leaving {time}, Atlanta time</p>
            <p className="lm__badge">Model estimate, not a record</p>
            <div className="lm__cards">
              {std && (
                <button type="button" className="lm__card" aria-pressed={focus === "standard"} onClick={() => setFocus(focus === "standard" ? null : "standard")}>
                  <span>Standard route</span>
                  <Gauge score={std.score} tone="slate" />
                  <small>
                    {mins(std.durationS)} min · {km(std.lengthM)} km
                  </small>
                </button>
              )}
              <button type="button" className="lm__card lm__card--rec" aria-pressed={focus === "recommended"} onClick={() => setFocus(focus === "recommended" ? null : "recommended")}>
                <span>Lumos Recommended Route</span>
                <Gauge score={rec.score} tone="amber" />
                <small>
                  {mins(rec.durationS)} min · {km(rec.lengthM)} km
                </small>
              </button>
            </div>
            <p className="lm__summary">{plan.comparison.summary}</p>
            {step === 1 && (
              <button type="button" className="lm__next" onClick={() => setStep(2)}>
                Why these scores?
              </button>
            )}
            {step === 2 && (
              <div className="lm__why">
                <p className="lm__muted">{rec.scoreMeaning}</p>
                <p className="lm__muted">{rec.timeOfDay.summary}</p>
                <ul>
                  {rec.reasons.slice(0, 3).map((r) => (
                    <li key={r.text}>{r.text}</li>
                  ))}
                </ul>
                <button type="button" className="lm__next" onClick={() => setStep(3)}>
                  Walk the recommended route
                </button>
              </div>
            )}
            {step === 3 && (
              <ol className="lm__dirs">
                {rec.steps.map((s, i) => (
                  <li key={i}>
                    <button type="button" aria-pressed={dirStep === i} onClick={() => setDirStep(i)}>
                      {s.instruction} <span>{s.distanceM} m</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <div className="lm__mapwrap">
            <RouteMap walk={walk} focus={focus} step={step === 3 ? dirStep : null} onHover={setHover} />
            <p className="lm__legend">
              <i className="lm__key lm__key--typical" /> typical <i className="lm__key lm__key--higher" /> higher <i className="lm__key lm__key--rec" /> recommended
              {walk.places ? (
                <>
                  {" "}
                  <i className="lm__key lm__key--place" /> open along the way
                </>
              ) : null}
            </p>
            <p className="lm__hover" aria-live="polite">
              {hover ?? "Point at a stretch of route to read its level."}
            </p>
          </div>
        </div>
      )}
    </div>
  );

  const explain = [
    <p key={0}>
      Pick one of two walks recorded from the production app (Saturday 7:11 PM, Atlanta) and press <strong>Compare routes</strong>. The app sends the two points to its FastAPI backend, which plans walking routes and scores every street segment for that hour.
    </p>,
    <p key={1}>
      Each route&rsquo;s score compares its predicted reported incidents with similar walks across the city at the same hour: 100 is the fewest. Click a route card to isolate it; point at a stretch to read its level. A short walk can come back with one route, as the Centennial Park walk does.
    </p>,
    <p key={2}>
      The score comes with its reasons: recent reported street offences near each segment, and how this hour compares with the rest of the week. The overall score is minimum-aware, so one bad stretch isn&rsquo;t averaged away.
    </p>,
    <p key={3}>Turn-by-turn directions for the recommended route. Click a step to see where it is on the map.</p>,
  ][step];

  return (
    <Walkthrough
      title="Try it: compare two walks in Lumos"
      intro="Plan a walk across Atlanta and see how Lumos scores each route, stretch by stretch."
      steps={STEPS}
      step={step}
      onStep={(i) => (i === 0 ? restart() : setStep(i))}
      device={
        <BrowserFrame address="Lumos (recorded session)" label="Lumos web app">
          {page}
        </BrowserFrame>
      }
      explain={explain}
      note={`Real responses from the production app, recorded ${data.recorded.replace("T", " at ")}. Scores are model estimates of reported incidents, not a prediction of what will happen to anyone.`}
      onRestart={restart}
    />
  );
}
