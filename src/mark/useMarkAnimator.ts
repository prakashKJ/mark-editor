import {
  animate,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useEffect, useMemo, useRef } from "react";
import { entrancePos, ENTRANCE_REST } from "./effects";
import { lerpPoints, pointsToPath } from "./geometry";
import {
  DOT_SCALE,
  IDLE,
  LOOK_AROUND,
  ORBIT,
  SHAPE_MORPH,
  SHRINK,
  type MotionTunables,
} from "./motion-config";
import { SHAPES, shapeToPoints } from "./shapes";
import type { MarkConfig, MarkState, Point, ShapeId } from "./types";

export interface MarkAnimator {
  /** Live head outline path — every shape change tweens through this. */
  headD: MotionValue<string>;
  /** Uniform scale of the whole head group (breathing, shrink). */
  headScale: MotionValue<number>;
  /** Offsets of the head group (bounce, entrance flight). */
  headX: MotionValue<number>;
  headY: MotionValue<number>;
  /** Rotation of the head group in degrees (wobble, tumble). */
  headRotate: MotionValue<number>;
  /** Opacity of the head group (typing pulse, dissolve). */
  headOpacity: MotionValue<number>;
  /** 0..1 — eye pair scale, for the pop out/in during shrink & morphs. */
  eyePop: MotionValue<number>;
  /** 0 open .. 1 closed. */
  blink: MotionValue<number>;
  /** Animated gaze offsets added on top of the configured gaze. */
  gazeAnimX: MotionValue<number>;
  gazeAnimY: MotionValue<number>;
  /** Typing satellites: 0..1 split-out, plus per-dot opacities. */
  typingSplit: MotionValue<number>;
  typingOpacityL: MotionValue<number>;
  typingOpacityR: MotionValue<number>;
  /** 0..1 scale of the exclamation point's lower dot. */
  exclaimDot: MotionValue<number>;
  /** Orbit rings: revolution phase (unbounded, 1 = one revolution) + fade. */
  orbitPhase: MotionValue<number>;
  orbitOpacity: MotionValue<number>;
  /** Entrance flight progress 0..1. */
  entranceT: MotionValue<number>;
  /** Dissolve scatter progress 0..1. */
  dissolveT: MotionValue<number>;
  reduced: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Owns every continuously-animated value of the mark and runs the state
 * machine. A single effect drives the head values so phases can never
 * fight over a motion value; interrupting a state stops its loops and the
 * next state recovers from wherever the values currently are.
 */
export function useMarkAnimator(
  config: MarkConfig,
  state: MarkState,
  tunables: MotionTunables,
  gazeLoop: boolean,
  onSettle?: (s: MarkState) => void,
): MarkAnimator {
  const reduced = useReducedMotion() === true;

  const headScale = useMotionValue(1);
  const headX = useMotionValue(0);
  const headY = useMotionValue(0);
  const headRotate = useMotionValue(0);
  const headOpacity = useMotionValue(1);
  const eyePop = useMotionValue(1);
  const blink = useMotionValue(0);
  const gazeAnimX = useMotionValue(0);
  const gazeAnimY = useMotionValue(0);
  const typingSplit = useMotionValue(0);
  const typingOpacityL = useMotionValue(0);
  const typingOpacityR = useMotionValue(0);
  const exclaimDot = useMotionValue(0);
  const orbitPhase = useMotionValue(0);
  const orbitOpacity = useMotionValue(0);
  const entranceT = useMotionValue(0);
  const dissolveT = useMotionValue(0);

  const stateRef = useRef(state);
  stateRef.current = state;
  const settleRef = useRef(onSettle);
  settleRef.current = onSettle;

  /* ------------------------------- shape morph ------------------------------- */
  // The state machine picks what the head *displays*; exclaim overrides the
  // configured shape. Everything is the same 64-point lerp.
  const displayShape: ShapeId = state === "exclaim" ? "exclaim" : config.shape;

  const morph = useMotionValue(1);
  const fromRef = useRef<readonly Point[]>(shapeToPoints(displayShape));
  const toRef = useRef<readonly Point[]>(fromRef.current);
  const displayedRef = useRef<ShapeId>(displayShape);
  const morphFlightRef = useRef(false);

  const headD = useTransform(morph, (p) =>
    pointsToPath(p >= 1 ? toRef.current : lerpPoints(fromRef.current, toRef.current, clamp01(p))),
  );

  const morphMs = tunables.shapeMorphMs;
  const exclaimMorphMs = tunables.exclaimMorphMs;
  useEffect(() => {
    if (displayShape === displayedRef.current) return;
    const target = shapeToPoints(displayShape);
    const wasEyeless = SHAPES[displayedRef.current].eyeless === true;
    const targetEyeless = SHAPES[displayShape].eyeless === true;
    displayedRef.current = displayShape;

    if (reduced) {
      fromRef.current = target;
      toRef.current = target;
      morph.jump(1);
      eyePop.jump(targetEyeless ? 0 : 1);
      return;
    }

    // Capture wherever the outline currently is, then head for the target.
    fromRef.current =
      morph.get() >= 1
        ? toRef.current
        : lerpPoints(fromRef.current, toRef.current, clamp01(morph.get()));
    toRef.current = target;
    morph.jump(0);
    morphFlightRef.current = true;

    const duration = (displayShape === "exclaim" || wasEyeless ? exclaimMorphMs : morphMs) / 1000;
    animate(eyePop, 0, { duration: SHAPE_MORPH.eyeOutMs / 1000, ease: "easeIn" });
    void animate(morph, 1, { duration, ease: "easeInOut" }).then(() => {
      morphFlightRef.current = false;
      // Eyes reappear on arrival — unless the pose or state keeps them hidden.
      const s = stateRef.current;
      if (!targetEyeless && (s === "idle" || s === "orbit")) {
        animate(eyePop, 1, { duration: SHAPE_MORPH.eyeInMs / 1000, ease: "easeOut" });
      }
    });
  }, [displayShape, reduced, morphMs, exclaimMorphMs, morph, eyePop]);

  /* --------------------------- master state machine -------------------------- */
  useEffect(() => {
    const t = tunables;

    if (reduced) {
      // Hold static poses, skip every loop.
      headX.set(0);
      headY.set(0);
      headRotate.set(0);
      blink.set(0);
      typingSplit.set(state === "typing" ? 1 : 0);
      typingOpacityL.set(state === "typing" ? 1 : 0);
      typingOpacityR.set(state === "typing" ? 1 : 0);
      exclaimDot.set(state === "exclaim" ? 1 : 0);
      orbitOpacity.set(state === "orbit" ? 1 : 0);
      entranceT.set(state === "entrance" ? 1 : 0);
      dissolveT.set(state === "dissolve" ? 1 : 0);
      headOpacity.set(state === "dissolve" ? 0 : 1);
      if (state === "toDot" || state === "typing") {
        headScale.set(DOT_SCALE);
        eyePop.set(0);
      } else {
        headScale.set(1);
        eyePop.set(state === "exclaim" ? 0 : 1);
      }
      return;
    }

    let alive = true;
    const cleanups: (() => void)[] = [];

    const shrinkToDot = async () => {
      const eyeTimer = window.setTimeout(() => {
        animate(eyePop, 0, { duration: 0.12, ease: "easeIn" });
      }, t.shrinkMs * t.shrinkEyeExitAt);
      cleanups.push(() => clearTimeout(eyeTimer));
      animate(headX, 0, { duration: 0.1, ease: "easeOut" });
      animate(headY, 0, { duration: 0.1, ease: "easeOut" });
      await animate(headScale, DOT_SCALE, {
        duration: t.shrinkMs / 1000,
        ease: [...SHRINK.ease],
      });
    };

    const recoverToBaseline = async () => {
      animate(headRotate, 0, { duration: 0.15, ease: "easeOut" });
      animate(headOpacity, 1, { duration: 0.15, ease: "easeOut" });
      animate(headX, 0, { duration: 0.12, ease: "easeOut" });
      const fromDot = headScale.get() < 0.995;
      if (fromDot) {
        // Eyes re-enter partway through the grow, keyed to actual scale.
        const unsub = headScale.on("change", (v) => {
          const frac = (v - DOT_SCALE) / (1 - DOT_SCALE);
          if (frac >= t.growEyeEnterAt) {
            if (!morphFlightRef.current) {
              animate(eyePop, 1, { duration: 0.16, ease: "easeOut" });
            }
            unsub();
          }
        });
        cleanups.push(unsub);
        animate(headY, 0, { duration: 0.12, ease: "easeOut" });
        await animate(headScale, 1, {
          type: "spring",
          stiffness: t.growStiffness,
          damping: t.growDamping,
          mass: 1,
        });
      } else {
        animate(headY, 0, { duration: 0.15, ease: "easeOut" });
        if (!morphFlightRef.current && !SHAPES[displayedRef.current].eyeless) {
          animate(eyePop, 1, { duration: 0.15, ease: "easeOut" });
        }
      }
    };

    const blinkOnce = async () => {
      await animate(blink, 1, { duration: IDLE.blinkCloseMs / 1000, ease: "easeIn" });
      await sleep(IDLE.blinkHoldMs);
      if (!alive) return;
      await animate(blink, 0, { duration: IDLE.blinkOpenMs / 1000, ease: "easeOut" });
    };

    const run = async () => {
      // An interrupted entrance leaves its ribbon mid-trail; clear it the
      // moment any other state takes over.
      if (state !== "entrance") entranceT.jump(0);

      switch (state) {
        case "idle": {
          await recoverToBaseline();
          if (!alive) return;
          const breath = animate(
            headScale,
            [1, 1 + t.idleBreathScale, 1, 1 - t.idleBreathScale, 1],
            { duration: t.idleBreathPeriodMs / 1000, ease: "easeInOut", repeat: Infinity },
          );
          cleanups.push(() => breath.stop());
          while (alive) {
            const delay =
              t.blinkMinDelayMs +
              Math.random() * Math.max(0, t.blinkMaxDelayMs - t.blinkMinDelayMs);
            await sleep(delay);
            if (!alive) return;
            await blinkOnce();
          }
          break;
        }

        case "toDot": {
          // Phase 1 — shrink toward the floor-line origin; eyes pop out
          // partway through, before the head is done. That lag sells it.
          await shrinkToDot();
          if (!alive) return;
          // Phase 2 — bounce off the floor line until interrupted.
          const bounce = animate(headY, [0, -t.bounceApexRise, 0], {
            duration: t.bouncePeriodMs / 1000,
            ease: ["easeOut", "easeIn"],
            repeat: Infinity,
          });
          cleanups.push(() => bounce.stop());
          break;
        }

        case "typing": {
          await shrinkToDot();
          if (!alive) return;
          // Satellites split out sideways, then all three pulse on a stagger.
          await animate(typingSplit, 1, { duration: t.typingSplitMs / 1000, ease: "easeOut" });
          if (!alive) return;
          const pulse = (mv: MotionValue<number>, delayMs: number) => {
            const c = animate(mv, [1, 0.35, 1], {
              duration: t.typingPulsePeriodMs / 1000,
              ease: "easeInOut",
              repeat: Infinity,
              delay: delayMs / 1000,
            });
            cleanups.push(() => c.stop());
          };
          typingOpacityL.set(1);
          typingOpacityR.set(1);
          pulse(typingOpacityL, 0);
          pulse(headOpacity, t.typingPulseStaggerMs);
          pulse(typingOpacityR, t.typingPulseStaggerMs * 2);
          cleanups.push(() => {
            // Reverse back into the head while the next state takes over.
            animate(typingSplit, 0, { duration: t.typingSplitMs / 1000, ease: "easeIn" });
            animate(typingOpacityL, 0, { duration: 0.18 });
            animate(typingOpacityR, 0, { duration: 0.18 });
          });
          break;
        }

        case "exclaim": {
          // The head itself morphs into the bar (the shape-morph effect sees
          // displayShape change); the lower dot pops in as the bar lands.
          animate(headX, 0, { duration: 0.1 });
          animate(headY, 0, { duration: 0.1 });
          animate(headScale, 1, { duration: 0.18, ease: "easeOut" });
          const dotTimer = window.setTimeout(() => {
            animate(exclaimDot, 1, { type: "spring", stiffness: 420, damping: 24 });
          }, t.exclaimMorphMs * 0.65);
          cleanups.push(() => clearTimeout(dotTimer));
          await sleep(t.exclaimMorphMs);
          if (!alive) return;
          const wobble = animate(
            headRotate,
            [0, t.exclaimWobbleDeg, 0, -t.exclaimWobbleDeg, 0],
            { duration: t.exclaimWobblePeriodMs / 1000, ease: "easeInOut", repeat: Infinity },
          );
          cleanups.push(() => wobble.stop());
          cleanups.push(() => {
            animate(exclaimDot, 0, { duration: 0.15, ease: "easeIn" });
          });
          break;
        }

        case "orbit": {
          await recoverToBaseline();
          if (!alive) return;
          animate(orbitOpacity, 1, { duration: 0.25, ease: "easeOut" });
          const spin = animate(orbitPhase, orbitPhase.get() + 1, {
            duration: t.orbitPeriodMs / 1000,
            ease: "linear",
            repeat: Infinity,
            repeatType: "loop",
          });
          cleanups.push(() => spin.stop());
          const tumble = animate(
            headRotate,
            [0, ORBIT.tumbleDeg, 0, -ORBIT.tumbleDeg, 0],
            { duration: t.orbitTumblePeriodMs / 1000, ease: "easeInOut", repeat: Infinity },
          );
          cleanups.push(() => tumble.stop());
          cleanups.push(() => {
            animate(orbitOpacity, 0, { duration: 0.2, ease: "easeIn" });
          });
          // Gaze circuit; at the far waypoint we see the back of the head.
          while (alive) {
            for (const wp of ORBIT.circuit) {
              if (!alive) return;
              if (wp.hide) animate(eyePop, 0, { duration: 0.2, ease: "easeIn" });
              await Promise.all([
                animate(gazeAnimX, wp.x, { type: "spring", ...ORBIT.spring }),
                animate(gazeAnimY, wp.y, { type: "spring", ...ORBIT.spring }),
              ]);
              if (!alive) return;
              if (wp.hide) {
                await sleep(wp.dwellMs);
                if (!alive) return;
                animate(eyePop, 1, { duration: 0.22, ease: "easeOut" });
              } else {
                await sleep(wp.dwellMs);
              }
            }
          }
          break;
        }

        case "entrance": {
          // A dot flies in from off-canvas upper-left trailing the ribbon,
          // decelerates into the rest position, then blooms into the head.
          for (const mv of [headScale, headX, headY, entranceT]) mv.stop();
          headScale.jump(DOT_SCALE);
          eyePop.jump(0);
          headOpacity.jump(1);
          headRotate.jump(0);
          entranceT.jump(0);
          const unsub = entranceT.on("change", (v) => {
            const p = entrancePos(v);
            headX.set(p.x - ENTRANCE_REST.x);
            headY.set(p.y - ENTRANCE_REST.y);
          });
          cleanups.push(unsub);
          await animate(entranceT, 1, {
            duration: t.entranceMs / 1000,
            ease: [0.18, 0.72, 0.24, 1],
          });
          if (!alive) return;
          unsub();
          await recoverToBaseline();
          if (!alive) return;
          settleRef.current?.("entrance");
          break;
        }

        case "dissolve": {
          // Head collapses and breaks into fragments that scatter and shrink.
          dissolveT.jump(0);
          animate(eyePop, 0, { duration: 0.1, ease: "easeIn" });
          animate(headScale, DOT_SCALE, {
            duration: (t.shrinkMs * 1.1) / 1000,
            ease: [...SHRINK.ease],
          });
          const fadeTimer = window.setTimeout(() => {
            animate(headOpacity, 0, { duration: 0.14, ease: "easeIn" });
          }, t.shrinkMs * 0.55);
          cleanups.push(() => clearTimeout(fadeTimer));
          await sleep(t.shrinkMs * 0.6);
          if (!alive) return;
          await animate(dissolveT, 1, {
            duration: t.dissolveScatterMs / 1000,
            ease: "easeOut",
          });
          // Hold empty until another state brings the mark back.
          break;
        }
      }
    };

    void run();

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__markDebug = {
        headScale,
        headX,
        headY,
        headRotate,
        headOpacity,
        eyePop,
        blink,
        morph,
        typingSplit,
        exclaimDot,
        orbitPhase,
        orbitOpacity,
        entranceT,
        dissolveT,
      };
    }

    return () => {
      alive = false;
      cleanups.forEach((fn) => fn());
      for (const mv of [headScale, headX, headY, headRotate, headOpacity, eyePop, blink])
        mv.stop();
    };
  }, [
    state,
    reduced,
    tunables,
    headScale,
    headX,
    headY,
    headRotate,
    headOpacity,
    eyePop,
    blink,
    typingSplit,
    typingOpacityL,
    typingOpacityR,
    exclaimDot,
    orbitPhase,
    orbitOpacity,
    entranceT,
    dissolveT,
    morph,
  ]);

