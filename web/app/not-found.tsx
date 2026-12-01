import type { Metadata } from "next";
import Link from "next/link";
import ExperienceMount from "@/components/exposure/ExperienceMount";

export const metadata: Metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <>
      <ExperienceMount planKey="lost" />
      <article className="page">
        <header className="page__hero page__hero--short">
          <div>
            <h1 className="page-title">Nothing was exposed here</h1>
            <p className="page-sub">This address doesn’t match a page. The frame was overexposed; give it a second to recover.</p>
            <p>
              <Link href="/">Go to the home page</Link> or press <kbd>/</kbd> to jump anywhere.
            </p>
          </div>
        </header>
      </article>
    </>
  );
}
