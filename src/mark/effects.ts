import { DISSOLVE, ENTRANCE } from "./motion-config";
import { RIBBON_COLORS } from "./palette";
import type { Point } from "./types";

/* ----------------------------------- orbit --------------------------------- */

export interface RingDef {
  radius: number;
  /** Tilt of the ring plane away from the screen plane, degrees. */
  tiltDeg: number;
  /** Rotation of the projected ellipse in the screen plane, degrees. */
  planeRotDeg: number;
  /** Arc sweep as a fraction of the full circle. */
  sweep: number;
  /** Revolutions per orbit period; negative counter-rotates. */
  speed: number;
  /** Phase offset, 0..1. */
  phase: number;
  colors: [string, string];
  width: number;
}

/** Comet-arc rings at varied inclinations, sampled from the reference. */
export const RING_DEFS: readonly RingDef[] = [
  { radius: 64, tiltDeg: 74, planeRotDeg: -24, sweep: 0.78, speed: 1, phase: 0.05, colors: ["#7541CC", "#BE2782"], width: 1 },
  { radius: 58, tiltDeg: 68, planeRotDeg: 36, sweep: 0.62, speed: -0.8, phase: 0.42, colors: ["#BD233D", "#D35F12"], width: 0.92 },
  { radius: 70, tiltDeg: 79, planeRotDeg: 8, sweep: 0.7, speed: 0.65, phase: 0.71, colors: ["#347CDA", "#31A78C"], width: 1.08 },
  { radius: 61, tiltDeg: 64, planeRotDeg: -52, sweep: 0.5, speed: -1.15, phase: 0.2, colors: ["#2EB25E", "#31A78C"], width: 0.85 },
  { radius: 67, tiltDeg: 71, planeRotDeg: 62, sweep: 0.66, speed: 0.9, phase: 0.58, colors: ["#D68D0A", "#D35F12"], width: 1 },
  { radius: 55, tiltDeg: 60, planeRotDeg: -8, sweep: 0.45, speed: 1.3, phase: 0.87, colors: ["#BE2782", "#7541CC"], width: 0.8 },
];

const rad = (deg: number) => (deg * Math.PI) / 180;
const TAU = Math.PI * 2;
const RING_SAMPLES = 56;

interface Point3 {
  x: number;
  y: number;
  z: number;
}

function ringPoint(def: RingDef, phi: number): Point3 {
  const x0 = def.radius * Math.cos(phi);
  const y0 = def.radius * Math.sin(phi);
  // Tilt the ring plane about the screen x-axis, then rotate in-plane.
  const tilt = rad(def.tiltDeg);
  const y1 = y0 * Math.cos(tilt);
  const z = y0 * Math.sin(tilt);
  const rot = rad(def.planeRotDeg);
  return {
    x: 50 + x0 * Math.cos(rot) - y1 * Math.sin(rot),
    y: 50 + x0 * Math.sin(rot) + y1 * Math.cos(rot),
    z,
  };
}

function runsToPath(runs: Point3[][]): string {
  let d = "";
  for (const run of runs) {
    if (run.length < 2) continue;
    d += `M ${run[0].x.toFixed(2)} ${run[0].y.toFixed(2)}`;
    for (let i = 1; i < run.length; i++) d += ` L ${run[i].x.toFixed(2)} ${run[i].y.toFixed(2)}`;
  }
  return d;
}

/**
 * The ring's visible arc at orbit phase t (0..1), projected orthographically
 * and split into the portion that passes in front of the head (z ≥ 0) and
 * the portion behind it. Real depth — no z-order hacks.
 */
