# Long Exposure: design notes

## The idea
The whole site is one night photograph that keeps developing as you scroll. About 262,000 points of light, simulated on the GPU, are the only drawing material. Every scene borrows a real long-exposure photography genre (light painting, star trails, city traffic trails), chosen because it says something true about the project.

Between plates, particles do not cross-fade. Each one leaves its formation, travels through a shared point between the two scenes (a quadratic Bézier), and fans out into the next. The hand-over reads as one beam of light carried along the street.

## Technique
- **Formations (`lib/engine/formations.ts`)**: a CPU builder writes, for every particle, a start point, an end point or orbit, a phase, a colour and a size. Particles can be still, flow along a segment (traffic, crawling light along a letter) or orbit a centre on any tilted circle (star trails, node orbs, the light orb). Lines get per-particle intensity from their density, so a sparse title and a dense graph read at the intended brightness.
- **Simulation (`lib/engine/shaders.ts`)**:
  - velocity and position GPGPU textures (512² on desktop, 320² on phones, 224² low);
  - a critically damped spring to a time-varying target, plus curl noise;
  - staggered per-particle hand-over;
  - a "light wand" force at the pointer;
  - an invisible wrap for particles that finish a flow.
- **Rendering**: each particle is an instanced quad stretched in screen space from its position back along its velocity (a motion streak), widened by its own circle of confusion (depth of field), so out-of-focus lights become soft discs with bright rims. The intensity is energy-normalised.
- **Wet asphalt**: three.js `Reflector` with a custom shader. The reflection target is mipmapped, and roughness from the CC0 Poly Haven map selects the blur level. Low-frequency noise makes sharp puddles. The OpenGL normal map distorts the reflection, and the blurriest mip lights the asphalt itself.
- **Post-processing** (`postprocessing`):
  - mipmap bloom, AgX tone mapping, light radial chromatic aberration, grain and vignette.
- **Camera**: per-plate poses, interpolated with a small arc, pulled back until the scene fits the free part of the screen (right 63% beside the text on wide screens, upper part on phones), with pointer parallax. Focus follows the scene.

## Type, colour, layout
- **Type:** light-drawn display type (EMS Allure and EMS Readability, single-stroke engraving fonts) for names and titles, and Instrument Sans for all reading text.
- **Colour:** the colours of night photography. Near-black blue night (#03050b), sodium amber (#FFB04A / #FF8F3A), headlight white-blue, tail-light red, star blue, plus teal and pink for SyncSpec's two editors.
- **Layout:** a left text column that sticks while its scene holds, the scene framed in the remaining space, and a small plate index on the right. The camera settings have no button on screen: they open with C or from Jump to.

## Accessibility and fallbacks
- **Text and links:** every word in the scenes is also in the HTML. Titles drawn in light keep a real heading for screen readers (visually hidden only while WebGL runs).
- **Fallbacks:** without JavaScript or WebGL2, visitors get a still rendered from the scene plus the full text on a dark panel. A lost context switches to the same still.
- **Reduced motion:** reduced motion (or the Calm motion button, remembered per browser) does three things:
  - removes turbulence, parallax and the wand;
  - slows time to a quarter;
  - snaps particles to their targets and fades them through a hand-over instead of flying.
- **Keyboard and pointer:** the canvas is `aria-hidden` and never takes focus.
- **Pages:** case studies (`/work/<slug>/`) and `/about/` are complete static pages over a calmer single-scene background with a blurred reading panel.
