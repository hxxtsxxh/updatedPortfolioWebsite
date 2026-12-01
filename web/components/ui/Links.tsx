import type { ExternalLink } from "@/content/types";

/** External links, each described honestly by what it opens. */
export function LinkList({ links, className = "links" }: { links: ExternalLink[]; className?: string }) {
  return (
    <ul className={className}>
      {links.map((l) => (
        <li key={l.href}>
          <a href={l.href} rel="noopener" target="_blank">
            {l.label}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
