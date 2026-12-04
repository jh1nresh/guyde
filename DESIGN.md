# Guyde Design System & Craft Rules

Durable visual & interaction standards from the optical darkroom redesign and `/polish` pass. Mechanically enforceable CSS/viewport assertions live in `tests/repo-invariants.test.ts`.

## Surfaces & Tokens
- **Ink Dark** (Landing, Standalone Player `/d/[slug]`, Embed `/embed/[slug]`): `#07080D` deep stage, `#0B0D14` page bg, `#11141C` cards, `#1A1E28` raised controls, `#EEF0F5` primary ink.
- **Graphite Dark** (Studio `/studio`): `#0F0F10` rails/top bar, `#141415` neutral canvas (no background gridlines), `#19191B` cards/inputs, `#232325` active controls, `#EDEDED` primary ink.
- **Accent & Semantics**: Optical sky blue `#38BDF8` (active hotspots, focus rings, progress), positive `#4CC38A`, destructive `#E5484D`.

## Layout, Motion & Mobile Craft
- **Aspect & CLS**: All player/studio stages reserve strict `aspect-[16/10]` with explicit `width={1280} height={800}` on slide `<img>`. Use `tabular-nums` on every step counter, zoom factor, coordinate readout, and funnel metric.
- **Tooltip Safety**: Desktop tooltips use `computeSafeTooltipBox()` to flip and clamp strictly within `[0, 100]%`, paired with `line-clamp` + `break-words` + `overflow-y-auto`. Below `640px`, dock the step callout card below the stage so 390px viewports never clip.
- **Mobile Native**: Use `min-h-dvh`, `viewportFit: "cover"` (never disable zoom), `env(safe-area-inset-bottom)`, `>=16px` inputs on coarse pointers / `<640px`, `touch-action: manipulation`, `-webkit-tap-highlight-color: transparent`, and `@media (hover: hover) and (pointer: fine)` for hover surfaces.
- **Motion**: Standardize on `cubic-bezier(0.22, 1, 0.36, 1)`. Keep UI transitions `<=240ms`, camera pan/zoom GPU-only and interruptible (`transform` on `transform-origin: 0 0`), and honor `@media (prefers-reduced-motion: reduce)` across both keyframes and camera/tooltip transitions.
- **Tactile Controls**: Every primary/secondary control ships with `active:scale-[0.98]`, crisp `focus-visible:ring-2`, and live `<kbd data-pressed>` keycap depression on keyboard navigation.
