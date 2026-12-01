import Link from "next/link";
import SpotlightCard from "../SpotlightCard";

/** The next case study, previewed: a light follows the pointer across it (React Bits SpotlightCard). */
export default function NextCard({ href, title, line, image }: { href: string; title: string; line: string; image: string }) {
  return (
    <SpotlightCard className="next-card" spotlightColor="rgba(255, 176, 74, 0.22)" spotlightSize={340} intensity={0.24}>
      <Link href={href} className="next-card__link">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${image}-480.webp`} alt="" width={480} height={300} loading="lazy" />
        <span className="next-card__text">
          <span className="next-card__label">Next case study</span>
          <span className="next-card__title">{title}</span>
          <span className="next-card__line">{line}</span>
        </span>
      </Link>
    </SpotlightCard>
  );
}
