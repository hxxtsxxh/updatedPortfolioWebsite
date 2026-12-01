import type { Metadata } from "next";
import Link from "next/link";
import ExperienceMount from "@/components/exposure/ExperienceMount";
import { identity } from "@/content/site";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = pageMeta("/accessibility/", "Accessibility", "What this site does for accessibility, what has been tested, and what hasn't.", "/media/og-exposure.jpg", "Light painted over wet asphalt at night.");

export default function Accessibility() {
  return (
    <>
      <ExperienceMount planKey="plain" />
      <article className="page">
        <header className="page__hero page__hero--short">
          <div>
            <Link className="back" href="/">
              Back to the exposures
            </Link>
            <h1 className="page-title">Accessibility</h1>
            <p className="page-sub">The 3D scenes are decoration; everything they show is also on the page as text.</p>
          </div>
        </header>
        <div className="page__body">
          <h2>What the site does</h2>
          <ul className="bullets">
            <li>Every page is plain HTML first. The 3D scene behind it is hidden from screen readers and never takes keyboard focus.</li>
            <li>Each project has a full text case study, and the résumé has a text version and a plain-text file.</li>
            <li>“Calm motion” stops the camera moves and scene changes, and turns itself on when your system asks for reduced motion. “Pause” stops all motion.</li>
            <li>Everything works from the keyboard: Tab through links and controls, or press ? for shortcuts and / to jump anywhere.</li>
            <li>Without WebGL, or without JavaScript, the site shows a still image and all the text.</li>
            <li>Sound is off unless you turn it on.</li>
            <li>Lightning in stormy weather only brightens the sky, a few times a minute at most, and never in calm motion.</li>
          </ul>
          <h2>Weather and privacy</h2>
          <p>
            The street shows the weather where you are. To do that, your browser asks get.geojs.io for your rough location from your IP
            address, then asks Open-Meteo for the current weather there, rounded to about 10&nbsp;km. Neither request carries cookies, and
            the result stays in your browser for half an hour. If your browser sends Global Privacy Control or Do Not Track, neither
            request is made. You can also pick a sky yourself in the camera settings (press C, or choose &ldquo;Camera settings&rdquo; from Jump to); that choice is remembered in your browser.
          </p>
          <h2>What has been tested</h2>
          <ul className="bullets">
            <li>Keyboard use, focus order and visible focus on every page.</li>
            <li>Reduced motion, no WebGL and no JavaScript.</li>
            <li>Chromium on a desktop, and phone and tablet sizes in emulation.</li>
          </ul>
          <h2>What hasn&rsquo;t</h2>
          <ul className="bullets">
            <li>A full pass with a screen reader (VoiceOver, NVDA or JAWS).</li>
            <li>Safari and Firefox. An automated suite for both is part of the site&rsquo;s checks, but it hasn&rsquo;t been run yet.</li>
            <li>Real phones and tablets, as opposed to emulation.</li>
          </ul>
          <h2>Something not working?</h2>
          <p>
            Email <a href={`mailto:${identity.email}`}>{identity.email}</a> and say what you were trying to do. You can also read the{" "}
            <Link href="/resume/">résumé</Link> as text, or download it as a <a href={identity.resume}>PDF</a>.
          </p>
        </div>
      </article>
    </>
  );
}
