import { resolveEyes } from "../../mark/eyes";
import { SHAPES, shapeToPath } from "../../mark/shapes";
import type { MarkConfig, ResolvedEye } from "../../mark/types";

function eyeRect(e: ResolvedEye, fill: string, indent: string): string {
  const x = round(e.cx - e.w / 2);
  const y = round(e.cy - e.h / 2);
  return `${indent}<rect x="${x}" y="${y}" width="${round(e.w)}" height="${round(e.h)}" rx="${round(e.rx)}" ry="${round(e.rx)}" fill="${fill}" transform="rotate(${round(e.tilt)} ${round(e.cx)} ${round(e.cy)})"/>`;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Serialize the current static pose as a self-contained SVG. In knockout
 * mode the eyes are genuine transparent holes (mask included), so the file
 * works on any background.
 */
export function configToSvg(config: MarkConfig): string {
  const headPath = shapeToPath(config.shape);
  const showEyes = SHAPES[config.shape].eyeless !== true;
  const eyes = resolveEyes(config.eyes);
  const gaze = `translate(${round(config.eyes.gazeX)} ${round(config.eyes.gazeY)})`;

  if (config.eyes.mode === "knockout") {
    const eyeMarkup = showEyes
      ? `
    <g transform="${gaze}">
${eyeRect(eyes.left, "#000", "      ")}
${eyeRect(eyes.right, "#000", "      ")}
    </g>`
      : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <mask id="mark-eyes" maskUnits="userSpaceOnUse" x="-25" y="-25" width="150" height="150">
      <path d="${headPath}" fill="#fff"/>${eyeMarkup}
    </mask>
  </defs>
  <rect x="-25" y="-25" width="150" height="150" fill="${config.color}" mask="url(#mark-eyes)"/>
</svg>
`;
  }

  const eyeMarkup = showEyes
    ? `
  <g transform="${gaze}">
${eyeRect(eyes.left, config.eyes.solidColor, "    ")}
${eyeRect(eyes.right, config.eyes.solidColor, "    ")}
  </g>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <path d="${headPath}" fill="${config.color}"/>${eyeMarkup}
</svg>
`;
}
