# DESIGN.md — Go This Year

Read this before changing any screen. The decisions behind it are in COMMIT-SHEET.md.

## Tokens (src/styles.css, "v2" block)
- Atlas palette: `--a-ink --a-paper --a-navy --a-sea --a-sky --a-sun --a-coral --a-green --a-sage --a-ochre --a-clay`.
  Illustrations and the globe texture use only these. Cost colours `--c-*` map onto them.
- Type: `--display` (Young Serif 400) for titles, totals, stamps and the calendar date.
  Overpass Variable for everything else. No other faces.
- Corners: chips 4, buttons 6, inner cards 8, cards and postcards 10, panels and the pass 12.

## Illustration rules (src/ui/art.tsx)
Flat fills from the palette, 2px ink line, round joins, at most one highlight.
Vehicles are side views facing right in a 96x48 box. Cost spots sit on a 64x64 sticker disc.
New art is added there, never as a photo or an emoji.

## Motion families (no others)
1. Route draw on the globe (`Globe.drawn`), the vehicle rides the drawing head.
2. Odometer digits (`Roll`), 45 ms stagger from the right.
3. Physical UI: tab ink slide 280 ms, jar fill spring, postcard lift 220 ms.
Reduced motion: lines appear whole, digits cross fade, nothing lifts.

## Globe
Texture is printed offline by `scripts/build_atlas.py`. Shading is cel: three bands by day,
a dawn band at the terminator by night. The limb is an ink hull, not a glow.
