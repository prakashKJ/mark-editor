# Mark Editor

A browser-based design tool for an animated character mark: one organic blob
head, two knocked-out eyes, driven entirely by manual controls. Pick a shape,
a colour, place the eyes, then trigger animation states and watch it perform.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production bundle
```

## Architecture

Three decisions everything else hangs off (see `src/mark/`):

1. **Every shape is the same 64-point polygon.** Each of the 9 shapes (plus
   the internal exclamation bar) is an analytic outline — most are ray-cast
   from a "hull/union of disks" core in `geometry.ts` — sampled at 64 uniform
   angles from the centre, emitted as a fixed-structure Catmull-Rom→bezier
   path. Morphing between any two shapes is an element-wise lerp of the two
   point arrays; there is one code path for rendering and no path-morphing
   library.

2. **Eyes are holes, not dark shapes.** A luminance `<mask>` (white head,
   black eyes) applied to a colour-filled rect makes the eyes genuinely
   transparent — the mark works on any background and exports intact.
   `Eyes: knockout / solid` toggle is in the panel; knockout is the default.

3. **The mark shrinks toward a floor line, not its centre.** All shrink /
   bounce / grow transforms happen about (50, 67) in viewBox units —
   `transform-box: view-box` matters here, since motion defaults SVG
   transform origins to `fill-box` (measured from the element's bbox corner).

The animation state machine lives in `useMarkAnimator.ts`: a single effect
owns the head's scale/x/y/rotate/opacity motion values, so no two phases can
fight over a value; interrupting a state stops its loops and the next state
recovers from wherever the values are. All measured timings live in
`motion-config.ts` and are exposed as sliders (the sliders drive the actual
state machine).

Measured-vs-brief note: the grow-back spring was specified as roughly
stiffness 300 / damping 30 with checkpoints 50% @ 110 ms, 90% @ 300 ms.
Simulating the ODE shows 300/30 hits 62% / 99.9% — much too fast. The
shipped default is **315/45** (ζ ≈ 1.27), which lands 50.0% / 90.3% with
strictly zero overshoot. `Idle` state sliders can dial anything else in.

`<Mark config={...} state="idle" />` (`src/mark/Mark.tsx`) is standalone —
no editor imports — and renders a cheap static variant with
`animated={false}` (used for the live shape thumbnails and exports).

## Exports

- **Copy SVG** — current static pose, self-contained, mask included.
- **Copy React** — a standalone `.tsx` with the config baked in as defaults
  (only dependency: React).
- **Record WebM** — mirrors the live preview onto a canvas (`Path2D` +
  `destination-out` knockout) and records via `MediaRecorder`. The background
  is baked into the video (WebM alpha support is unreliable), and the tab
  must stay visible while recording — browsers suspend animation frames for
  hidden tabs. Chrome/Firefox produce WebM; Safari's MediaRecorder support
  differs and may not.

`prefers-reduced-motion` holds static poses and skips every loop.
