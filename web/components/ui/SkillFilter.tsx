"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { projectsUsing, usedSkills } from "@/lib/search";

/** Pick a skill to see which projects use it. */
export default function SkillFilter() {
  const skills = useMemo(() => usedSkills(), []);
  const [pick, setPick] = useState<string | null>(null);
  const hits = pick ? projectsUsing(pick) : [];
  return (
    <div className="skillfilter">
      <p className="skillfilter__lead" id="skillfilter-lead">
        Pick a skill to see the projects that use it.
      </p>
      <ul className="skillfilter__chips" aria-labelledby="skillfilter-lead">
        {skills.map((s) => (
          <li key={s}>
            <button type="button" aria-pressed={pick === s} onClick={() => setPick(pick === s ? null : s)}>
              {s}
            </button>
          </li>
        ))}
      </ul>
      <div className="skillfilter__out" aria-live="polite">
        {pick && (
          <p>
            <strong>{pick}</strong>:{" "}
            {hits.map((h, i) => (
              <span key={h.href}>
                {i > 0 ? ", " : ""}
                {h.external ? (
                  <a href={h.href} target="_blank" rel="noopener">
                    {h.title}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                ) : (
                  <Link href={h.href}>{h.title}</Link>
                )}
              </span>
            ))}
          </p>
        )}
      </div>
    </div>
  );
}