  /* ---------------------------- look-around loop ---------------------------- */
  useEffect(() => {
    if (!gazeLoop || reduced || state !== "idle") {
      if (state !== "orbit") {
        const cx = animate(gazeAnimX, 0, { type: "spring", ...LOOK_AROUND.spring });
        const cy = animate(gazeAnimY, 0, { type: "spring", ...LOOK_AROUND.spring });
        return () => {
          cx.stop();
          cy.stop();
        };
      }
      return;
    }
    let alive = true;
    void (async () => {
      while (alive) {
        for (const w of LOOK_AROUND.waypoints) {
          if (!alive) return;
          await Promise.all([
            animate(gazeAnimX, w.x, { type: "spring", ...LOOK_AROUND.spring }),
            animate(gazeAnimY, w.y, { type: "spring", ...LOOK_AROUND.spring }),
          ]);
          await sleep(w.dwellMs);
        }
      }
    })();
    return () => {
      alive = false;
      gazeAnimX.stop();
      gazeAnimY.stop();
    };
  }, [gazeLoop, reduced, state, gazeAnimX, gazeAnimY]);

  return useMemo(
    () => ({
      headD,
      headScale,
      headX,
      headY,
      headRotate,
      headOpacity,
      eyePop,
      blink,
      gazeAnimX,
      gazeAnimY,
      typingSplit,
      typingOpacityL,
      typingOpacityR,
      exclaimDot,
      orbitPhase,
      orbitOpacity,
      entranceT,
      dissolveT,
      reduced,
    }),
    [
      headD,
      headScale,
      headX,
      headY,
      headRotate,
      headOpacity,
      eyePop,
      blink,
      gazeAnimX,
      gazeAnimY,
      typingSplit,
      typingOpacityL,
      typingOpacityR,
      exclaimDot,
      orbitPhase,
      orbitOpacity,
      entranceT,
      dissolveT,
      reduced,
    ],
  );
}
