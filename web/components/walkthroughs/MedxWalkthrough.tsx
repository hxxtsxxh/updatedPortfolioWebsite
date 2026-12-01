"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import data from "@/content/walkthroughs/medx.json";
import { PhoneFrame, Walkthrough } from "./Frames";

type Med = (typeof data.meds)[number];
interface Logged {
  med: Med;
  dosage: string;
  times: string[];
  frequency: "daily" | "weekly";
}

// ---- UPC-A, drawn for real: the boxes' barcodes are the actual codes for these packages.
const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const R = L.map((p) => p.replace(/[01]/g, (c) => (c === "0" ? "1" : "0")));
function upcBits(code: string) {
  let bits = "101";
  for (let i = 0; i < 6; i++) bits += L[Number(code[i])];
  bits += "01010";
  for (let i = 6; i < 12; i++) bits += R[Number(code[i])];
  return bits + "101";
}
function Barcode({ code, w = 150, h = 54 }: { code: string; w?: number; h?: number }) {
  const bits = upcBits(code);
  const m = w / bits.length;
  return (
    <svg viewBox={`0 0 ${w} ${h + 12}`} width={w} height={h + 12} aria-label={`Barcode ${code}`} role="img">
      <rect width={w} height={h + 12} fill="#fff" />
      {[...bits].map((b, i) => (b === "1" ? <rect key={i} x={i * m} y={2} width={m + 0.05} height={h} fill="#111" /> : null))}
      <text x={w / 2} y={h + 10} textAnchor="middle" fontSize="9" fontFamily="ui-monospace, monospace" fill="#111" letterSpacing="1">
        {code}
      </text>
    </svg>
  );
}

/** MedX's own extractNDC (app/(app)/(tabs)/scan.tsx): drop the UPC's leading digit, read 4-4-2 and 5-3-2. */
function extractNDC(barcode: string) {
  const d = barcode.slice(1);
  return { productNdc442: `${d.slice(0, 4)}-${d.slice(4, 8)}`, productNdc532: `${d.slice(0, 5)}-${d.slice(5, 8)}` };
}

const BOX_COLORS: Record<string, [string, string]> = {
  "0573-0133": ["#1d3c8f", "#f2c230"],
  "0280-2110": ["#f7f7f2", "#d4202c"],
  "50580-937": ["#c8102e", "#ffffff"],
};
const short = (m: Med) => m.brand.replace(/ enteric coated/i, "").replace(/extra strength/i, "Extra Strength");

/** What each label says about the other medicines: a plain text match on the real FDA label text. */
const KEYWORDS: Record<string, string[]> = {
  "0573-0133": ["ibuprofen", "nsaid"],
  "0280-2110": ["aspirin", "nsaid"],
  "50580-937": ["acetaminophen"],
};
/** Short windows of label text around each mention of another medicine's ingredient (labels are run-on lists, not sentences). */
function snippets(text: string, words: string[]) {
  const out: string[] = [];
  const re = new RegExp(`\\b(${words.join("|")})`, "i");
  const m = re.exec(text);
  if (!m) return out;
  const at = m.index;
  let a = Math.max(0, at - 90), b = Math.min(text.length, at + 120);
  a = a === 0 ? 0 : text.indexOf(" ", a) + 1;
  b = b === text.length ? b : text.lastIndexOf(" ", b);
  out.push(`${a > 0 ? "…" : ""}${text.slice(a, b).trim()}${b < text.length ? "…" : ""}`);
  return out;
}
/** For each pair, the first mention of the other medicine in each label section (sections searched separately). */
function checkPair(a: Med, b: Med) {
  const found: { from: string; text: string }[] = [];
  for (const [x, y] of [
    [a, b],
    [b, a],
  ] as const) {
    for (const section of [x.label.ask_doctor_or_pharmacist, x.label.do_not_use, x.label.warnings]) {
      const hit = snippets(section, KEYWORDS[y.productNdc] ?? [])[0];
      if (hit) {
        found.push({ from: short(x), text: hit });
        break;
      }
    }
  }
  return found;
}

