import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import Link from "next/link";
import { notFound } from "next/navigation";
import ExperienceMount from "@/components/exposure/ExperienceMount";
import { LinkList } from "@/components/ui/Links";
import Architecture from "@/components/case/Architecture";
import TerminalReplay from "@/components/case/TerminalReplay";
import RecordingVideo from "@/components/case/RecordingVideo";
import SyncDemo from "@/components/case/SyncDemo";
import RepoAiWalkthrough from "@/components/walkthroughs/RepoAiWalkthrough";
import LumosWalkthrough from "@/components/walkthroughs/LumosWalkthrough";
import SyllabiWalkthrough from "@/components/walkthroughs/SyllabiWalkthrough";
import MedxWalkthrough from "@/components/walkthroughs/MedxWalkthrough";
import type { Finding } from "@/content/types";
import { gallery } from "@/content/gallery";
import ProximityTitle from "@/components/bits/site/ProximityTitle";
import Shiny from "@/components/bits/site/Shiny";
import CaptureCard from "@/components/bits/site/CaptureCard";
import DecisionCard from "@/components/bits/site/DecisionCard";
import NextCard from "@/components/bits/site/NextCard";

function Findings({ items }: { items: Finding[] }) {
  return (
    <ul className="findings">
      {items.map((f) => (
        <li key={f.text}>
          <p>{f.text}</p>
          <p className="findings__src">
            {f.href ? (
              <a href={f.href} target="_blank" rel="noopener">
                {f.source}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              f.source
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}
import { getProject, projects } from "@/content/projects";

export const dynamicParams = false;
export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = getProject((await params).slug);
  return p ? pageMeta(`/work/${p.slug}/`, p.title, p.summary, `/media/og-${p.slug}.jpg`, `${p.title}, drawn in light over wet asphalt at night.`) : {};
}


export default async function CaseStudy({ params }: { params: Promise<{ slug: string }> }) {
  const p = getProject((await params).slug);
  if (!p) notFound();
  const i = projects.findIndex((x) => x.slug === p.slug);
  const next = projects[(i + 1) % projects.length]!;
  const nextItem = gallery.find((g) => g.id === next.slug)!;
  return (
    <>
      <ExperienceMount planKey={`case:${p.slug}`} caseTitle={p.title} />
      <article className="page">
        <header className="page__hero">
          <div>
            <Link className="back" href="/#work">
              Back to all projects
            </Link>
            <ProximityTitle className="page-title" text={p.title} />
            <p className="page-sub">{p.summary}</p>
          </div>
        </header>
        <div className="page__body">
          <dl className="dl">
            <dt>Context</dt>
            <dd>
              {p.context}
              {p.year && !p.context.includes(p.year) ? `, ${p.year}` : ""}
            </dd>
            {p.recognition && (
              <>
                <dt>Recognition</dt>
                <dd>
                  <Shiny text={p.recognition} />
                </dd>
              </>
            )}
            <dt>My role</dt>
            <dd>{p.role}</dd>
          </dl>
          <ul className="stack" aria-label="Built with">
            {p.stack.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <LinkList links={p.links} />

          {p.demo === "syncspec" && <SyncDemo />}
          {p.demo === "repo-ai" && <RepoAiWalkthrough />}
          {p.demo === "lumos" && <LumosWalkthrough />}
          {p.demo === "syllabi" && <SyllabiWalkthrough />}
          {p.demo === "medx" && <MedxWalkthrough />}

          {p.recording && (
            <>
              <h2>In use</h2>
              <figure className="evidence-fig">
                {p.recording.kind === "cast" ? (
                  <TerminalReplay src={p.recording.src} title={p.recording.title} />
                ) : (
                  <RecordingVideo {...p.recording} />
                )}
                <figcaption>{p.recording.caption}</figcaption>
              </figure>
            </>
          )}

          <h2>The problem</h2>
          {p.problem.map((t) => (
            <p key={t}>{t}</p>
          ))}

          {p.captures.map((c) => (
            <figure key={c.src} className="capture-fig">
              <CaptureCard src={c.src} alt={c.alt} width={c.width} height={c.height} />
              <figcaption>{c.caption}</figcaption>
            </figure>
          ))}

          {p.architecture && (
            <>
              <h2>How it works</h2>
              <Architecture a={p.architecture} id={`arch-${p.slug}`} />
            </>
          )}

          <h2>Constraints</h2>
          <ul className="bullets">
            {p.constraints.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>

          <h2>Decisions</h2>
          <div className="decisions">
            {p.decisions.map((d) => (
              <DecisionCard key={d.heading}>
                <section>
                  <h3>{d.heading}</h3>
                  {d.body.map((t) => (
                    <p key={t}>{t}</p>
                  ))}
                </section>
              </DecisionCard>
            ))}
          </div>

          {p.evidence && (
            <figure>
              <pre className="evidence">{p.evidence.lines.join("\n")}</pre>
              <figcaption>{p.evidence.caption}</figcaption>
            </figure>
          )}

          {p.broke && (
            <>
              <h2>What broke</h2>
              <Findings items={p.broke} />
            </>
          )}
          {p.next && (
            <>
              <h2>What&rsquo;s next</h2>
              <Findings items={p.next} />
            </>
          )}

          <h2>Where it stands</h2>
          {p.status.map((t) => (
            <p key={t}>{t}</p>
          ))}
          <p className="sources">Sources: {p.sources.join("; ")}.</p>

          <nav className="next" aria-label="More case studies">
            <NextCard href={`/work/${next.slug}/`} title={next.title} line={nextItem.line} image={`/media/gallery/${next.slug}`} />
            <Link href="/#work">Back to all projects</Link>
          </nav>
        </div>
      </article>
    </>
  );
}
