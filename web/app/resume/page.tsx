import type { Metadata } from "next";
import { pageMeta } from "@/lib/meta";
import ExperienceMount from "@/components/exposure/ExperienceMount";
import PrintControls from "@/components/ui/PrintControls";
import ResumeText from "@/components/ui/ResumeText";
import { identity } from "@/content/site";
import { RESUME_UPDATED } from "@/lib/resume-meta";

export const metadata: Metadata = pageMeta(
  "/resume/",
  "Résumé",
  `${identity.name}'s résumé, written in light and developed as a print. The original PDF opens in one click.`,
  "/media/og-resume.jpg",
  `${identity.name}'s résumé as a print hanging from a line of light at night.`,
);

export default function Resume() {
  return (
    <>
      <ExperienceMount planKey="resume" />
      <div className="print-scroll" data-print-scroll aria-hidden="true" />
      <div className="print-ui" data-panel>
        <div className="print-ui__title">
          <h1>Résumé</h1>
          <p className="print-ui__hint">
            <span className="hint__js">The light writes it, then the paper develops. Scroll to read up close; links on the page work.</span>
          </p>
          <p className="print-ui__updated">
            Updated {RESUME_UPDATED}. Also as <a href="/resume.txt">plain text</a>.
          </p>
        </div>
        <div className="print-controls">
          <a href={identity.resume} target="_blank" rel="noopener">
            Open the PDF
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <a href={identity.resume} download="Heet-Shah-Resume.pdf">
            Download
          </a>
          <PrintControls />
        </div>
      </div>

      <figure className="print-fallback">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/resume-print-1700.webp" loading="lazy" width={1700} height={2200} alt={`${identity.name}'s résumé, one page. Its text follows below.`} />
      </figure>

      <section id="text-version" className="print-text" aria-labelledby="text-version-title" data-panel>
        <div className="print-text__bar">
          <h2 id="text-version-title" tabIndex={-1}>
            Text version
          </h2>
          <button type="button" data-close className="print-text__close">
            Close
          </button>
        </div>
        <ResumeText />
      </section>
    </>
  );
}
