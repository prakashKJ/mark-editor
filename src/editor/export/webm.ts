import { fragmentPose, ringGradientLine, ringPaths, strandPath, RING_DEFS, STRAND_COLORS } from "../../mark/effects";
import { resolveEyes } from "../../mark/eyes";
import {
  DISSOLVE,
  ENTRANCE,
  EXCLAIM,
  EYE_CLOSED,
  ORBIT,
  SHRINK_ORIGIN,
  TYPING,
  type MotionTunables,
} from "../../mark/motion-config";
import { DOT_CENTER, DOT_RADIUS, EXCLAIM_DOT_PATH } from "../../mark/Mark";
import type { MarkAnimator } from "../../mark/useMarkAnimator";
import type { MarkConfig } from "../../mark/types";

export interface RecorderHandle {
  stop(): void;
}

interface RecorderOptions {
  animator: MarkAnimator;
  getState: () => { config: MarkConfig; tunables: MotionTunables };
  onDone: (blob: Blob) => void;
  onError?: (message: string) => void;
  /** Output size in pixels (square). */
  size?: number;
}

function pickMimeType(): string | undefined {
  const candidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c));
}

/**
 * Mirrors the live animated mark onto a canvas — same geometry, same motion
 * values, drawn with Path2D and a destination-out knockout — and records it
 * with MediaRecorder. The background is baked in: WebM alpha support is too
 * inconsistent to rely on.
 */
