# React Bits on this site

Components from [React Bits](https://reactbits.dev) (MIT + Commons Clause), copied into the repository (no package) and fitted to the site. Each file keeps a header naming its source. All of them stay still in calm motion.

| Component | Where | What it does here | Changes made |
|---|---|---|---|
| ChromaGrid | The gallery (home and /work/) | Cards stay black and white; the pointer carries a light that brings colour back | Site palette, internal links, any media, light follows keyboard focus, full colour on touch screens |
| GooeyNav | Gallery filters | The selected pill bursts into sparks and re-forms on the new filter | Filter buttons with aria-pressed in a labelled group; refs written after render |
| ClickSpark | Every page | Clicks throw a few small warm sparks | Off in calm motion |
| ShinyText | Award lines in the gallery and on case studies | A glint crosses "2nd place…" | Off in calm motion |
| VariableProximity | Gallery heading, About heading, every case study's title | Letters grow heavier and narrower near the pointer (the site's variable font's weight and width axes) | Plain text in calm motion; screen readers read the plain label |
| SpotlightCard | About page roles; the "Next case study" preview at the end of each case study | A soft light follows the pointer | Site surface colours |
| TiltedCard | Case study screenshots | Each screenshot tilts a little toward the pointer, with a glare across it | Sized by each capture's aspect ratio; no flip, tooltip or intro; still in calm motion; refs written after render |
| BorderGlow | Case study "Decisions" | Each decision is a card whose edge lights up nearest the pointer | Site colours |
| GlareHover | Walkthrough phone and browser frames | A glare sweeps across the glass | — |

Removed: StarBorder and Magnet (they were on the hero button and the contact email; both are plain again, and the contact links have icons instead).

Not used: GlassSurface was tried for the case-study footer and left out (it adds a second WebGL renderer and failed the type and lint checks). FuzzyText was tried on the 404 page and removed, because that page's scene already draws "404" in light. Components that need extra packages (motion, gsap, icon sets) were left out to keep the bundle as it is.
