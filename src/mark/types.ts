export interface Point {
  x: number;
  y: number;
}

export type ShapeId =
  | "circle"
  | "egg"
  | "blob"
  | "square"
  | "capsule"
  | "triangle"
  | "hexagon"
  | "teardrop"
  | "cloud"
  | "exclaim";

export interface ShapeDef {
  id: ShapeId;
  label: string;
  /** Hidden from the shape picker (used only by animation states). */
  internal?: boolean;
  /** Eyes are never shown on this shape. */
  eyeless?: boolean;
  sample: () => Point[];
}

/** Per-eye deviation from the pair parameters (winks, asymmetric looks). */
export interface PerEye {
  widthScale?: number;
  heightScale?: number;
  dx?: number;
  dy?: number;
}

export interface EyesConfig {
  /** Pair offset from head centre, viewBox units. The pair moves as a unit. */
  gazeX: number;
  gazeY: number;
  /** Centre-to-centre distance between the two eyes. */
  gap: number;
  width: number;
  height: number;
  /** Shared tilt in degrees (positive = clockwise), each eye about its own centre. */
  tilt: number;
  /** 0..1 fraction of the max corner radius; 1 = full capsule. */
  corner: number;
  mode: "knockout" | "solid";
  solidColor: string;
  left?: PerEye;
  right?: PerEye;
}

export interface MarkConfig {
  shape: ShapeId;
  color: string;
  background: string;
  eyes: EyesConfig;
}

/** Animation modes the mark can be in. Shape morphs overlay any mode. */
export type MarkState =
  | "idle"
  | "toDot"
  | "typing"
  | "exclaim"
  | "orbit"
  | "entrance"
  | "dissolve";

/** One eye, fully resolved to viewBox geometry. */
export interface ResolvedEye {
  cx: number;
  cy: number;
  w: number;
  h: number;
  rx: number;
  tilt: number;
}
