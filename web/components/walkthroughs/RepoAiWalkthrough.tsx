"use client";

import { useEffect, useRef, useState } from "react";
import data from "@/content/walkthroughs/repo-ai.json";
import { Walkthrough } from "./Frames";

type Change = (typeof data.changes)[number];

const NODES: { id: string; x: number; y: number }[] = [
  { id: "shop/pricing.py", x: 90, y: 60 },
  { id: "shop/checkout.py", x: 90, y: 160 },
  { id: "shop/shipping.py", x: 90, y: 260 },
  { id: "tests/test_pricing.py", x: 330, y: 60 },
  { id: "tests/test_checkout.py", x: 330, y: 160 },
  { id: "tests/test_shipping.py", x: 330, y: 260 },
];
/** Who imports whom in the sample project (the edges repo-ai's index finds). */
const EDGES: [string, string][] = [
  ["shop/checkout.py", "shop/pricing.py"],
  ["tests/test_pricing.py", "shop/pricing.py"],
  ["tests/test_checkout.py", "shop/checkout.py"],
  ["tests/test_shipping.py", "shop/shipping.py"],
];

/** Reads which files repo-ai reached, selected and saw fail, from its real output. */
function readOutputs(c: Change) {
  const reached = new Set<string>([c.file]);
  for (const m of c.impact.matchAll(/^\s+((?:shop|tests)\/[a-z_]+\.py)/gm)) reached.add(m[1]!);
  const selected = new Set<string>([...c.verify.matchAll(/^\s+(tests\/[a-z_]+\.py)\s+\[/gm)].map((m) => m[1]!));
  const failed = new Set<string>([...c.pytest.matchAll(/^FAILED (tests\/[a-z_]+\.py)/gm)].map((m) => m[1]!));
  return { reached, selected, failed };
}

const STEPS = ["Pick a change", "Ask what it touches", "Verify: which tests can see it", "Run the selected tests"];
const COMMANDS = ["git diff", "repo-ai impact", "repo-ai verify", "pytest (the selected files)"];

export default function RepoAiWalkthrough() {
  const [pick, setPick] = useState<Change | null>(null);
  const [ran, setRan] = useState(0); // how many of impact, verify, pytest have run
  const [shown, setShown] = useState("");
  const [typing, setTyping] = useState(false);
  const timer = useRef(0);
  const screen = useRef<HTMLPreElement>(null);
  useEffect(() => () => clearInterval(timer.current), []);
  useEffect(() => {
    if (screen.current) screen.current.scrollTop = screen.current.scrollHeight;
  }, [shown]);

  const out = pick ? readOutputs(pick) : null;
  const step = !pick ? 0 : ran === 0 ? 1 : ran === 1 ? 2 : 3;

  // Prints text into the terminal a few characters at a time (all at once in calm motion).
  const printed = useRef("");
  const type = (text: string, reset = false) => {
    clearInterval(timer.current);
    const base = reset ? "" : printed.current;
    printed.current = base + text;
    if (document.documentElement.dataset.calm === "1") {
      setShown(printed.current);
      return;
    }
    setTyping(true);
    const chunk = Math.max(6, Math.round(text.length / 45));
    let n = 0;
    timer.current = window.setInterval(() => {
      n = Math.min(text.length, n + chunk);
      setShown(base + text.slice(0, n));
      if (n >= text.length) {
        clearInterval(timer.current);
        setTyping(false);
      }
    }, 16);
  };
  const choose = (c: Change) => {
    clearInterval(timer.current);
    setTyping(false);
    setPick(c);
    setRan(0);
    type(`$ git diff\n${c.diff}\n`, true);
  };
  const run = () => {
    if (!pick || typing || ran >= 3) return;
    const cmd = ran === 0 ? `repo-ai impact ${pick.file}` : ran === 1 ? "repo-ai verify" : `python -m pytest -q ${[...(out?.selected ?? [])].join(" ")}`;
    const body = ran === 0 ? pick.impact : ran === 1 ? pick.verify : pick.pytest;
    setRan(ran + 1);
    type(`$ ${cmd}\n${body}\n`);
  };
  const restart = () => {
    clearInterval(timer.current);
    setPick(null);
    setRan(0);
    setShown("");
    printed.current = "";
    setTyping(false);
  };

  const state = (id: string) => {
    if (!pick || !out) return "";
    if (ran >= 3 && out.failed.has(id)) return "is-fail";
    if (ran >= 3 && out.selected.has(id)) return "is-pass";
    if (ran >= 2 && out.selected.has(id)) return "is-selected";
    if (id === pick.file) return "is-changed";
    if (ran >= 1 && out.reached.has(id)) return "is-reached";
    return "";
  };
  const node = (id: string) => NODES.find((n) => n.id === id)!;

  const device = (
    <div className="ra">
      <div className="ra__picks" role="group" aria-label="Pick a change to make">
        {data.changes.map((c) => (
          <button key={c.id} type="button" aria-pressed={pick?.id === c.id} onClick={() => choose(c)}>
            <strong>{c.label}</strong>
            <span>{c.description}</span>
          </button>
        ))}
      </div>
      <div className="ra__main">
        <svg viewBox="0 0 420 320" className="ra__graph" role="img" aria-label="Import graph of the sample project: which files import which, and what repo-ai reached">
          {EDGES.map(([a, b]) => {
            const A = node(a), B = node(b);
            const hot = !!pick && ran >= 1 && out!.reached.has(a) && out!.reached.has(b);
            // Across: from the test's left edge to the source's right edge. Same column: straight down the left side.
            const same = A.x === B.x;
            const x1 = same ? A.x - 40 : A.x - 72, x2 = same ? B.x - 40 : B.x + 72;
            const y1 = same ? A.y + (A.y < B.y ? 16 : -16) : A.y, y2 = same ? B.y + (A.y < B.y ? -16 : 16) : B.y;
            return <line key={a + b} x1={x1} y1={y1} x2={x2} y2={y2} className={`ra__edge${hot ? " is-hot" : ""}`} />;
          })}
          {NODES.map((n) => (
            <g key={n.id} className={`ra__node ${state(n.id)}`}>
              <rect x={n.x - 72} y={n.y - 16} width={144} height={32} rx={8} />
              <text x={n.x} y={n.y + 4} textAnchor="middle">
                {n.id.split("/")[1]}
              </text>
            </g>
          ))}
          <text x={90} y={300} textAnchor="middle" className="ra__col">
            source
          </text>
          <text x={330} y={300} textAnchor="middle" className="ra__col">
            tests
          </text>
        </svg>
        <div className="term ra__term">
          <div className="term__bar">
            <span className="term__dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="term__title">~/shop</span>
            <button type="button" onClick={run} disabled={!pick || typing || ran >= 3}>
              {ran < 3 && pick ? `Run ${COMMANDS[ran + 1]}` : "Done"}
            </button>
          </div>
          <pre ref={screen} className="term__screen" tabIndex={0} aria-label="Terminal output">
            {shown ? shown.split(/(\$ [^\n]*)/).map((p, i) => (p.startsWith("$ ") ? <b key={i}>{p}</b> : <span key={i}>{p}</span>)) : "Pick a change above to start."}
          </pre>
        </div>
      </div>
    </div>
  );

  const explain = [
    <p key={0}>A tiny shop project: pricing, checkout and shipping, with one test file each. Pick a change; you&rsquo;ll see its real diff.</p>,
    <p key={1}>
      <strong>impact</strong> walks repo-ai&rsquo;s import graph from the changed file: who imports it directly, who does so through another file, and which tests sit on those paths. Nothing runs yet.
    </p>,
    <p key={2}>
      <strong>verify</strong> picks the test files that can see the change and says how much the selection rests on static evidence alone. It never calls a change safe.
    </p>,
    <p key={3}>
      Running just the selected files. On “Introduce a bug”, two of them fail, which is the point: the tests that could see the change caught it, without running the shipping tests that couldn&rsquo;t.
    </p>,
  ][step];

  return (
    <Walkthrough
      title="Try it: change the code, then ask repo-ai"
      intro="Make one of four changes to a small project and see what repo-ai says it reaches, which tests it picks, and what those tests do."
      steps={STEPS}
      step={step}
      device={<div className="ra-stage">{device}</div>}
      explain={explain}
      note={`Every output here is real: ${data.tool} run on this sample project on ${data.recorded}, one run per change.`}
      onRestart={restart}
    />
  );
}
