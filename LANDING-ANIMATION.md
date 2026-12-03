# Landing Page Animation

## Current implementation

The landing page puts its animated 2D route map in the hero. The map shows a
user marker following a red route to a destination around Federal University of
Oye, Ikole Campus. A route card shows the remaining distance and walking time;
an arrival notice appears as the route completes. The map is an illustration and
does not load a map library or map tiles.

The map is rendered with inline SVG geometry in
`apps/web/src/components/landing/map-animation.tsx`. Its animation uses
`requestAnimationFrame` to move the location marker and update the route and
distance. It loops on an eight-second cycle. No new animation dependency is
needed.

Sections and cards use Motion for a one-time reveal as they enter the viewport.
They move upward and fade in; related cards appear with a short stagger. The
Search, See inside, Find your way section has a connecting line that fills
across the three steps as the section scrolls through view. It runs horizontally
on desktop and vertically on mobile. A thin blue page progress line also follows
the visitor's scroll position.

## Accessibility and data use

- When `prefers-reduced-motion` is enabled, the map shows a still route and the
  page sections appear without reveal motion.
- When the browser reports data-saving mode, the map and arrival notice stop
  animating and the section reveals are disabled.
- The map is illustrative SVG, not real map tiles or a video.
- Keep the layout readable and usable when animation is disabled.