export function ringPaths(def: RingDef, t: number): { front: string; back: string } {
  const start = (t * def.speed + def.phase) * TAU;
  const front: Point3[][] = [];
  const back: Point3[][] = [];
  let currentSide: "front" | "back" | null = null;
  let run: Point3[] = [];
  for (let i = 0; i <= RING_SAMPLES; i++) {
    const p = ringPoint(def, start + (i / RING_SAMPLES) * def.sweep * TAU);
    const side = p.z >= 0 ? "front" : "back";
    if (side !== currentSide) {
      if (run.length > 1) (currentSide === "front" ? front : back).push(run);
      // Repeat the crossing point so the two halves meet seamlessly.
      run = run.length > 0 ? [run[run.length - 1]] : [];
      currentSide = side;
    }
    run.push(p);
  }
  if (run.length > 1 && currentSide) (currentSide === "front" ? front : back).push(run);
  return { front: runsToPath(front), back: runsToPath(back) };
}

/** Endpoints for a ring's linear gradient, along its projected major axis. */
export function ringGradientLine(def: RingDef): { x1: number; y1: number; x2: number; y2: number } {
  const rot = rad(def.planeRotDeg);
  const dx = def.radius * Math.cos(rot);
  const dy = def.radius * Math.sin(rot);
  return { x1: 50 - dx, y1: 50 - dy, x2: 50 + dx, y2: 50 + dy };
}

/* --------------------------------- entrance -------------------------------- */

/** Rest position of the shrunken dot — where the entrance flight lands. */
export const ENTRANCE_REST: Point = { x: 50, y: 64.35 };
const P0: Point = { x: ENTRANCE_REST.x + ENTRANCE.from.x, y: ENTRANCE_REST.y + ENTRANCE.from.y };
const CTRL: Point = { x: 2, y: 30 };

/** Quadratic-bezier flight path, decelerating into the rest position. */
export function entrancePos(t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * P0.x + 2 * u * t * CTRL.x + t * t * ENTRANCE_REST.x,
    y: u * u * P0.y + 2 * u * t * CTRL.y + t * t * ENTRANCE_REST.y,
  };
}

const STRAND_SAMPLES = 18;

export const STRAND_COLORS: readonly string[] = RIBBON_COLORS.slice(0, ENTRANCE.ribbonStrands);

/**
 * One ribbon strand: a slice of recent flight history, offset perpendicular
 * to the path, widest mid-trail. The window collapses as the dot lands.
 */
export function strandPath(strandIndex: number, t: number): string {
  const window = 0.42 * (1 - 0.62 * t);
  const t0 = Math.max(0, t - window);
  if (t <= 0.005 || t0 >= t - 0.008) return "";
  const spread = (strandIndex - (ENTRANCE.ribbonStrands - 1) / 2) * 3.1;
  let d = "";
  for (let i = 0; i <= STRAND_SAMPLES; i++) {
    const f = i / STRAND_SAMPLES;
    const tt = t0 + (t - t0) * f;
    const p = entrancePos(tt);
    // Perpendicular offset from the local tangent, tapering at both ends.
    const ahead = entrancePos(Math.min(1, tt + 0.01));
    const dx = ahead.x - p.x;
    const dy = ahead.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const bulge = Math.sin(f * Math.PI) * spread;
    const x = p.x + (-dy / len) * bulge;
    const y = p.y + (dx / len) * bulge;
    d += i === 0 ? `M ${x.toFixed(2)} ${y.toFixed(2)}` : ` L ${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return d;
}

/* --------------------------------- dissolve -------------------------------- */

export interface FragmentPose {
  cx: number;
  cy: number;
  r: number;
  opacity: number;
}

/** Fragment poses at dissolve progress t (0..1): scatter, shrink, fade. */
export function fragmentPose(index: number, t: number): FragmentPose {
  const frag = DISSOLVE.fragments[index % DISSOLVE.fragments.length];
  const stagger = (index / DISSOLVE.fragments.length) * 0.18;
  const local = Math.min(1, Math.max(0, (t - stagger) / (1 - stagger)));
  const eased = 1 - Math.pow(1 - local, 2.2);
  return {
    cx: ENTRANCE_REST.x + frag.dx * eased,
    cy: ENTRANCE_REST.y + frag.dy * eased,
    r: Math.max(0.01, frag.r * (1 - Math.pow(local, 1.6))),
    opacity: local < 0.75 ? 1 : Math.max(0, 1 - (local - 0.75) / 0.25),
  };
}
