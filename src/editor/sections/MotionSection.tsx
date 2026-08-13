import type { ReactNode } from "react";
import { DEFAULT_TUNABLES } from "../../mark/motion-config";
import { PICKER_SHAPES } from "../../mark/shapes";
import type { MarkState } from "../../mark/types";
import { Section } from "../controls/Section";
import { Slider } from "../controls/Slider";
import { useEditor } from "../state";

const STATES: readonly { id: MarkState; label: string; hidden?: boolean }[] = [
  { id: "idle", label: "Idle" },
  { id: "toDot", label: "Morph to dot" },
  { id: "typing", label: "Typing dots" },
  { id: "exclaim", label: "Exclamation" },
  // Orbit's ring choreography needs another pass. The state, its timings and
  // the renderer all still work — drop `hidden` to put the trigger back.
  { id: "orbit", label: "Orbit", hidden: true },
  { id: "entrance", label: "Entrance" },
  { id: "dissolve", label: "Dissolve" },
];

const VISIBLE_STATES = STATES.filter((s) => !s.hidden);

const ms = (v: number) => `${Math.round(v)}`;

export function MotionSection() {
  const { state, setMarkState, patchTunables, setShape } = useEditor();
  const { markState, tunables: t } = state;
  const d = DEFAULT_TUNABLES;

  const cycleShape = () => {
    const i = PICKER_SHAPES.indexOf(state.config.shape);
    setShape(PICKER_SHAPES[(i + 1) % PICKER_SHAPES.length]);
    if (markState !== "idle") setMarkState("idle");
  };

  const sliders: Record<MarkState, ReactNode> = {
    idle: (
      <>
        <Slider label="Breath ±" value={t.idleBreathScale * 100} min={0} max={6} step={0.1} defaultValue={d.idleBreathScale * 100} format={(v) => `${v.toFixed(1)}%`} onChange={(v) => patchTunables({ idleBreathScale: v / 100 })} />
        <Slider label="Breath cycle" value={t.idleBreathPeriodMs} min={1000} max={9000} step={100} defaultValue={d.idleBreathPeriodMs} format={(v) => `${(v / 1000).toFixed(1)}s`} onChange={(v) => patchTunables({ idleBreathPeriodMs: v })} />
        <Slider label="Blink min" value={t.blinkMinDelayMs} min={400} max={8000} step={100} defaultValue={d.blinkMinDelayMs} format={(v) => `${(v / 1000).toFixed(1)}s`} onChange={(v) => patchTunables({ blinkMinDelayMs: Math.min(v, t.blinkMaxDelayMs) })} />
        <Slider label="Blink max" value={t.blinkMaxDelayMs} min={600} max={12000} step={100} defaultValue={d.blinkMaxDelayMs} format={(v) => `${(v / 1000).toFixed(1)}s`} onChange={(v) => patchTunables({ blinkMaxDelayMs: Math.max(v, t.blinkMinDelayMs) })} />
      </>
    ),
    toDot: (
      <>
        <Slider label="Shrink" value={t.shrinkMs} min={80} max={900} step={10} defaultValue={d.shrinkMs} format={ms} onChange={(v) => patchTunables({ shrinkMs: v })} />
        <Slider label="Eye exit @" value={t.shrinkEyeExitAt * 100} min={0} max={100} step={1} defaultValue={d.shrinkEyeExitAt * 100} format={(v) => `${Math.round(v)}%`} onChange={(v) => patchTunables({ shrinkEyeExitAt: v / 100 })} />
        <Slider label="Bounce" value={t.bouncePeriodMs} min={200} max={1400} step={10} defaultValue={d.bouncePeriodMs} format={ms} onChange={(v) => patchTunables({ bouncePeriodMs: v })} />
        <Slider label="Bounce rise" value={t.bounceApexRise} min={4} max={40} step={1} defaultValue={d.bounceApexRise} onChange={(v) => patchTunables({ bounceApexRise: v })} />
        <Slider label="Stiffness" value={t.growStiffness} min={60} max={700} step={5} defaultValue={d.growStiffness} onChange={(v) => patchTunables({ growStiffness: v })} />
        <Slider label="Damping" value={t.growDamping} min={8} max={60} step={1} defaultValue={d.growDamping} onChange={(v) => patchTunables({ growDamping: v })} />
        <Slider label="Eye enter @" value={t.growEyeEnterAt * 100} min={0} max={100} step={1} defaultValue={d.growEyeEnterAt * 100} format={(v) => `${Math.round(v)}%`} onChange={(v) => patchTunables({ growEyeEnterAt: v / 100 })} />
      </>
    ),
    typing: (
      <>
        <Slider label="Split" value={t.typingSplitMs} min={80} max={600} step={10} defaultValue={d.typingSplitMs} format={ms} onChange={(v) => patchTunables({ typingSplitMs: v })} />
        <Slider label="Spread" value={t.typingSpread} min={10} max={40} step={0.5} defaultValue={d.typingSpread} onChange={(v) => patchTunables({ typingSpread: v })} />
        <Slider label="Pulse" value={t.typingPulsePeriodMs} min={300} max={2000} step={20} defaultValue={d.typingPulsePeriodMs} format={ms} onChange={(v) => patchTunables({ typingPulsePeriodMs: v })} />
        <Slider label="Stagger" value={t.typingPulseStaggerMs} min={0} max={600} step={10} defaultValue={d.typingPulseStaggerMs} format={ms} onChange={(v) => patchTunables({ typingPulseStaggerMs: v })} />
      </>
    ),
    exclaim: (
      <>
        <Slider label="Morph" value={t.exclaimMorphMs} min={120} max={900} step={10} defaultValue={d.exclaimMorphMs} format={ms} onChange={(v) => patchTunables({ exclaimMorphMs: v })} />
        <Slider label="Wobble" value={t.exclaimWobbleDeg} min={0} max={20} step={0.5} defaultValue={d.exclaimWobbleDeg} format={(v) => `±${v}°`} onChange={(v) => patchTunables({ exclaimWobbleDeg: v })} />
        <Slider label="Wobble cycle" value={t.exclaimWobblePeriodMs} min={300} max={2400} step={20} defaultValue={d.exclaimWobblePeriodMs} format={ms} onChange={(v) => patchTunables({ exclaimWobblePeriodMs: v })} />
      </>
    ),
    orbit: (
      <>
        <Slider label="Rings" value={t.orbitRings} min={2} max={6} step={1} defaultValue={d.orbitRings} onChange={(v) => patchTunables({ orbitRings: v })} />
        <Slider label="Orbit" value={t.orbitPeriodMs} min={800} max={6000} step={50} defaultValue={d.orbitPeriodMs} format={ms} onChange={(v) => patchTunables({ orbitPeriodMs: v })} />
        <Slider label="Tumble" value={t.orbitTumblePeriodMs} min={1500} max={12000} step={100} defaultValue={d.orbitTumblePeriodMs} format={(v) => `${(v / 1000).toFixed(1)}s`} onChange={(v) => patchTunables({ orbitTumblePeriodMs: v })} />
      </>
    ),
    entrance: (
      <Slider label="Duration" value={t.entranceMs} min={500} max={3000} step={50} defaultValue={d.entranceMs} format={ms} onChange={(v) => patchTunables({ entranceMs: v })} />
    ),
    dissolve: (
      <Slider label="Scatter" value={t.dissolveScatterMs} min={200} max={1600} step={20} defaultValue={d.dissolveScatterMs} format={ms} onChange={(v) => patchTunables({ dissolveScatterMs: v })} />
    ),
  };

  return (
    <Section title="Motion">
      <div className="grid grid-cols-2 gap-1.5">
        {VISIBLE_STATES.map((s) => {
          const active = markState === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setMarkState(s.id)}
              aria-pressed={active}
              className={`rounded-lg py-[7px] text-[11.5px] transition-colors ${
                active
                  ? "bg-white font-medium text-black"
                  : "bg-panel-raised hover:bg-[#262626]"
              }`}
            >
              {s.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={cycleShape}
          className="bg-panel-raised rounded-lg py-[7px] text-[11.5px] transition-colors hover:bg-[#262626]"
          title="Morph to the next shape"
        >
          Shape morph ▸
        </button>
      </div>
      <div className="mt-1 flex flex-col gap-[7px]">{sliders[markState]}</div>
      <div className="border-panel-line mt-1 border-t pt-2.5">
        <Slider label="Shape morph" value={t.shapeMorphMs} min={100} max={1200} step={10} defaultValue={d.shapeMorphMs} format={ms} onChange={(v) => patchTunables({ shapeMorphMs: v })} />
      </div>
    </Section>
  );
}
