import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import Link from "next/link";
import ExperienceMount from "@/components/exposure/ExperienceMount";
import { about, education, identity, moreWork, roles, skills } from "@/content/site";
import { LinkList } from "@/components/ui/Links";
import RingLinks from "@/components/ui/RingLinks";
import { ringIndex } from "@/lib/rings";
import SkillFilter from "@/components/ui/SkillFilter";
import SpotlightCard from "@/components/bits/SpotlightCard";
import ProximityTitle from "@/components/bits/site/ProximityTitle";

export const metadata: Metadata = pageMeta("/about/", "About", `About ${identity.name}: ${identity.positioning}`, "/media/og-about.jpg", "Star trails with one labelled ring for each role.");

export default function About() {
  return (
    <>
      <ExperienceMount planKey="about" scroll />
      <RingLinks />
      <article className="page">
        <header className="page__hero page__hero--short">
          <div>
            <Link className="back" href="/">
              Back to the exposures
            </Link>
            <ProximityTitle className="page-title" text="About" />
            <p className="page-sub">{identity.positioning}</p>
          </div>
        </header>
        <div className="page__body">
          {about.map((t) => (
            <p key={t}>{t}</p>
          ))}
          <dl className="dl">
            <dt>Now</dt>
            <dd>
              {identity.role}, {identity.location}
            </dd>
            <dt>Education</dt>
            <dd>
              {education.school}, {education.degree} ({education.concentration}), {education.dates}
            </dd>
          </dl>

          <h2 id="experience">Experience</h2>
          {roles.map((r) => (
            <SpotlightCard key={r.company} className="role-card" spotlightColor="rgba(255, 176, 74, 0.2)" spotlightSize={320} intensity={0.22} data-ring={ringIndex(r.company)}>
              <h3>
                {r.company}, {r.title}
              </h3>
              <p className="context">
                {r.start} to {r.end === "Present" ? "now" : r.end}, {r.location}
              </p>
              <p>{r.lead}</p>
              <ul className="bullets">
                {r.highlights.map((h) => (
                  <li key={h.text}>
                    {h.label ? <strong>{h.label}. </strong> : null}
                    {h.text}
                  </li>
                ))}
              </ul>
            </SpotlightCard>
          ))}

          {/* Scroll markers for the sky: star trails up to here, then the skill constellations. */}
          <div data-plate="0" aria-hidden="true" />
          <h2 id="more-work">More work</h2>
          {moreWork.map((m) => (
            <section key={m.title}>
              <h3>{m.title}</h3>
              <p className="context">{m.context}</p>
              <p>{m.summary}</p>
              <LinkList links={m.links} />
            </section>
          ))}

          <section data-plate="1" aria-labelledby="skills">
            <h2 id="skills">Skills</h2>
            <p className="caption">Drawn in the sky behind this page, one constellation for each group.</p>
            <dl className="dl">
              {skills.map((g) => (
                <div key={g.label} style={{ display: "contents" }}>
                  <dt>{g.label}</dt>
                  <dd>{g.items.join(", ")}</dd>
                </div>
              ))}
            </dl>
            <SkillFilter />
          </section>

          <h2 id="contact">Contact</h2>
          <ul className="contact">
            <li>
              <a href={`mailto:${identity.email}`}>{identity.email}</a>
            </li>
            <li>
              <a href={identity.github.href} rel="noopener" target="_blank">
                GitHub, {identity.github.handle}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
            <li>
              <a href={identity.linkedin.href} rel="noopener" target="_blank">
                LinkedIn, {identity.linkedin.handle}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
            <li>
              <span>
                <Link href="/resume/">Résumé</Link>, or the <a href={identity.resume}>PDF</a>
              </span>
            </li>
            <li className="contact__small">
              <span>
                <a href="/heet-shah.vcf">Save my contact card</a>, <Link href="/accessibility/">Accessibility</Link>
              </span>
            </li>
          </ul>
        </div>
      </article>
    </>
  );
}
