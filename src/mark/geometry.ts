import type { Point } from "./types";

/** Number of samples for every shape outline. All morphs rely on this. */
export const SAMPLES = 64;
/** ViewBox is 0 0 100 100; head diameter D = 100 centred at (50, 50). */
export const VIEW = 100;
export const CX = 50;
export const CY = 50;

export function devAssert(cond: boolean, msg: string): void {
  if (import.meta.env.DEV && !cond) throw new Error(`[mark geometry] ${msg}`);
}

export function lerpPoints(a: readonly Point[], b: readonly Point[], t: number): Point[] {
  devAssert(a.length === b.length, "lerpPoints: arrays must have equal length");
  const out: Point[] = new Array<Point>(a.length);
  for (let i = 0; i < a.length; i++) {
    out[i] = {
      x: a[i].x + (b[i].x - a[i].x) * t,
      y: a[i].y + (b[i].y - a[i].y) * t,
    };
  }
  return out;
}

const f = (n: number): string => {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? "0" : String(r);
};

/**
 * Closed smooth path through the points: Catmull-Rom converted to cubic
 * beziers. Emits a fixed structure — `M` + one `C` per point + `Z` — so every
 * shape's path string is segment-compatible with every other's.
 */
export function pointsToPath(pts: readonly Point[]): string {
  const n = pts.length;
  devAssert(n >= 3, "pointsToPath: need at least 3 points");
  let d = `M ${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${f(c1x)} ${f(c1y)}, ${f(c2x)} ${f(c2y)}, ${f(p2.x)} ${f(p2.y)}`;
  }
  return `${d} Z`;
}

/* ------------------------------------------------------------------ */
/* Sampling helpers. Shapes are defined in local coordinates around    */
/* (0, 0) and sampled at SAMPLES uniform angles starting at 0 (right), */
/* clockwise in screen space (y down). Every shape shares this order,  */
/* which is what makes morphing element-wise lerp work.                */
/* ------------------------------------------------------------------ */

export function sampleRadial(radius: (theta: number) => number): Point[] {
  const pts: Point[] = new Array<Point>(SAMPLES);
  for (let i = 0; i < SAMPLES; i++) {
    const th = (i / SAMPLES) * Math.PI * 2;
    const r = radius(th);
    pts[i] = { x: CX + r * Math.cos(th), y: CY + r * Math.sin(th) };
  }
  return pts;
}

export function sampleParametric(point: (theta: number) => Point): Point[] {
  const pts: Point[] = new Array<Point>(SAMPLES);
  for (let i = 0; i < SAMPLES; i++) {
    const th = (i / SAMPLES) * Math.PI * 2;
    const p = point(th);
    pts[i] = { x: CX + p.x, y: CY + p.y };
  }
  return pts;
}

/** Scale about (CX, CY), rotate, then translate a sampled outline. */
export function transformPoints(
  pts: readonly Point[],
  opts: { scale?: number; rotateDeg?: number; tx?: number; ty?: number },
): Point[] {
  const s = opts.scale ?? 1;
  const rad = ((opts.rotateDeg ?? 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const tx = opts.tx ?? 0;
  const ty = opts.ty ?? 0;
  return pts.map((p) => {
    const x = (p.x - CX) * s;
    const y = (p.y - CY) * s;
    return { x: CX + tx + x * cos - y * sin, y: CY + ty + x * sin + y * cos };
  });
}

/* ------------------------------------------------------------------ */
/* Convex hull of disks: the analytic workhorse. A rounded polygon is  */
/* the hull of N equal disks at its inner vertices; a capsule is two   */
/* equal disks; a teardrop is a small disk over a large one; a circle  */
/* is a single disk. The outline radius at angle θ is found by         */
/* ray-casting from the centre against the disks and the external      */
/* tangent segments between each disk pair.                            */
/* ------------------------------------------------------------------ */

export interface Disk {
  x: number;
  y: number;
  r: number;
}

type Segment = readonly [Point, Point];

/** Farthest intersection of the ray t·u (t > 0) from the origin with a circle. */
function rayDisk(ux: number, uy: number, d: Disk): number {
  const b = ux * d.x + uy * d.y;
  const c = d.x * d.x + d.y * d.y - d.r * d.r;
  const disc = b * b - c;
  if (disc < 0) return 0;
  const t = b + Math.sqrt(disc);
  return t > 0 ? t : 0;
}

function raySegment(ux: number, uy: number, seg: Segment): number {
  const [p, q] = seg;
  const ex = q.x - p.x;
  const ey = q.y - p.y;
  const det = ex * uy - ux * ey;
  if (Math.abs(det) < 1e-9) return 0;
  const t = (ex * p.y - ey * p.x) / det;
  const s = (ux * p.y - uy * p.x) / det;
  if (s < -1e-6 || s > 1 + 1e-6 || t <= 0) return 0;
  return t;
}

/** Both external tangent segments between two disks (none if one contains the other). */
function externalTangents(a: Disk, b: Disk): Segment[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-9 || dist <= Math.abs(a.r - b.r)) return [];
  const base = Math.atan2(dy, dx);
  const beta = Math.acos((a.r - b.r) / dist);
  const segs: Segment[] = [];
  for (const sign of [1, -1]) {
    const nx = Math.cos(base + sign * beta);
    const ny = Math.sin(base + sign * beta);
    segs.push([
      { x: a.x + a.r * nx, y: a.y + a.r * ny },
      { x: b.x + b.r * nx, y: b.y + b.r * ny },
    ]);
  }
  return segs;
}

/** Sample the outline of the convex hull of the given disks. */
export function sampleDiskHull(disks: readonly Disk[]): Point[] {
  const segs: Segment[] = [];
  for (let i = 0; i < disks.length; i++) {
    for (let j = i + 1; j < disks.length; j++) {
      segs.push(...externalTangents(disks[i], disks[j]));
    }
  }
  return sampleRadial((th) => {
    const ux = Math.cos(th);
    const uy = Math.sin(th);
    let best = 0;
    for (const d of disks) best = Math.max(best, rayDisk(ux, uy, d));
    for (const s of segs) best = Math.max(best, raySegment(ux, uy, s));
    devAssert(best > 0, "sampleDiskHull: centre must lie inside the hull");
    return best;
  });
}

/**
 * Sample the outline of the union of overlapping disks (star-shaped from the
 * centre). Unlike the hull, creases between disks are kept — Catmull-Rom
 * smoothing then softens them into cloud-like puff seams.
 */
export function sampleDiskUnion(disks: readonly Disk[]): Point[] {
  return sampleRadial((th) => {
    const ux = Math.cos(th);
    const uy = Math.sin(th);
    let best = 0;
    for (const d of disks) best = Math.max(best, rayDisk(ux, uy, d));
    devAssert(best > 0, "sampleDiskUnion: centre must lie inside the union");
    return best;
  });
}

/** Disks describing a regular polygon with heavily rounded corners. */
export function roundedPolygonDisks(
  sides: number,
  innerCircumradius: number,
  cornerRadius: number,
  rotation: number,
): Disk[] {
  const disks: Disk[] = [];
  for (let k = 0; k < sides; k++) {
    const a = rotation + (k / sides) * Math.PI * 2;
    disks.push({
      x: innerCircumradius * Math.cos(a),
      y: innerCircumradius * Math.sin(a),
      r: cornerRadius,
    });
  }
  return disks;
}
