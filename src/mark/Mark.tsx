import { motion, useSpring, useTransform, type MotionValue } from "motion/react";
import { useEffect, useId, useMemo } from "react";
import {
  fragmentPose,
  ringGradientLine,
  ringPaths,
  strandPath,
  RING_DEFS,
  STRAND_COLORS,
} from "./effects";
import { resolveEyes } from "./eyes";
import { pointsToPath, transformPoints } from "./geometry";
import {
  DEFAULT_TUNABLES,
  DISSOLVE,
  DOT_SCALE,
  ENTRANCE,
  EXCLAIM,
  EYE_CLOSED,
  EYE_SPRING,
  ORBIT,
  SHRINK_ORIGIN,
  TYPING,
  type MotionTunables,
} from "./motion-config";
import { SHAPES, shapeToPath, shapeToPoints } from "./shapes";
import type { MarkConfig, MarkState, ResolvedEye } from "./types";
import { useMarkAnimator, type MarkAnimator } from "./useMarkAnimator";

export interface MarkProps {
  config: MarkConfig;
  /** Animation state; defaults to idle (breathing + blinks). */
  state?: MarkState;
  /** Overrides for the measured timing defaults. */
  tunables?: Partial<MotionTunables>;
  /** Run the look-around gaze loop (an animated expression, not a state). */
  gazeLoop?: boolean;
  /** false renders a cheap static pose — thumbnails, exports. */
  animated?: boolean;
  /** Called when a one-shot state (entrance) finishes. */
  onSettle?: (state: MarkState) => void;
  /** Receives the live animator (used by the WebM recorder); null on unmount. */
  animatorRef?: (a: MarkAnimator | null) => void;
  className?: string;
}

/** Where the shrunken dot's centre lands (scaling about the shrink origin). */
export const DOT_CENTER = {
  x: SHRINK_ORIGIN.x,
  y: SHRINK_ORIGIN.y + (50 - SHRINK_ORIGIN.y) * DOT_SCALE,
} as const;

export const DOT_RADIUS = 50 * DOT_SCALE;

/** The exclamation point's lower dot — a tiny teardrop, per the reference. */
export const EXCLAIM_DOT_PATH = pointsToPath(
  transformPoints(shapeToPoints("teardrop"), {
    scale: (EXCLAIM.dot.r * 2) / 90,
    rotateDeg: 205,
    tx: EXCLAIM.dot.cx - 50,
    ty: EXCLAIM.dot.cy - 50,
  }),
);

/* ------------------------------ static branch ------------------------------ */

function StaticEye({ e, fill }: { e: ResolvedEye; fill: string }) {
  return (
    <rect
      x={e.cx - e.w / 2}
      y={e.cy - e.h / 2}
      width={e.w}
      height={e.h}
      rx={e.rx}
      ry={e.rx}
      fill={fill}
      transform={`rotate(${e.tilt} ${e.cx} ${e.cy})`}
    />
  );
}

function StaticMark({ config, className }: { config: MarkConfig; className?: string }) {
  const maskId = `mark-mask-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const headPath = shapeToPath(config.shape);
  const showEyes = SHAPES[config.shape].eyeless !== true;
  const eyes = resolveEyes(config.eyes);
  const gaze = `translate(${config.eyes.gazeX} ${config.eyes.gazeY})`;

  return (
    <svg viewBox="0 0 100 100" className={className} style={{ overflow: "visible" }}>
      {config.eyes.mode === "knockout" ? (
        <>
          <defs>
            <mask id={maskId} maskUnits="userSpaceOnUse" x="-25" y="-25" width="150" height="150">
              <path d={headPath} fill="#fff" />
              {showEyes && (
                <g transform={gaze}>
                  <StaticEye e={eyes.left} fill="#000" />
                  <StaticEye e={eyes.right} fill="#000" />
                </g>
              )}
            </mask>
          </defs>
          <rect x="-25" y="-25" width="150" height="150" fill={config.color} mask={`url(#${maskId})`} />
        </>
      ) : (
        <>
          <path d={headPath} fill={config.color} />
          {showEyes && (
            <g transform={gaze}>
              <StaticEye e={eyes.left} fill={config.eyes.solidColor} />
              <StaticEye e={eyes.right} fill={config.eyes.solidColor} />
            </g>
          )}
        </>
      )}
    </svg>
  );
}

/* ----------------------------- animated branch ----------------------------- */

/** Spring that re-targets whenever the discrete config value changes. */
function useSpringTo(v: number): MotionValue<number> {
  const mv = useSpring(v, EYE_SPRING);
  useEffect(() => {
    mv.set(v);
  }, [mv, v]);
  return mv;
}

