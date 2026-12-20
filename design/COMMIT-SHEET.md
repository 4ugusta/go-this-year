# COMMIT-SHEET — Go This Year (redesign, 21 Dec 2026)

Register: system (home, planner, three panels, dialogs). No scroll peak; one signature.

## 1. Signature
The globe is an illustrated atlas, not a photo: flat painted land in five tones, stepped
sea depth with contour lines, inked coastlines, cel lighting. As soon as From and To are
picked on the home screen, the route draws itself across that atlas, a small illustrated
vehicle sets off along it, and the price rolls up digit by digit under the sentence.

## 2. Color
Sea blue `oklch(0.66 0.11 228)` drenches the globe and the sky behind it (tier: drenched on
the canvas, restrained on panels). Panels are true off white `oklch(0.985 0.004 250)` with
ink `oklch(0.27 0.06 262)`. One accent: road-sign yellow `oklch(0.86 0.172 88)` (the route
and the main button; it is the highway-sign brand, not an amber glow). Land tones are a
fixed five-step atlas palette (green, sage, ochre, clay, snow).
Background L: home 0.90 (first sunrise of the year, a lit sky), planner 0.92. Night theme
is the only dark surface and is opt-in.
Not lavender, not cream: the warmth lives in the land tones and the sunrise band, never
in the page background.

## 3. Type
Display: Young Serif (a chunky storybook serif; reads like a printed atlas title).
Text: Overpass Variable (the US highway-sign face, kept from v1 for numbers and labels).
Axis: soft old-style serif × engineered signage sans. Inter never considered.

## 4. Grid break
On home the postcard row runs wider than the text column and its last card sits over the
globe, so the example trips are laid on the atlas rather than beside it.

## 5. Motion budget (no scroll triggers; this is an app)
1. Route draw: the line grows leg by leg on the globe (dash progress) when a trip loads.
2. Odometer digits on every total (each digit rolls on its own, 40 ms stagger).
3. Physical UI: tab indicator slides, savings jar fills on a spring, postcards lift.
Reduced motion: line appears whole, digits swap with a 120 ms cross fade, no lift.

## 6. Reflex check
a) Trip planner = white cards over a Google style map, blue pins, Inter, a stat row.
b) The "premium" escape = a dark photoreal 3D globe with glowing arcs (v1 of this site).
c) Ours = a printed illustrated atlas you would pin to the fridge on 1 January: flat
   painted globe, inked spot illustrations for every mode and cost, ticket and jar objects.

## 7. House tells broken
1. Near black by default → lit sunrise sky, L 0.90; drama from cel shadow on the globe.
2. Logo / status / action header → no top bar; the brand sits in the hero sentence on
   home and on the boarding pass in the planner, actions live on the pass.
3. Glow as depth → no atmosphere glow; a cel terminator and an inked rim.
