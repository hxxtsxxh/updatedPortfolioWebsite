"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FILTERS, gallery, type GalleryItem, type Tag } from "@/content/gallery";
import { live } from "@/lib/engine/live";
import { focusScene, requestScene } from "@/lib/engine/stage";
import { HOME_WORK } from "@/lib/engine/plans";
import { ChromaCardBody, ChromaGrid } from "./ChromaGrid";
import GooeyNav from "./GooeyNav";
import LineArt from "./LineArt";
import Shiny from "@/components/bits/site/Shiny";
import ProximityTitle from "@/components/bits/site/ProximityTitle";

type FilterId = "all" | Tag;

function Media({ item, decorative }: { item: GalleryItem; decorative: boolean }) {
  if (item.image)
    return (
      // Plain <img>: the site is a static export with pre-sized WebP files.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`${item.image.src}-960.webp`}
        srcSet={`${item.image.src}-480.webp 480w, ${item.image.src}-960.webp 960w`}
        sizes="(min-width: 1100px) 20vw, (min-width: 640px) 45vw, 92vw"
        width={960}
        height={600}
        alt={decorative ? "" : item.image.alt}
        loading="lazy"
        decoding="async"
      />
    );
  return <LineArt art={item.art!} accent={item.accent} label={decorative ? null : `A light drawing for ${item.title} (an illustration)`} />;
}