export function startRecording(opts: RecorderOptions): RecorderHandle | null {
  const size = opts.size ?? 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const headLayer = document.createElement("canvas");
  headLayer.width = size;
  headLayer.height = size;
  const headCtx = headLayer.getContext("2d");

  if (!ctx || !headCtx) {
    opts.onError?.("Canvas 2D context unavailable");
    return null;
  }

  const mimeType = pickMimeType();
  if (typeof MediaRecorder === "undefined" || !mimeType) {
    opts.onError?.("MediaRecorder / WebM not supported in this browser");
    return null;
  }

  const k = size / 100; // viewBox unit → pixel
  const stream = canvas.captureStream();
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  recorder.onstop = () => {
    opts.onDone(new Blob(chunks, { type: mimeType }));
  };

  const a = opts.animator;
  const exclaimDotPath = new Path2D(EXCLAIM_DOT_PATH);
  let raf = 0;

  const roundedRect = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.roundRect(x, y, w, h, rr);
  };

  const draw = () => {
    const { config, tunables } = opts.getState();
    const ringCount = Math.min(RING_DEFS.length, Math.max(0, Math.round(tunables.orbitRings)));

    /* background */
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = config.background;
    ctx.fillRect(0, 0, size, size);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const orbitAlpha = a.orbitOpacity.get();
    const phase = a.orbitPhase.get();

    const strokeRings = (side: "front" | "back") => {
      if (orbitAlpha <= 0.002) return;
      ctx.globalAlpha = orbitAlpha;
      for (let i = 0; i < ringCount; i++) {
        const def = RING_DEFS[i];
        const line = ringGradientLine(def);
        const grad = ctx.createLinearGradient(line.x1, line.y1, line.x2, line.y2);
        grad.addColorStop(0, def.colors[0]);
        grad.addColorStop(1, def.colors[1]);
        ctx.strokeStyle = grad;
        ctx.lineWidth = ORBIT.strokeWidth * def.width;
        ctx.stroke(new Path2D(ringPaths(def, phase)[side]));
      }
      ctx.globalAlpha = 1;
    };

    /* back rings */
    strokeRings("back");

    /* typing satellites */
    const split = a.typingSplit.get();
    if (split > 0.001) {
      const r = DOT_RADIUS * TYPING.satelliteScale;
      ctx.fillStyle = TYPING.satelliteColor;
      for (const [dir, op] of [
        [-1, a.typingOpacityL.get()],
        [1, a.typingOpacityR.get()],
      ] as const) {
        ctx.globalAlpha = op;
        ctx.beginPath();
        ctx.arc(DOT_CENTER.x + dir * split * tunables.typingSpread, DOT_CENTER.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    /* entrance ribbon */
    const et = a.entranceT.get();
    if (et > 0.005 && et < 0.999) {
      ctx.lineWidth = ENTRANCE.ribbonWidth;
      STRAND_COLORS.forEach((color, i) => {
        const d = strandPath(i, et);
        if (!d) return;
        ctx.strokeStyle = color;
        ctx.stroke(new Path2D(d));
      });
    }

    /* head layer: fill + eye knockout, then composite with group transform */
    const headOpacity = a.headOpacity.get();
    if (headOpacity > 0.002) {
      headCtx.setTransform(1, 0, 0, 1, 0, 0);
      headCtx.clearRect(0, 0, size, size);
      headCtx.setTransform(k, 0, 0, k, 0, 0);
      headCtx.fillStyle = config.color;
      headCtx.fill(new Path2D(a.headD.get()));

      const dotScale = a.exclaimDot.get();
      if (dotScale > 0.002) {
        headCtx.save();
        headCtx.translate(EXCLAIM.dot.cx, EXCLAIM.dot.cy);
        headCtx.scale(dotScale, dotScale);
        headCtx.translate(-EXCLAIM.dot.cx, -EXCLAIM.dot.cy);
        headCtx.fill(exclaimDotPath);
        headCtx.restore();
      }

      const pop = a.eyePop.get();
      if (pop > 0.002) {
        const eyes = resolveEyes(config.eyes);
        const pairX = 50 + config.eyes.gazeX + a.gazeAnimX.get();
        const pairY = 50 + config.eyes.gazeY + a.gazeAnimY.get();
        const blink = a.blink.get();
        const knockout = config.eyes.mode === "knockout";
        headCtx.globalCompositeOperation = knockout ? "destination-out" : "source-over";
        headCtx.fillStyle = knockout ? "#000" : config.eyes.solidColor;
        for (const e of [eyes.left, eyes.right]) {
          const closed = Math.min(e.h, EYE_CLOSED.height);
          const h = (e.h + (closed - e.h) * blink) * pop;
          const w = e.w * pop;
          const cx = pairX + (e.cx - 50) * pop;
          const cy = pairY + (e.cy - 50) * pop;
          headCtx.save();
          headCtx.translate(cx, cy);
          headCtx.rotate((e.tilt * Math.PI) / 180);
          roundedRect(headCtx, -w / 2, -h / 2, w, h, Math.min(w, h) / 2 * (config.eyes.corner ?? 1));
          headCtx.fill();
          headCtx.restore();
        }
        headCtx.globalCompositeOperation = "source-over";
      }

      /* composite with the head group transform (origin 50/67, translate, rotate, scale) */
      ctx.save();
      ctx.globalAlpha = headOpacity;
      ctx.translate(a.headX.get(), a.headY.get());
      ctx.translate(SHRINK_ORIGIN.x, SHRINK_ORIGIN.y);
      ctx.scale(a.headScale.get(), a.headScale.get());
      ctx.rotate((a.headRotate.get() * Math.PI) / 180);
      ctx.translate(-SHRINK_ORIGIN.x, -SHRINK_ORIGIN.y);
      // headLayer is in pixel space; neutralise the unit transform for drawImage.
      ctx.scale(1 / k, 1 / k);
      ctx.drawImage(headLayer, 0, 0);
      ctx.restore();
      ctx.setTransform(k, 0, 0, k, 0, 0);
    }

    /* dissolve fragments */
    const dt = a.dissolveT.get();
    if (dt > 0.001) {
      ctx.fillStyle = config.color;
      for (let i = 0; i < DISSOLVE.fragments.length; i++) {
        const pose = fragmentPose(i, dt);
        if (pose.r <= 0.02) continue;
        ctx.globalAlpha = pose.opacity;
        ctx.beginPath();
        ctx.arc(pose.cx, pose.cy, pose.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    /* front rings */
    strokeRings("front");

    raf = requestAnimationFrame(draw);
  };

  raf = requestAnimationFrame(draw);
  recorder.start();

  return {
    stop() {
      cancelAnimationFrame(raf);
      recorder.stop();
      stream.getTracks().forEach((t) => t.stop());
    },
  };
}
