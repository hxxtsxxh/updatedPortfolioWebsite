"use client";

import { useEffect, useRef, useState } from "react";
import * as Y from "yjs";
import { live } from "@/lib/engine/live";

const START = `{
  "title": "Order",
  "type": "object",
  "required": ["id"],
  "properties": {
    "id": { "type": "string" },
    "total": { "type": "number" },
    "items": { "type": "array", "items": { "type": "string" } }
  }
}`;

/**
 * SyncSpec generates TypeScript from the schema as you type. This is a small version of
 * that: JSON Schema (objects, arrays, primitives, required) to an interface.
 */
type Schema = { type?: string | string[]; title?: string; properties?: Record<string, Schema>; items?: Schema; required?: string[]; enum?: unknown[] };
function toTs(s: Schema, indent = ""): string {
  if (s.enum) return s.enum.map((v) => JSON.stringify(v)).join(" | ");
  const t = Array.isArray(s.type) ? s.type[0] : s.type;
  if (t === "string") return "string";
  if (t === "number" || t === "integer") return "number";
  if (t === "boolean") return "boolean";
  if (t === "array") return `${s.items ? toTs(s.items, indent) : "unknown"}[]`;
  if (t === "object" || s.properties) {
    const req = new Set(s.required ?? []);
    const lines = Object.entries(s.properties ?? {}).map(([k, v]) => `${indent}  ${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}${req.has(k) ? "" : "?"}: ${toTs(v, indent + "  ")};`);
    return `{\n${lines.join("\n")}\n${indent}}`;
  }
  return "unknown";
}
export function schemaToTs(text: string): { ok: true; ts: string } | { ok: false; error: string } {
  try {
    const s = JSON.parse(text) as Schema;
    const name = (s.title ?? "Schema").replace(/[^A-Za-z0-9]+(.)?/g, (_, c: string | undefined) => (c ? c.toUpperCase() : "")).replace(/^./, (c) => c.toUpperCase()) || "Schema";
    return { ok: true, ts: `export interface ${name} ${toTs({ ...s, type: s.type ?? "object" })}` };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Applies the difference between two strings to a Y.Text as one insert/delete (enough for typing). */
function applyDiff(t: Y.Text, before: string, after: string) {
  let s = 0;
  while (s < before.length && s < after.length && before[s] === after[s]) s++;
  let e = 0;
  while (e < before.length - s && e < after.length - s && before[before.length - 1 - e] === after[after.length - 1 - e]) e++;
  const del = before.length - s - e;
  const ins = after.slice(s, after.length - e);
  t.doc!.transact(() => {
    if (del) t.delete(s, del);
    if (ins) t.insert(s, ins);
  });
}

/**
 * Two people editing one JSON schema, as SyncSpec does it: each pane is its own Y.js
 * document (a CRDT), and updates travel between them over a simulated network with a
 * little delay. Take one pane offline, edit both, reconnect: the edits merge with no
 * conflict. Each update crosses the gap as a pulse of light.
 */
export default function SyncDemo() {
  const docs = useRef<[Y.Doc, Y.Doc] | null>(null);
  const [texts, setTexts] = useState<[string, string]>([START, START]);
  const [offline, setOffline] = useState(false);
  const [queued, setQueued] = useState(0);
  const [log, setLog] = useState("Both copies hold the same schema.");
  const offlineRef = useRef(false);
  const queue = useRef<{ to: 0 | 1; update: Uint8Array }[]>([]);
  const pulses = useRef<HTMLDivElement>(null);

  const pulse = (from: 0 | 1) => {
    const host = pulses.current;
    if (!host || live.calm) return;
    const p = document.createElement("i");
    p.className = `syncdemo__pulse syncdemo__pulse--${from === 0 ? "ltr" : "rtl"}`;
    host.appendChild(p);
    window.setTimeout(() => p.remove(), 600);
  };

  useEffect(() => {
    const a = new Y.Doc(), b = new Y.Doc();
    a.getText("schema").insert(0, START);
    Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
    docs.current = [a, b];
    const send = (from: 0 | 1) => (update: Uint8Array, origin: unknown) => {
      if (origin === "remote") return;
      const to = (1 - from) as 0 | 1;
      if (offlineRef.current) {
        queue.current.push({ to, update });
        setQueued(queue.current.length);
        return;
      }
      pulse(from);
      window.setTimeout(() => Y.applyUpdate(docs.current![to], update, "remote"), live.calm ? 0 : 420);
    };
    a.on("update", send(0));
    b.on("update", send(1));
    const sync = () => setTexts([a.getText("schema").toString(), b.getText("schema").toString()]);
    a.getText("schema").observe(sync);
    b.getText("schema").observe(sync);
    return () => {
      a.destroy();
      b.destroy();
    };
  }, []);

  const edit = (i: 0 | 1, value: string) => {
    const d = docs.current;
    if (!d) return;
    const t = d[i].getText("schema");
    applyDiff(t, t.toString(), value);
  };
  const toggle = () => {
    const next = !offline;
    setOffline(next);
    offlineRef.current = next;
    if (!next) {
      // Reconnect: deliver everything that waited, in any order. The CRDT merges it.
      const q = queue.current.splice(0);
      setQueued(0);
      q.forEach(({ to, update }, k) =>
        window.setTimeout(() => {
          pulse((1 - to) as 0 | 1);
          Y.applyUpdate(docs.current![to], update, "remote");
          if (k === q.length - 1) {
            const [x, y] = docs.current!.map((d) => d.getText("schema").toString());
            setLog(x === y ? `Reconnected: ${q.length} update${q.length === 1 ? "" : "s"} merged, and both copies are identical.` : "Reconnected.");
          }
        }, live.calm ? 0 : 140 * k),
      );
      if (!q.length) setLog("Reconnected; nothing was waiting.");
    } else setLog("The right-hand copy is offline. Edit both, then reconnect.");
  };
  const reset = () => {
    const d = docs.current;
    if (!d) return;
    if (offline) toggle();
    edit(0, START);
  };

  return (
    <section className="syncdemo" id="try" aria-labelledby="syncdemo-title">
      <h2 id="syncdemo-title">Try it: two people, one schema</h2>
      <p className="syncdemo__lead">
        Each pane is a separate Y.js document, the CRDT library SyncSpec is built on. Type in either one: add a property, mark it
        required, and watch the TypeScript follow. Then take Ben offline, edit both, and reconnect.
      </p>
      <div className="syncdemo__panes" ref={pulses}>
        {([0, 1] as const).map((i) => (
          <label key={i} className={`syncdemo__pane${i === 1 && offline ? " is-offline" : ""}`}>
            <span className="syncdemo__who">
              {i === 0 ? "Ana" : "Ben"}
              {i === 1 && offline ? " (offline)" : ""}
            </span>
            <textarea spellCheck={false} value={texts[i]} onChange={(e) => edit(i, e.currentTarget.value)} aria-label={`${i === 0 ? "Ana" : "Ben"}'s copy of the schema`} rows={13} />
          </label>
        ))}
      </div>
      <div className="syncdemo__bar">
        <button type="button" aria-pressed={offline} onClick={toggle}>
          {offline ? `Reconnect${queued ? ` (${queued} waiting)` : ""}` : "Take Ben offline"}
        </button>
        <button type="button" onClick={reset}>
          Reset
        </button>
        <p role="status" aria-live="polite">
          {texts[0] === texts[1] ? log : offline ? "The copies differ until Ben reconnects." : "Syncing…"}
        </p>
      </div>
      <div className="syncdemo__ts">
        <p className="syncdemo__who">Generated TypeScript (from Ana&rsquo;s copy, as you type)</p>
        {(() => {
          const r = schemaToTs(texts[0]);
          return r.ok ? <pre>{r.ts}</pre> : <pre className="is-error">The schema isn&rsquo;t valid JSON yet: {r.error}</pre>;
        })()}
      </div>
      <p className="syncdemo__note">This runs entirely in your browser, with no server; the real SyncSpec relays the same updates over WebSockets.</p>
    </section>
  );
}
