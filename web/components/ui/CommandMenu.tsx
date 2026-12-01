"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { commands, rank, type ActionId, type Command } from "@/lib/search";
import { copyText, emit, on } from "@/lib/ui-events";
import { identity } from "@/content/site";
import { live, setCalm, setPaused, writeStore } from "@/lib/engine/live";
import { setSound, soundOn } from "@/lib/audio/soundscape";

/** Runs a command-menu action (also used by the keyboard shortcuts). */
export function runAction(a: ActionId) {
  if (a === "copy-email") void copyText(identity.email, "Email address");
  if (a === "sound") setSound(!soundOn());
  if (a === "pause") setPaused(!live.paused);
  if (a === "calm") {
    writeStore("exposure-calm", live.calm ? "0" : "1");
    setCalm(!live.calm);
  }
  if (a === "help") emit("open-help");
  if (a === "camera") emit("open-camera");
}

/**
 * ⌘K / Ctrl K (or "/"): jump to any page, project, scene or skill, or do something
 * (copy the email, save the contact card, the résumé PDF, sound, pause…).
 * A combobox in a modal dialog: arrows move, Enter chooses, Escape closes.
 */
export default function CommandMenu() {
  const router = useRouter();
  const all = useMemo(() => commands(), []);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const results = useMemo(() => rank(all, q).slice(0, 40), [all, q]);

  useEffect(() => on("open-command", () => setOpen(true)), []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t?.closest("input, textarea, select, [contenteditable='true']");
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      setQ("");
      setActive(0);
      requestAnimationFrame(() => input.current?.focus());
    } else if (!open && d.open) d.close();
  }, [open]);

  const choose = (c: Command | undefined) => {
    if (!c) return;
    setOpen(false);
    if (c.kind === "action") return runAction(c.action);
    if (c.kind === "open") {
      if (c.href.startsWith("/")) window.location.href = c.href;
      else window.open(c.href, "_blank", "noopener,noreferrer");
      return;
    }
    router.push(c.href);
  };

  return (
    <dialog ref={dialog} className="cmd" aria-label="Jump to" onClose={() => setOpen(false)} onClick={(e) => e.target === dialog.current && setOpen(false)}>
      <div className="cmd__box">
        <input
          ref={input}
          className="cmd__input"
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="cmd-list"
          aria-activedescendant={results[active] ? `cmd-${active}` : undefined}
          aria-autocomplete="list"
          placeholder="Jump to a project, page or skill, or type 'email'…"
          value={q}
          onChange={(e) => {
            setQ(e.currentTarget.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(results.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              choose(results[active]);
            }
          }}
        />
        <ul id="cmd-list" className="cmd__list" role="listbox" aria-label="Results">
          {results.length === 0 && <li className="cmd__empty">Nothing matches “{q}”. Try a project name, a skill like “TypeScript”, or “résumé”.</li>}
          {results.map((c, i) => {
            const head = i === 0 || results[i - 1]!.group !== c.group ? c.group : null;
            return (
              <li key={`${c.group}-${c.label}-${i}`} role="presentation">
                {head && <p className="cmd__group" aria-hidden="true">{head}</p>}
                <div
                  id={`cmd-${i}`}
                  role="option"
                  aria-selected={i === active}
                  className="cmd__item"
                  onMouseMove={() => setActive(i)}
                  onClick={() => choose(c)}
                >
                  <span>{c.label}</span>
                  {c.hint && <span className="cmd__hint">{c.hint}</span>}
                  {c.kind === "open" && !c.href.startsWith("/") && <span className="sr-only"> (opens in a new tab)</span>}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="cmd__foot" aria-hidden="true">
          <kbd>↑</kbd> <kbd>↓</kbd> to move, <kbd>Enter</kbd> to open, <kbd>Esc</kbd> to close
        </p>
      </div>
    </dialog>
  );
}
