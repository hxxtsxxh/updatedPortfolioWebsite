"use client";

import { useEffect, useRef, useState } from "react";
import { live } from "@/lib/engine/live";

type Ev = [number, string, string];

/**
 * Plays back a real recorded terminal session (an asciicast file) at its recorded pace,
 * starting when it scrolls into view. Calm motion shows the finished session at once.
 * The text is real text: it can be selected, copied, and read by a screen reader.
 */
export default function TerminalReplay({ src, title }: { src: string; title: string }) {
  const [events, setEvents] = useState<Ev[] | null>(null);
  const [shown, setShown] = useState("");
  const [state, setState] = useState<"idle" | "playing" | "done">("idle");
  const box = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLPreElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    let off = false;
    fetch(src)
      .then((r) => r.text())
      .then((t) => {
        if (off) return;
        const lines = t.trim().split("\n").slice(1);
        setEvents(lines.map((l) => JSON.parse(l) as Ev).filter((e) => e[1] === "o"));
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [src]);

  const clean = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, "").replace(/\r\n/g, "\n");
  const play = (evs: Ev[]) => {
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
    if (live.calm) {
      setShown(clean(evs.map((e) => e[2]).join("")));
      setState("done");
      return;
    }
    setShown("");
    setState("playing");
    let acc = "";
    evs.forEach((e, i) => {
      timers.current.push(
        window.setTimeout(() => {
          acc += e[2];
          setShown(clean(acc));
          if (i === evs.length - 1) setState("done");
        }, e[0] * 1000),
      );
    });
  };

  useEffect(() => {
    if (!events || !box.current) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && state === "idle") play(events);
      },
      { threshold: 0.35 },
    );
    io.observe(box.current);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events, state]);
  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);
  useEffect(() => {
    if (screen.current) screen.current.scrollTop = screen.current.scrollHeight;
  }, [shown]);

  return (
    <div className="term" ref={box}>
      <div className="term__bar">
        <span className="term__dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="term__title">{title}</span>
        <button type="button" onClick={() => events && play(events)} disabled={!events || state === "playing"}>
          {state === "done" ? "Replay" : "Play"}
        </button>
      </div>
      <pre ref={screen} className="term__screen" aria-live="off" tabIndex={0} aria-label={`Terminal session: ${title}`}>
        {shown.split(/(\$ [^\n]*)/).map((part, i) => (part.startsWith("$ ") ? <b key={i}>{part}</b> : part))}
        {state === "playing" && <span className="term__cursor" aria-hidden="true" />}
      </pre>
    </div>
  );
}
