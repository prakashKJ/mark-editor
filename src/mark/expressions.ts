import { EYES_NEUTRAL, EYE_CLOSED, EYE_HALF_LIDDED_HEIGHT, EYE_SQUINT, EYE_WIDE } from "./motion-config";
import type { EyesConfig } from "./types";

export interface ExpressionPreset {
  id: string;
  label: string;
  /** Presets are just named sets of eye parameters applied over the current config. */
  apply: (base: EyesConfig) => EyesConfig;
  /** Look-around runs a gaze loop instead of setting a static pose. */
  animated?: boolean;
}

const clearOverrides = { left: undefined, right: undefined };

export const EXPRESSIONS: readonly ExpressionPreset[] = [
  {
    id: "neutral",
    label: "Neutral",
    apply: (b) => ({ ...EYES_NEUTRAL, mode: b.mode, solidColor: b.solidColor }),
  },
  {
    id: "wide",
    label: "Wide",
    apply: (b) => ({ ...b, ...EYE_WIDE, ...clearOverrides }),
  },
  {
    id: "blink",
    label: "Blink",
    apply: (b) => ({ ...b, width: EYE_CLOSED.width, height: EYE_CLOSED.height, ...clearOverrides }),
  },
  {
    id: "wink",
    label: "Wink",
    apply: (b) => ({
      ...b,
      left: undefined,
      right: {
        heightScale: EYE_CLOSED.height / b.height,
        widthScale: EYE_CLOSED.width / b.width,
      },
    }),
  },
  {
    id: "halfLidded",
    label: "Half-lidded",
    apply: (b) => ({ ...b, height: EYE_HALF_LIDDED_HEIGHT, ...clearOverrides }),
  },
  {
    id: "squint",
    label: "Squint",
    apply: (b) => ({
      ...b,
      height: EYE_SQUINT.height,
      // "Tilt increased" means steeper, not more positive — neutral may lean
      // either way. Anchored to neutral so re-clicking stays idempotent.
      tilt: EYES_NEUTRAL.tilt + Math.sign(EYES_NEUTRAL.tilt || 1) * EYE_SQUINT.tiltDelta,
      ...clearOverrides,
    }),
  },
  {
    id: "lookAround",
    label: "Look around",
    animated: true,
    apply: (b) => b,
  },
];
