/**
 * Every measured constant for the mark lives here — geometry ratios and
 * animation timings alike. Values were measured frame-by-frame off the
 * reference animation; the editor exposes them as tunable controls with
 * these as defaults. Nothing animation-related may be defined elsewhere.
 *
 * All lengths are viewBox units against head diameter D = 100.
 */

import type { EyesConfig } from "./types";

/* ---------------------------------- eyes ---------------------------------- */

/**
 * Dialled in by hand in the editor, superseding the frame-measured starting
 * point (gaze 19/−23, gap 23, 11 × 19, tilt +10). The eyes now sit lower,
 * taller and narrower-set, and lean the other way.
 */
export const EYES_NEUTRAL: EyesConfig = {
  gazeX: 17.5, // +0.175 D
  gazeY: -9.5, // −0.095 D
  gap: 20.5, // 0.205 D
  width: 11.5, // 0.115 D
  height: 25, // 0.25 D
  tilt: -7,
  corner: 1,
  mode: "knockout",
  solidColor: "#0A0A0A",
};

export const EYE_WIDE = { width: 22, height: 39, gap: 30 } as const;
export const EYE_CLOSED = { height: 3.5, width: 15 } as const;
export const EYE_HALF_LIDDED_HEIGHT = 8;
export const EYE_SQUINT = { height: 6, tiltDelta: 8 } as const;

/* ----------------------------- shrink & bounce ----------------------------- */

/** The mark shrinks toward (and bounces off) this point, not its centre. */
export const SHRINK_ORIGIN = { x: 50, y: 67 } as const;
export const DOT_SCALE = 0.156; // dot diameter / D

export const SHRINK = {
  durationMs: 270,
  ease: [0.45, 0.05, 0.55, 0.95] as const,
  /** Eyes scale out this far through the shrink — the lag that sells it. */
  eyeExitAt: 0.4,
} as const;

export const BOUNCE = {
  periodMs: 580,
  /** Apex of the bounce, roughly back at the original head centre. */
  apexRise: 17,
} as const;

export const GROW_BACK = {
  /**
   * Damped spring, zero overshoot. Measured: 50% @110ms, 90% @300ms,
   * settled @450ms. The brief's rough guess (300/30, ζ≈0.87) simulates to
   * 62% @110ms and 99.9% @300ms — much too fast. An ODE grid-search fit
   * gives 315/45 (ζ≈1.27): 50.0% @110ms, 90.3% @300ms, zero overshoot.
   */
  stiffness: 315,
  damping: 45,
  mass: 1,
  /** Eyes fade/scale back in this far through the grow. */
  eyeEnterAt: 0.6,
} as const;

/* ---------------------------------- idle ---------------------------------- */

export const IDLE = {
  breathScale: 0.015, // ±1.5%
  breathPeriodMs: 4000,
  blinkMinDelayMs: 2000,
  blinkMaxDelayMs: 6000,
  blinkCloseMs: 70,
  blinkHoldMs: 40,
  blinkOpenMs: 110,
} as const;

/**
 * Gaze waypoints (offsets from the configured gaze) for the look-around loop.
 * The downward glance is capped at +26.5: neutral now rests 13.5 units lower
 * than the gaze these offsets were authored against, and the old +40 pushed
 * the eyes clean through the bottom of the capsule and triangle.
 */
export const LOOK_AROUND = {
  waypoints: [
    { x: 0, y: 0, dwellMs: 500 },
    { x: -38, y: 26, dwellMs: 650 },
    { x: -44, y: 2, dwellMs: 420 },
    { x: -12, y: 26.5, dwellMs: 650 },
    { x: 9, y: 4, dwellMs: 900 },
  ],
  spring: { stiffness: 170, damping: 20 },
} as const;

/** Springs that smooth discrete eye-parameter changes (presets, sliders). */
export const EYE_SPRING = { stiffness: 520, damping: 35 } as const;

/* ------------------------------- shape morph ------------------------------- */

export const SHAPE_MORPH = {
  durationMs: 350,
  /** Eyes hide during transit and reappear on arrival. */
  eyeOutMs: 90,
  eyeInMs: 140,
} as const;

/* ---------------------------------- typing --------------------------------- */

export const TYPING = {
  splitMs: 200,
  /** Satellite dot centre offset from the middle dot, viewBox units. */
  spread: 22,
  satelliteScale: 0.82, // relative to the centre dot
  satelliteColor: "#979797",
  pulsePeriodMs: 900,
  pulseStaggerMs: 220,
  pulseOpacityMin: 0.35,
} as const;