type Screen = "home" | "scan" | "scanning" | "lookup" | "dosage" | "schedule" | "saved" | "interactions";
const STEPS = ["Open the app", "Scan a medicine box", "Look it up on openFDA", "Set dosage and schedule", "Add a second medicine", "Check interactions"];

export default function MedxWalkthrough() {
  const [screen, setScreen] = useState<Screen>("home");
  const [box, setBox] = useState(0);
  const [logged, setLogged] = useState<Logged[]>([]);
  const [net, setNet] = useState<{ q: string; status: string }[]>([]);
  const [dosage, setDosage] = useState("1 tablet");
  const [times, setTimes] = useState<string[]>(["8:00 AM"]);
  const [freq, setFreq] = useState<"daily" | "weekly">("daily");
  const [checked, setChecked] = useState(false);
  const timers = useRef<number[]>([]);
  const later = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, document.documentElement.dataset.calm === "1" ? 0 : ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const med = data.meds[box]!;
  const ndc = extractNDC(med.upc);
  const step = screen === "home" && logged.length === 0 ? 0 : screen === "scan" || screen === "scanning" ? (logged.length ? 4 : 1) : screen === "lookup" ? 2 : screen === "dosage" || screen === "schedule" || screen === "saved" ? 3 : screen === "interactions" ? 5 : logged.length >= 2 ? 5 : 4;

  const scan = () => {
    setScreen("scanning");
    setNet([]);
    later(1400, () => {
      setScreen("lookup");
      // The app asks for the 4-4-2 product code first, and only on a miss tries 5-3-2.
      const firstHit = med.productNdc === ndc.productNdc442;
      setNet([{ q: `GET api.fda.gov/drug/ndc.json?search=product_ndc:${ndc.productNdc442}`, status: firstHit ? "200: 1 result" : `404: ${data.miss.error.message}` }]);
      if (!firstHit)
        later(900, () =>
          setNet((n) => [...n, { q: `GET api.fda.gov/drug/ndc.json?search=product_ndc:${ndc.productNdc532}`, status: "200: 1 result" }]),
        );
    });
  };
  const save = () => {
    setLogged((l) => [...l.filter((x) => x.med.productNdc !== med.productNdc), { med, dosage, times, frequency: freq }]);
    setScreen("saved");
    later(1300, () => setScreen("home"));
  };
  const restart = () => {
    timers.current.forEach(clearTimeout);
    setScreen("home");
    setLogged([]);
    setNet([]);
    setBox(0);
    setChecked(false);
  };
  const pairs = useMemo(() => {
    const out: { a: Med; b: Med; found: ReturnType<typeof checkPair> }[] = [];
    for (let i = 0; i < logged.length; i++) for (let j = i + 1; j < logged.length; j++) out.push({ a: logged[i]!.med, b: logged[j]!.med, found: checkPair(logged[i]!.med, logged[j]!.med) });
    return out;
  }, [logged]);
  const lookupDone = net.some((n) => n.status.startsWith("200"));

  const app = (
    <div className="mx">
      <div className="mx__body">
        {screen === "home" && (
          <div className="mx__pad">
            <p className="mx__hello">Welcome back</p>
            <p className="mx__sub">Today&rsquo;s schedule</p>
            {logged.length === 0 ? (
              <div className="mx__empty">
                <p>No medications yet.</p>
                <button type="button" className="mx__primary" onClick={() => setScreen("scan")}>
                  Scan a medication
                </button>
              </div>
            ) : (
              <>
                <ul className="mx__list">
                  {logged.flatMap((l) =>
                    l.times.map((t) => (
                      <li key={l.med.productNdc + t}>
                        <span className="mx__pill" style={{ background: BOX_COLORS[l.med.productNdc]![0] }} />
                        <span>
                          <strong>{short(l.med)}</strong>
                          <small>
                            {l.dosage} · {t} · {l.frequency}
                          </small>
                        </span>
                      </li>
                    )),
                  )}
                </ul>
                <div className="mx__row">
                  <button type="button" className="mx__secondary" onClick={() => setScreen("scan")}>
                    Scan another
                  </button>
                  {logged.length >= 2 && (
                    <button type="button" className="mx__primary" onClick={() => setScreen("interactions")}>
                      Check interactions
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {(screen === "scan" || screen === "scanning") && (
          <div className="mx__camera">
            <p className="mx__overlay">{screen === "scanning" ? "Reading barcode…" : "Scan medication barcode"}</p>
            <div className="mx__box" style={{ background: BOX_COLORS[med.productNdc]![0], color: BOX_COLORS[med.productNdc]![1] }}>
              <span className="mx__brand">{short(med)}</span>
              <span className="mx__strength">{med.strength.join(", ")}</span>
              <span className="mx__code">
                <Barcode code={med.upc} />
              </span>
              {screen === "scanning" && <span className="mx__laser" aria-hidden="true" />}
            </div>
            <div className="mx__pick" role="group" aria-label="Choose a box to scan">
              {data.meds.map((m, i) => (
                <button key={m.productNdc} type="button" aria-pressed={i === box} disabled={screen === "scanning"} onClick={() => setBox(i)}>
                  {short(m).split(" ")[0]}
                </button>
              ))}
            </div>
            <button type="button" className="mx__shutter" onClick={scan} disabled={screen === "scanning"} aria-label={`Scan the ${short(med)} box`}>
              <span />
            </button>
          </div>
        )}

        {screen === "lookup" && (
          <div className="mx__pad">
            <p className="mx__sub">Barcode {med.upc}</p>
            <dl className="mx__ndc">
              <dt>4-4-2 product NDC</dt>
              <dd>{ndc.productNdc442}</dd>
              <dt>5-3-2 product NDC</dt>
              <dd>{ndc.productNdc532}</dd>
            </dl>
            {lookupDone ? (
              <div className="mx__card">
                <p className="mx__found">Found on openFDA</p>
                <p className="mx__name">{med.brand}</p>
                <p>{med.generic}</p>
                <p className="mx__muted">
                  {med.form.toLowerCase()} · {med.labeler}
                </p>
                <button type="button" className="mx__primary" onClick={() => setScreen("dosage")}>
                  Continue
                </button>
              </div>
            ) : (
              <p className="mx__muted">Looking it up…</p>
            )}
          </div>
        )}

        {screen === "dosage" && (
          <div className="mx__pad">
            <p className="mx__steps">Step 2 of 3</p>
            <p className="mx__hello">Set dosage</p>
            <p className="mx__sub">How much do you need to take?</p>
            <label className="mx__field">
              <span>{short(med)}</span>
              <input value={dosage} onChange={(e) => setDosage(e.currentTarget.value)} />
            </label>
            <button type="button" className="mx__primary" onClick={() => setScreen("schedule")}>
              Next
            </button>
          </div>
        )}

        {screen === "schedule" && (
          <div className="mx__pad">
            <p className="mx__steps">Step 3 of 3</p>
            <p className="mx__hello">Schedule</p>
            <p className="mx__sub">When do you need to take it?</p>
            <div className="mx__seg" role="group" aria-label="Frequency">
              {(["daily", "weekly"] as const).map((f) => (
                <button key={f} type="button" aria-pressed={freq === f} onClick={() => setFreq(f)}>
                  {f}
                </button>
              ))}
            </div>
            <div className="mx__times" role="group" aria-label="Times">
              {["8:00 AM", "1:00 PM", "9:00 PM"].map((t) => (
                <button key={t} type="button" aria-pressed={times.includes(t)} onClick={() => setTimes((x) => (x.includes(t) ? (x.length > 1 ? x.filter((y) => y !== t) : x) : [...x, t]))}>
                  {t}
                </button>
              ))}
            </div>
            <button type="button" className="mx__primary" onClick={save}>
              Save medication
            </button>
          </div>
        )}

        {screen === "saved" && (
          <div className="mx__saved" role="status">
            <span className="mx__check" aria-hidden="true" />
            <p>Medication added successfully!</p>
          </div>
        )}

        {screen === "interactions" && (
          <div className="mx__pad">
            <p className="mx__hello">Interactions</p>
            {!checked ? (
              <>
                <p className="mx__sub">{logged.map((l) => short(l.med)).join(" + ")}</p>
                <button type="button" className="mx__primary" onClick={() => setChecked(true)}>
                  Run the check
                </button>
              </>
            ) : (
              <ul className="mx__results">
                {pairs.map((p) => (
                  <li key={p.a.productNdc + p.b.productNdc} className={p.found.length ? "is-flag" : "is-clear"}>
                    <p className="mx__pair">
                      {short(p.a)} + {short(p.b)}
                    </p>
                    {p.found.length ? (
                      p.found.map((f) => (
                        <blockquote key={f.text}>
                          “{f.text}” <cite>{f.from} label</cite>
                        </blockquote>
                      ))
                    ) : (
                      <p className="mx__muted">Neither label mentions the other.</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <nav className="mx__tabs" aria-label="App tabs">
        {[
          ["home", "Home"],
          ["scan", "Scan"],
          ["interactions", "Interactions"],
        ].map(([s, l]) => (
          <button key={s} type="button" aria-current={screen === s || (s === "scan" && screen === "scanning") ? "page" : undefined} onClick={() => setScreen(s as Screen)} disabled={s === "interactions" && logged.length < 2}>
            <i className={`mx__tab-${s}`} aria-hidden="true" />
            {l}
          </button>
        ))}
      </nav>
    </div>
  );

  const explain = [
    <p key={0}>MedX is a React Native app. You start with an empty schedule; tap <strong>Scan a medication</strong>.</p>,
    <p key={1}>
      The camera reads the package&rsquo;s UPC-A barcode. These are the real codes for these three boxes, so the barcode on screen would scan. Pick a box and press the shutter.
    </p>,
    <>
      <p key={2}>
        The app drops the barcode&rsquo;s first digit and reads the rest as a National Drug Code two ways, 4-4-2 and 5-3-2, because labelers use both. It asks openFDA for the 4-4-2 code first and falls back to 5-3-2 on a miss (Tylenol needs the second try).
      </p>
      <ul className="walk__net">
        {net.map((n) => (
          <li key={n.q}>
            <code>{n.q}</code> <span className={n.status.startsWith("200") ? "ok" : "miss"}>{n.status}</span>
          </li>
        ))}
      </ul>
    </>,
    <p key={3}>Dosage and schedule are saved to Firestore under your account, and the home screen lists today&rsquo;s doses.</p>,
    <p key={4}>Add a second medicine (try Bayer Aspirin with Advil) so there is something to check.</p>,
    <p key={5}>
      In the app, Gemini reads the medicines together and explains the risk in plain language. Here you see what it starts from: each medicine&rsquo;s FDA label, searched for the other&rsquo;s ingredient. Advil&rsquo;s label warns about aspirin taken for heart protection.
    </p>,
  ][step];

  return (
    <Walkthrough
      title="Try it: MedX on a phone"
      intro="Scan a medicine box, look it up, schedule it, and check two medicines against each other, the way the app does."
      steps={STEPS}
      step={step}
      device={<PhoneFrame label="MedX app">{app}</PhoneFrame>}
      explain={explain}
      note={`Product and label data are real openFDA records, recorded ${data.recorded}. The interaction step shows label text instead of the app's Gemini summary. Not medical advice.`}
      onRestart={restart}
    />
  );
}