function AnimatedEye({
  e,
  fill,
  blink,
}: {
  e: ResolvedEye;
  fill: string;
  blink: MotionValue<number>;
}) {
  const w = useSpringTo(e.w);
  const hTarget = useSpringTo(e.h);
  const cx = useSpringTo(e.cx);
  const cy = useSpringTo(e.cy);
  const rxTarget = useSpringTo(e.rx);
  const tilt = useSpringTo(e.tilt);

  const h = useTransform([hTarget, blink], ([hv, b]: number[]) => {
    const closed = Math.min(hv, EYE_CLOSED.height);
    return hv + (closed - hv) * b;
  });
  const x = useTransform([cx, w], ([c, wv]: number[]) => c - wv / 2);
  const y = useTransform([cy, h], ([c, hv]: number[]) => c - hv / 2);
  const rx = useTransform([rxTarget, h], ([r, hv]: number[]) => Math.min(r, hv / 2));

  return (
    <motion.g style={{ rotate: tilt, transformBox: "fill-box", originX: 0.5, originY: 0.5 }}>
      <motion.rect x={x} y={y} width={w} height={h} rx={rx} ry={rx} fill={fill} />
    </motion.g>
  );
}

function EyePair({
  config,
  fill,
  anim,
}: {
  config: MarkConfig;
  fill: string;
  anim: MarkAnimator;
}) {
  const eyes = resolveEyes(config.eyes);
  const gx = useSpringTo(config.eyes.gazeX);
  const gy = useSpringTo(config.eyes.gazeY);
  const x = useTransform([gx, anim.gazeAnimX], ([a, b]: number[]) => a + b);
  const y = useTransform([gy, anim.gazeAnimY], ([a, b]: number[]) => a + b);

  return (
    <motion.g style={{ x, y }}>
      <motion.g
        style={{ scale: anim.eyePop, transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
      >
        <AnimatedEye e={eyes.left} fill={fill} blink={anim.blink} />
        <AnimatedEye e={eyes.right} fill={fill} blink={anim.blink} />
      </motion.g>
    </motion.g>
  );
}

/** One orbit ring: front and back arc halves, gradient stroke, round caps. */
function OrbitRing({
  index,
  anim,
  side,
  gradientId,
}: {
  index: number;
  anim: MarkAnimator;
  side: "front" | "back";
  gradientId: string;
}) {
  const def = RING_DEFS[index];
  const d = useTransform(anim.orbitPhase, (t) => ringPaths(def, t)[side]);
  return (
    <motion.path
      d={d}
      fill="none"
      stroke={`url(#${gradientId})`}
      strokeWidth={ORBIT.strokeWidth * def.width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** The multicolour ribbon bundle trailing the entrance dot. */
function EntranceRibbon({ anim }: { anim: MarkAnimator }) {
  return (
    <>
      {STRAND_COLORS.map((color, i) => {
        return <RibbonStrand key={i} index={i} color={color} anim={anim} />;
      })}
    </>
  );
}

function RibbonStrand({
  index,
  color,
  anim,
}: {
  index: number;
  color: string;
  anim: MarkAnimator;
}) {
  const d = useTransform(anim.entranceT, (t) => strandPath(index, t));
  return (
    <motion.path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={ENTRANCE.ribbonWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** Dissolve fragments: dots that scatter, shrink and fade. */
function DissolveFragments({ anim, color }: { anim: MarkAnimator; color: string }) {
  return (
    <>
      {DISSOLVE.fragments.map((_, i) => (
        <Fragment key={i} index={i} anim={anim} color={color} />
      ))}
    </>
  );
}

function Fragment({ index, anim, color }: { index: number; anim: MarkAnimator; color: string }) {
  const cx = useTransform(anim.dissolveT, (t) => fragmentPose(index, t).cx);
  const cy = useTransform(anim.dissolveT, (t) => fragmentPose(index, t).cy);
  const r = useTransform(anim.dissolveT, (t) => (t <= 0.001 ? 0 : fragmentPose(index, t).r));
  const opacity = useTransform(anim.dissolveT, (t) => fragmentPose(index, t).opacity);
  return <motion.circle cx={cx} cy={cy} r={r} fill={color} style={{ opacity }} />;
}

/** The two grey satellites of the typing indicator, under the head layer. */
function TypingSatellites({ anim, spread }: { anim: MarkAnimator; spread: number }) {
  const lx = useTransform(anim.typingSplit, (s) => DOT_CENTER.x - s * spread);
  const rx = useTransform(anim.typingSplit, (s) => DOT_CENTER.x + s * spread);
  const r = DOT_RADIUS * TYPING.satelliteScale;
  return (
    <>
      <motion.circle
        cx={lx}
        cy={DOT_CENTER.y}
        r={r}
        fill={TYPING.satelliteColor}
        style={{ opacity: anim.typingOpacityL }}
      />
      <motion.circle
        cx={rx}
        cy={DOT_CENTER.y}
        r={r}
        fill={TYPING.satelliteColor}
        style={{ opacity: anim.typingOpacityR }}
      />
    </>
  );
}

function AnimatedMark({
  config,
  state,
  tunables,
  gazeLoop,
  onSettle,
  animatorRef,
  className,
}: {
  config: MarkConfig;
  state: MarkState;
  tunables: MotionTunables;
  gazeLoop: boolean;
  onSettle?: (state: MarkState) => void;
  animatorRef?: (a: MarkAnimator | null) => void;
  className?: string;
}) {
  const anim = useMarkAnimator(config, state, tunables, gazeLoop, onSettle);
  useEffect(() => {
    animatorRef?.(anim);
    return () => animatorRef?.(null);
  }, [anim, animatorRef]);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const maskId = `mark-mask-${uid}`;
  const knockout = config.eyes.mode === "knockout";
  const ringCount = Math.min(RING_DEFS.length, Math.max(0, Math.round(tunables.orbitRings)));
  // Eyes stay mounted in every state — eyeless poses hide them via eyePop,
  // which is what lets the pop-out/pop-in choreography play.

  // transformBox must be view-box: motion defaults SVG transforms to
  // fill-box, which would measure the 50px/67px shrink origin from the
  // masked rect's corner instead of the viewBox origin.
  const headGroupStyle = {
    scale: anim.headScale,
    x: anim.headX,
    y: anim.headY,
    rotate: anim.headRotate,
    opacity: anim.headOpacity,
    transformBox: "view-box",
    originX: "50px",
    originY: "67px",
  } as const;

  const exclaimDotEl = (
    <motion.path
      d={EXCLAIM_DOT_PATH}
      fill={config.color}
      style={{
        scale: anim.exclaimDot,
        transformBox: "fill-box",
        originX: 0.5,
        originY: 0.5,
      }}
    />
  );

  const headEl = knockout ? (
    <>
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="-25" y="-25" width="150" height="150">
          <motion.path d={anim.headD} fill="#fff" />
          <EyePair config={config} fill="#000" anim={anim} />
        </mask>
      </defs>
      <motion.g style={headGroupStyle}>
        <rect
          x="-25"
          y="-25"
          width="150"
          height="150"
          fill={config.color}
          mask={`url(#${maskId})`}
        />
        {exclaimDotEl}
      </motion.g>
    </>
  ) : (
    <motion.g style={headGroupStyle}>
      <motion.path d={anim.headD} fill={config.color} />
      <EyePair config={config} fill={config.eyes.solidColor} anim={anim} />
      {exclaimDotEl}
    </motion.g>
  );

  return (
    <svg viewBox="0 0 100 100" className={className} style={{ overflow: "visible" }}>
      <defs>
        {RING_DEFS.slice(0, ringCount).map((def, i) => {
          const line = ringGradientLine(def);
          return (
            <linearGradient
              key={i}
              id={`ring-${uid}-${i}`}
              gradientUnits="userSpaceOnUse"
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
            >
              <stop offset="0" stopColor={def.colors[0]} />
              <stop offset="1" stopColor={def.colors[1]} />
            </linearGradient>
          );
        })}
      </defs>
      <motion.g style={{ opacity: anim.orbitOpacity }}>
        {Array.from({ length: ringCount }, (_, i) => (
          <OrbitRing key={i} index={i} anim={anim} side="back" gradientId={`ring-${uid}-${i}`} />
        ))}
      </motion.g>
      <TypingSatellites anim={anim} spread={tunables.typingSpread} />
      <EntranceRibbon anim={anim} />
      {headEl}
      <DissolveFragments anim={anim} color={config.color} />
      <motion.g style={{ opacity: anim.orbitOpacity }}>
        {Array.from({ length: ringCount }, (_, i) => (
          <OrbitRing key={i} index={i} anim={anim} side="front" gradientId={`ring-${uid}-${i}`} />
        ))}
      </motion.g>
    </svg>
  );
}

/* --------------------------------- public ---------------------------------- */

/**
 * The mark. In knockout mode the eyes are genuine holes — a luminance mask
 * (white head, black eyes) applied to a colour-filled rect — so whatever
 * sits behind the SVG shows through and the export works on any background.
 */
export function Mark({
  config,
  state = "idle",
  tunables,
  gazeLoop = false,
  animated = true,
  onSettle,
  animatorRef,
  className,
}: MarkProps) {
  const merged = useMemo<MotionTunables>(
    () => ({ ...DEFAULT_TUNABLES, ...tunables }),
    [tunables],
  );
  if (!animated) return <StaticMark config={config} className={className} />;
  return (
    <AnimatedMark
      config={config}
      state={state}
      tunables={merged}
      gazeLoop={gazeLoop}
      onSettle={onSettle}
      animatorRef={animatorRef}
      className={className}
    />
  );
}
