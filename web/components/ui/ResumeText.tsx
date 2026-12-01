import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { linkText, RESUME, resumeDoc, type Seg } from "@/lib/resume";

const CASE_TITLE: Record<string, string> = { "/work/lumos-ai/": "Lumos", "/work/repo-ai/": "repo-ai", "/work/syllabi/": "Syllabi", "/work/syncspec/": "SyncSpec", "/work/medx/": "MedX" };
const LINKS = RESUME.links.map((l) => ({ url: l.url, text: linkText(l.url) }));

/** Turns the printed link words inside a run of text into real links. */
function linkify(t: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  let rest = t;
  let n = 0;
  for (;;) {
    let best: { at: number; l: (typeof LINKS)[number] } | null = null;
    for (const l of LINKS) {
      const at = rest.indexOf(l.text);
      if (at >= 0 && (!best || at < best.at)) best = { at, l };
    }
    if (!best) break;
    if (best.at) out.push(rest.slice(0, best.at));
    const external = !best.l.url.startsWith("mailto:");
    out.push(
      <a key={`${key}-${n++}`} href={best.l.url} {...(external ? { target: "_blank", rel: "noopener" } : {})}>
        {best.l.text}
        {external ? <span className="sr-only"> (opens in a new tab)</span> : null}
      </a>,
    );
    rest = rest.slice(best.at + best.l.text.length);
  }
  if (rest) out.push(rest);
  return out;
}

function Segs({ segs, k }: { segs: Seg[]; k: string }) {
  return (
    <>
      {segs.map((s, i) => {
        // Words printed under a link on the page are that link.
        if (s.u) {
          const external = !s.u.startsWith("mailto:");
          return (
            <a key={i} href={s.u} {...(external ? { target: "_blank", rel: "noopener" } : {})}>
              {s.t}
              {external ? <span className="sr-only"> (opens in a new tab)</span> : null}
            </a>
          );
        }
        const inner = linkify(s.t, `${k}-${i}`);
        // A project title in bold opens its case study on this site.
        const cs = s.b ? RESUME.internal.find((l) => s.t.trim().startsWith(CASE_TITLE[l.url] ?? "\u0000")) : undefined;
        if (cs)
          return (
            <strong key={i}>
              <Link href={cs.url}>{s.t.trim()}</Link>
            </strong>
          );
        if (s.b) return <strong key={i}>{inner}</strong>;
        if (s.i) return <em key={i}>{inner}</em>;
        return <Fragment key={i}>{inner}</Fragment>;
      })}
    </>
  );
}

/** The résumé as plain text: for screen readers, for copying, and for when the 3D print can't load. */
export default function ResumeText() {
  const doc = resumeDoc();
  return (
    <div className="resume-text">
      <p className="resume-text__name">{doc.name}</p>
      <ul className="resume-text__contact">
        {doc.contact.map((c, i) => (
          <li key={i}>{linkify(c, `c${i}`)}</li>
        ))}
      </ul>
      {doc.sections.map((sec) => (
        <section key={sec.title} aria-label={sec.title}>
          <h3>{sec.title}</h3>
          {(() => {
            // Entries stand alone; consecutive items form one list.
            const parts: ReactNode[] = [];
            let items: ReactNode[] = [];
            const flush = () => {
              if (items.length) parts.push(<ul key={`u${parts.length}`}>{items}</ul>);
              items = [];
            };
            sec.blocks.forEach((b, i) => {
              if (b.kind === "entry") {
                flush();
                parts.push(
                  <p key={i} className={b.role ? "resume-text__role" : "resume-text__org"}>
                    <Segs segs={b.left} k={`${sec.title}${i}`} />
                    <span>{b.right}</span>
                  </p>,
                );
              } else
                items.push(
                  <li key={i} className={b.sub ? "is-sub" : undefined}>
                    <Segs segs={b.segs} k={`${sec.title}${i}`} />
                  </li>,
                );
            });
            flush();
            return parts;
          })()}
        </section>
      ))}
    </div>
  );
}