/** The project in focus: what it is, and where to go next. */
function Focus({ item }: { item: GalleryItem }) {
  return (
    <div className="gallery__focus" key={item.id}>
      {item.recognition ? (
        <p className="gallery__award">
          <Shiny text={item.recognition} />
        </p>
      ) : (
        <p className="gallery__ctx">{item.context}</p>
      )}
      <h2>{item.title}</h2>
      <p className="gallery__summary">{item.summary}</p>
      <ul className="gallery__stack" aria-label="Built with">
        {item.stack.slice(0, 6).map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <p className="cta">
        {item.tryHref ? <Link href={item.tryHref}>Try it</Link> : null}
        {!item.external ? <Link href={item.href}>Read the case study</Link> : null}
        {item.links.map((l) => (
          <a key={l.href} href={l.href} target="_blank" rel="noopener">
            {l.label}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ))}
      </p>
    </div>
  );
}

/**
 * Every project on one page. The grid is a light table (React Bits' ChromaGrid): prints in black
 * and white until the pointer's light passes over them. The filters are React Bits' GooeyNav. The
 * project you point at (or tab to) is drawn in light by the scene behind the left-hand panel.
 */
/**
 * Where the pointer last really was. When the page scrolls a card under a pointer that hasn't moved,
 * the browser still reports the pointer entering it; comparing positions tells the two apart.
 */
const last = { x: NaN, y: NaN };
if (typeof window !== "undefined")
  window.addEventListener(
    "pointermove",
    (e) => {
      last.x = e.clientX;
      last.y = e.clientY;
    },
    { passive: true },
  );
const pointerMoved = (e: React.PointerEvent) => e.pointerType !== "mouse" || e.clientX !== last.x || e.clientY !== last.y;

export default function Gallery({ home = false }: { home?: boolean }) {
  const [filter, setFilter] = useState<FilterId>("all");
  const [focusId, setFocusId] = useState(gallery[0]!.id);
  const grid = useRef<HTMLDivElement>(null);
  const before = useRef(new Map<string, DOMRect>());
  const shown = gallery.filter((g) => filter === "all" || g.tags.includes(filter));
  const focus = gallery.find((g) => g.id === focusId) ?? gallery[0]!;

  // The scene: the project in focus, after a short pause so a passing pointer doesn't flicker it.
  // On the home page the gallery is one stop in the scroll sequence, and only its drawing changes.
  const first = useRef(true);
  useEffect(() => {
    const go = () => (home ? focusScene(focus.scene) : requestScene({ key: `gallery:${focus.scene}` }));
    if (first.current) {
      first.current = false;
      if (!home) live.progress = 0;
      go();
      return;
    }
    const t = window.setTimeout(go, 220);
    return () => window.clearTimeout(t);
  }, [focus.scene, home]);
  useEffect(() => () => {
    if (!home) requestScene(null);
  }, [home]);

  const point = (e: React.PointerEvent, id: string) => {
    if (id === focusId || !pointerMoved(e)) return;
    if (home && Math.abs(live.progress - HOME_WORK) > 0.2) return;
    setFocusId(id);
  };

  const choose = (i: number) => {
    const next = FILTERS[i]!.id;
    grid.current?.querySelectorAll<HTMLElement>("[data-id]").forEach((el) => before.current.set(el.dataset.id!, el.getBoundingClientRect()));
    setFilter(next);
    const still = gallery.filter((g) => next === "all" || g.tags.includes(next));
    if (!still.some((g) => g.id === focusId)) setFocusId(still[0]!.id);
  };

  // Filtering: cards that stay glide to their new places; cards that arrive fade in (FLIP).
  useLayoutEffect(() => {
    const prev = before.current;
    if (!prev.size || !grid.current) return;
    const calm = live.calm || matchMedia("(prefers-reduced-motion: reduce)").matches;
    grid.current.querySelectorAll<HTMLElement>("[data-id]").forEach((el) => {
      if (calm) return;
      const was = prev.get(el.dataset.id!);
      const now = el.getBoundingClientRect();
      if (was) {
        const dx = was.left - now.left, dy = was.top - now.top;
        if (Math.abs(dx) + Math.abs(dy) > 1)
          el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 460, easing: "cubic-bezier(.2,.75,.2,1)" });
      } else el.animate([{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: "ease-out" });
    });
    prev.clear();
  }, [filter]);

  return (
    <div className="gallery">
      <aside className="gallery__view" aria-label="Project in focus">
        <div className="gallery__head">
          {home ? <ProximityTitle as="h2" id="h-work" className="gallery__title" text="Projects" /> : <ProximityTitle className="gallery__title" text="All projects" />}
          <p className="gallery__lead">
            Everything I&rsquo;ve built, side by side.{" "}
            <span className="gallery__hint--pointer">Point at a project and it&rsquo;s drawn in light here; open it to try it or to read how it works.</span>
            <span className="gallery__hint--touch">Open one to try it or to read how it works.</span>
          </p>
        </div>
        <Focus item={focus} />
      </aside>

      <section className="gallery__wall" aria-label="Projects">
        <div className="gallery__filters">
          <GooeyNav
            label="Show projects by kind"
            items={FILTERS.map((f) => ({ label: f.label }))}
            activeIndex={FILTERS.findIndex((f) => f.id === filter)}
            onChange={choose}
            size="sm"
            color="#ffb04a"
            activeTextColor="#120c04"
            colors={["#ffb04a", "#ffcf5a", "#4fd1c5", "#a78bfa", "#6d9bff"]}
            particleCount={12}
            style={{ "--gn-frame": "rgba(12, 15, 24, 0.72)" } as React.CSSProperties}
          />
          <p className="gallery__count" aria-live="polite">
            {shown.length === gallery.length ? `${gallery.length} projects` : `${shown.length} of ${gallery.length} projects`}
          </p>
        </div>

        <div ref={grid}>
          <ChromaGrid columns={3} minCardWidth={230} layoutKey={filter} className="gallery__grid">
            {shown.map((item) => {
              const body = (
                <ChromaCardBody media={(decorative) => <Media item={item} decorative={decorative} />}>
                  <span className="chroma-title">{item.title}</span>
                  <span className={`gallery__meta${item.recognition ? " gallery__meta--award" : ""}`}>{item.recognition ? <Shiny text={item.recognition} /> : item.context}</span>
                  <span className="gallery__line">{item.line}</span>
                  {item.external ? <span className="sr-only"> ({item.links[0]!.label}, opens in a new tab)</span> : null}
                </ChromaCardBody>
              );
              const common = {
                className: `chroma-card gallery__card${item.id === focus.id ? " is-focus" : ""}`,
                "data-chroma-area": "",
                "data-id": item.id,
                style: { "--chroma-accent": item.accent } as React.CSSProperties,
                // Only a pointer that moves onto a card brings it into focus (not the page scrolling it
                // under a resting one), and on the home page only while the gallery is the stop on screen.
                onPointerEnter: (e: React.PointerEvent) => point(e, item.id),
                onPointerMove: (e: React.PointerEvent) => point(e, item.id),
                onFocus: () => setFocusId(item.id),
              };
              return item.external ? (
                <a key={item.id} href={item.href} target="_blank" rel="noopener" {...common}>
                  {body}
                </a>
              ) : (
                <Link key={item.id} href={item.href} {...common}>
                  {body}
                </Link>
              );
            })}
          </ChromaGrid>
        </div>
      </section>
    </div>
  );
}
