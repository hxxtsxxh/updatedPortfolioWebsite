import Link from "next/link";
import { gallery } from "@/content/gallery";
import ExperienceMount from "@/components/exposure/ExperienceMount";
import Gallery from "@/components/gallery/Gallery";
import ContactIcon from "@/components/ui/ContactIcon";
import PlateIndex from "@/components/ui/PlateIndex";
import RingLinks from "@/components/ui/RingLinks";
import { ringIndex } from "@/lib/rings";
import { identity, roles } from "@/content/site";

const PLATES = [
  { href: "#top", label: "Heet Shah", from: 0, to: 0 },
  { href: "#work", label: "Projects", from: 1, to: 1 },
  { href: "#experience", label: "Experience", from: 2, to: 2 },
  { href: "#contact", label: "Contact", from: 3, to: 3 },
];

export default function Home() {
  return (
    <>
      <ExperienceMount planKey="home" scroll scrim />
      <picture className="still">
        <source srcSet="/media/exposure-still-900.webp" media="(max-width: 900px)" />
        <img src="/media/exposure-still.webp" alt="" />
      </picture>

      <section className="plate plate--hero" id="top" data-plate="0" aria-labelledby="name">
        <div className="plate__text">
          <h1 id="name" className="gl-title">
            {identity.name}
          </h1>
          <p className="lede">{identity.positioning}</p>
          {identity.availability ? <p className="availability">{identity.availability}</p> : null}
          <ul className="affil" aria-label="Work and education">
            <li>
              <span className="affil__logo affil__logo--ibm" role="img" aria-label="IBM" />
              <span>
                <strong>Software Developer</strong> in San Jose, CA
              </span>
            </li>
            <li>
              <span className="affil__logo affil__logo--gt" role="img" aria-label="Georgia Tech" />
              <span>
                <strong>Alma mater</strong>: Georgia Tech, B.S. Computer Science, 2026
              </span>
            </li>
          </ul>
          <ul className="glance" aria-label="Quick links">
            <li>
              <Link href="/resume/">Résumé</Link>
            </li>
            <li>
              <a href={`mailto:${identity.email}`}>Email</a>
            </li>
            <li>
              <a href={identity.github.href} rel="noopener" target="_blank">
                GitHub<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
            <li>
              <a href={identity.linkedin.href} rel="noopener" target="_blank">
                LinkedIn<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          </ul>
          <a className="hero-gallery" href="#work">
            See all {gallery.length} projects
          </a>
        </div>
      </section>

      <section className="plate plate--gallery" id="work" data-plate="1" aria-labelledby="h-work">
        <Gallery home />
      </section>

      <section className="plate plate--tall" id="experience" data-plate="2" aria-labelledby="h-exp">
        <div className="plate__text">
          <h2 id="h-exp">Experience</h2>
          <p className="caption">Star trails, one ring for each role, the newest outermost. Point at a role to light its ring; click a ring to move in.</p>
          <ol className="roles">
            {roles.map((r) => (
              <li key={r.company} data-ring={ringIndex(r.company)}>
                <p className="roles__head">
                  <strong>{r.company}</strong> {r.title}
                </p>
                <p className="roles__when">
                  {r.start} to {r.end === "Present" ? "now" : r.end}, {r.location}
                </p>
                <p className="roles__lead">{r.lead}</p>
              </li>
            ))}
          </ol>
          <p className="cta">
            <Link href="/about/#experience">Everything I did in each role</Link>
          </p>
        </div>
      </section>

      <section className="plate plate--end" id="contact" data-plate="3" aria-labelledby="h-contact">
        <div className="plate__text">
          <h2 id="h-contact" className="gl-title">Say hello</h2>
          <ul className="contact">
            <li>
              <ContactIcon kind="mail" />
              <a href={`mailto:${identity.email}`}>{identity.email}</a>
            </li>
            <li>
              <ContactIcon kind="github" />
              <a href={identity.github.href} rel="noopener" target="_blank">
                GitHub, {identity.github.handle}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
            <li>
              <ContactIcon kind="linkedin" />
              <a href={identity.linkedin.href} rel="noopener" target="_blank">
                LinkedIn, {identity.linkedin.handle}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
            <li>
              <ContactIcon kind="resume" />
              <span>
                <Link href="/resume/">Résumé</Link>, or the <a href={identity.resume}>PDF</a>
              </span>
            </li>
            <li>
              <ContactIcon kind="about" />
              <span>
                <Link href="/about/">About me</Link>
              </span>
            </li>
            <li className="contact__small">
              <ContactIcon kind="card" />
              <span>
                <a href="/heet-shah.vcf">Save my contact card</a>, <Link href="/accessibility/">Accessibility</Link>
              </span>
            </li>
          </ul>
        </div>
      </section>
      <PlateIndex plates={PLATES} />
      <RingLinks />
    </>
  );
}
