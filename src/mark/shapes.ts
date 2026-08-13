import {
  SAMPLES,
  devAssert,
  pointsToPath,
  roundedPolygonDisks,
  sampleDiskHull,
  sampleDiskUnion,
  sampleParametric,
} from "./geometry";
import type { Point, ShapeDef, ShapeId } from "./types";

const TAU = Math.PI * 2;

/**
 * All shapes are normalised against head diameter D = 100 in a 100×100
 * viewBox, centred at (50, 50). Every `sample()` returns exactly SAMPLES
 * points in the same angular order (start right, clockwise), so any shape
 * lerps into any other element-wise.
 *
 * Blob and cloud use fixed harmonic coefficients — deliberately no
 * randomness, so thumbnails, morphs and exports are reproducible.
 */
const DEFS: readonly ShapeDef[] = [
  {
    id: "circle",
    label: "Circle",
    sample: () => sampleDiskHull([{ x: 0, y: 0, r: 50 }]),
  },
  {
    id: "egg",
    label: "Egg",
    // Ovoid: narrower toward the top, plump at the bottom.
    sample: () =>
      sampleParametric((th) => {
        const s = Math.sin(th);
        return { x: (37 + 8 * s) * Math.cos(th) * 1.08, y: 48 * s + 1 };
      }),
  },
  {
    id: "blob",
    label: "Blob",
    // Slightly wider than tall, with gentle fixed-harmonic undulation.
    sample: () =>
      sampleParametric((th) => {
        const r = 46.5 * (1 + 0.045 * Math.sin(2 * th + 0.9) + 0.032 * Math.sin(3 * th + 2.1));
        return { x: r * Math.cos(th) * 1.05, y: r * Math.sin(th) * 0.96 };
      }),
  },
  {
    id: "square",
    label: "Rounded square",
    sample: () => sampleDiskHull(roundedPolygonDisks(4, 36.8, 20, Math.PI / 4)),
  },
  {
    id: "capsule",
    label: "Capsule",
    sample: () =>
      sampleDiskHull([
        { x: -19, y: 0, r: 31 },
        { x: 19, y: 0, r: 31 },
      ]),
  },
  {
    id: "triangle",
    label: "Triangle",
    // Apex up: vertices at -90°, 30°, 150°.
    sample: () => sampleDiskHull(roundedPolygonDisks(3, 38.5, 14, -Math.PI / 2)),
  },
  {
    id: "hexagon",
    label: "Hexagon",
    // Vertex at -90° → pointy top, flat left/right sides (as in the reference).
    sample: () => sampleDiskHull(roundedPolygonDisks(6, 36, 13, -Math.PI / 2)),
  },
  {
    id: "teardrop",
    label: "Teardrop",
    sample: () =>
      sampleDiskHull([
        { x: 0, y: -28, r: 13 },
        { x: 0, y: 12, r: 37 },
      ]),
  },
  {
    id: "cloud",
    label: "Cloud",
    // Union of puffs, cartoon-cloud style; creases kept, softened by sampling.
    sample: () =>
      sampleDiskUnion([
        { x: -27, y: 6, r: 23 },
        { x: -6, y: -15, r: 22 },
        { x: 17, y: -11, r: 23 },
        { x: 29, y: 8, r: 21 },
        { x: 0, y: 13, r: 27 },
      ]),
  },
  {
    id: "exclaim",
    label: "Exclamation bar",
    internal: true,
    eyeless: true,
    // Tapered vertical bar (the dot below is a satellite drawn by the
    // exclaim animation state, since a single closed loop cannot hold two
    // disconnected contours).
    sample: () =>
      sampleDiskHull([
        { x: 0, y: -33, r: 15 },
        { x: 0, y: 17, r: 10 },
      ]),
  },
];

export const SHAPES: Readonly<Record<ShapeId, ShapeDef>> = Object.fromEntries(
  DEFS.map((d) => [d.id, d]),
) as Record<ShapeId, ShapeDef>;

/** Shapes offered in the editor's picker, in display order. */
export const PICKER_SHAPES: readonly ShapeId[] = DEFS.filter((d) => !d.internal).map((d) => d.id);

const pointCache = new Map<ShapeId, readonly Point[]>();

export function shapeToPoints(id: ShapeId): readonly Point[] {
  let pts = pointCache.get(id);
  if (!pts) {
    pts = SHAPES[id].sample();
    devAssert(pts.length === SAMPLES, `shape "${id}" must sample ${SAMPLES} points`);
    pointCache.set(id, pts);
  }
  return pts;
}

export function shapeToPath(id: ShapeId): string {
  return pointsToPath(shapeToPoints(id));
}

if (import.meta.env.DEV) {
  for (const def of DEFS) {
    const path = shapeToPath(def.id);
    const segments = path.split(" C ").length - 1;
    devAssert(
      path.startsWith("M ") && path.endsWith(" Z") && segments === SAMPLES,
      `shape "${def.id}" emitted a malformed path (${segments} segments)`,
    );
    const pts = shapeToPoints(def.id);
    // Angular ordering sanity: consecutive points may not jump more than a
    // quarter turn as seen from the centre; guards against self-crossing.
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const angA = Math.atan2(a.y - 50, a.x - 50);
      const angB = Math.atan2(b.y - 50, b.x - 50);
      let delta = angB - angA;
      while (delta < -Math.PI) delta += TAU;
      while (delta > Math.PI) delta -= TAU;
      devAssert(Math.abs(delta) < Math.PI / 2, `shape "${def.id}" points out of angular order at ${i}`);
    }
  }
}
