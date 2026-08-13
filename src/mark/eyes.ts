import { CX, CY } from "./geometry";
import type { EyesConfig, PerEye, ResolvedEye } from "./types";

/**
 * Resolve the pair-level eye parameters (plus optional per-eye overrides)
 * into concrete viewBox geometry for each eye, centred around the head
 * centre. The gaze offset is deliberately NOT applied here — the renderer
 * translates the whole pair as a single unit (a parent <g>), which is what
 * lets gaze animate without touching per-eye geometry.
 */
export function resolveEyes(eyes: EyesConfig): { left: ResolvedEye; right: ResolvedEye } {
  const one = (side: -1 | 1, per: PerEye | undefined): ResolvedEye => {
    const w = Math.max(0.5, eyes.width * (per?.widthScale ?? 1));
    const h = Math.max(0.5, eyes.height * (per?.heightScale ?? 1));
    return {
      cx: CX + (side * eyes.gap) / 2 + (per?.dx ?? 0),
      cy: CY + (per?.dy ?? 0),
      w,
      h,
      rx: (Math.min(w, h) / 2) * clamp01(eyes.corner),
      tilt: eyes.tilt,
    };
  };

  return { left: one(-1, eyes.left), right: one(1, eyes.right) };
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}