/* -------------------------------- exclamation ------------------------------ */

export const EXCLAIM = {
  morphMs: 350,
  wobbleDeg: 6,
  wobblePeriodMs: 900,
  /** The dot under the bar: a small teardrop, per the reference. */
  dot: { cx: 50, cy: 88, r: 7 },
} as const;

/* --------------------------------- entrance -------------------------------- */

export const ENTRANCE = {
  totalMs: 1300,
  /** Dot flies in from off-canvas upper-left, decelerating. */
  from: { x: -95, y: -70 },
  ribbonStrands: 5,
  ribbonWidth: 3.2,
} as const;

/* --------------------------------- dissolve -------------------------------- */

export const DISSOLVE = {
  shrinkMs: 220,
  scatterMs: 620,
  fragments: [
    { dx: -24, dy: -14, r: 7.5 },
    { dx: 18, dy: -22, r: 5.5 },
    { dx: 28, dy: 8, r: 6.5 },
    { dx: -12, dy: 20, r: 4.5 },
    { dx: 4, dy: -2, r: 8.5 },
  ],
} as const;

/* ----------------------------------- orbit --------------------------------- */

export const ORBIT = {
  rings: 5,
  strokeWidth: 4.5,
  periodMs: 2600,
  /** Head tumble underneath the rings. */
  tumblePeriodMs: 5200,
  tumbleDeg: 9,
  /**
   * Gaze circuit while thinking; at `hide` waypoints the head has rotated
   * far enough that we're "seeing the back of it" — eyes pop away.
   */
  circuit: [
    { x: -30, y: 14, hide: false, dwellMs: 700 },
    { x: -46, y: -8, hide: true, dwellMs: 950 },
    { x: 10, y: -16, hide: false, dwellMs: 800 },
    { x: 26, y: 12, hide: false, dwellMs: 750 },
  ],
  spring: { stiffness: 120, damping: 19 },
} as const;

/* ------------------------- editor-tunable timings -------------------------- */

/**
 * The flat bag of every timing the editor exposes as a slider, initialised
 * from the measured constants above. Animation states read from this (never
 * from the raw constants) so the sliders actually steer the motion.
 */
export interface MotionTunables {
  idleBreathScale: number;
  idleBreathPeriodMs: number;
  blinkMinDelayMs: number;
  blinkMaxDelayMs: number;

  shrinkMs: number;
  shrinkEyeExitAt: number;
  bouncePeriodMs: number;
  bounceApexRise: number;
  growStiffness: number;
  growDamping: number;
  growEyeEnterAt: number;

  shapeMorphMs: number;

  typingSplitMs: number;
  typingSpread: number;
  typingPulsePeriodMs: number;
  typingPulseStaggerMs: number;

  exclaimMorphMs: number;
  exclaimWobbleDeg: number;
  exclaimWobblePeriodMs: number;

  orbitRings: number;
  orbitPeriodMs: number;
  orbitTumblePeriodMs: number;

  entranceMs: number;
  dissolveScatterMs: number;
}

export const DEFAULT_TUNABLES: MotionTunables = {
  idleBreathScale: IDLE.breathScale,
  idleBreathPeriodMs: IDLE.breathPeriodMs,
  blinkMinDelayMs: IDLE.blinkMinDelayMs,
  blinkMaxDelayMs: IDLE.blinkMaxDelayMs,

  shrinkMs: SHRINK.durationMs,
  shrinkEyeExitAt: SHRINK.eyeExitAt,
  bouncePeriodMs: BOUNCE.periodMs,
  bounceApexRise: BOUNCE.apexRise,
  growStiffness: GROW_BACK.stiffness,
  growDamping: GROW_BACK.damping,
  growEyeEnterAt: GROW_BACK.eyeEnterAt,

  shapeMorphMs: SHAPE_MORPH.durationMs,

  typingSplitMs: TYPING.splitMs,
  typingSpread: TYPING.spread,
  typingPulsePeriodMs: TYPING.pulsePeriodMs,
  typingPulseStaggerMs: TYPING.pulseStaggerMs,

  exclaimMorphMs: EXCLAIM.morphMs,
  exclaimWobbleDeg: EXCLAIM.wobbleDeg,
  exclaimWobblePeriodMs: EXCLAIM.wobblePeriodMs,

  orbitRings: ORBIT.rings,
  orbitPeriodMs: ORBIT.periodMs,
  orbitTumblePeriodMs: ORBIT.tumblePeriodMs,

  entranceMs: ENTRANCE.totalMs,
  dissolveScatterMs: DISSOLVE.scatterMs,
};
