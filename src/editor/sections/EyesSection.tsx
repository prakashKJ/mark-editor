import { useState } from "react";
import { EXPRESSIONS } from "../../mark/expressions";
import { EYES_NEUTRAL } from "../../mark/motion-config";
import { Section } from "../controls/Section";
import { Slider } from "../controls/Slider";
import { Toggle } from "../controls/Toggle";
import { useEditor } from "../state";

export function EyesSection() {
  const { state, patchEyes, applyEyes, setPerEyeOpen, saveExpression, deleteExpression } =
    useEditor();
  const { config, perEyeOpen, activeExpression, savedExpressions } = state;
  const eyes = config.eyes;
  const [saving, setSaving] = useState(false);
  const [saveName, setSaveName] = useState("");

  const perEye = (side: "left" | "right", key: "widthScale" | "heightScale", v: number) =>
    patchEyes({ [side]: { ...eyes[side], [key]: v } });

  const chip = (id: string, label: string, onClick: () => void, extra?: () => void) => {
    const active = activeExpression === id;
    return (
      <span key={id} className="relative inline-flex">
        <button
          type="button"
          onClick={onClick}
          onDoubleClick={extra}
          className={`rounded-full px-2.5 py-1 text-[11px] transition-colors ${
            active
              ? "bg-white text-black"
              : "bg-panel-raised text-ink hover:bg-[#2a2a2a]"
          }`}
        >
          {label}
        </button>
      </span>
    );
  };

  return (
    <Section
      title="Eyes"
      action={
        <button
          type="button"
          className="text-ink-dim text-[10.5px] hover:text-white"
          onClick={() => setSaving((v) => !v)}
        >
          {saving ? "cancel" : "save expression"}
        </button>
      }
    >
      <div className="flex flex-wrap gap-1.5">
        {EXPRESSIONS.map((ex) =>
          chip(ex.id, ex.label, () => applyEyes(ex.apply(eyes), ex.id)),
        )}
        {savedExpressions.map((ex) =>
          chip(
            `saved:${ex.name}`,
            `★ ${ex.name}`,
            () => applyEyes({ ...ex.eyes }, `saved:${ex.name}`),
            () => deleteExpression(ex.name),
          ),
        )}
      </div>
      {saving && (
        <form
          className="flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            const name = saveName.trim();
            if (name) {
              saveExpression(name);
              setSaveName("");
              setSaving(false);
            }
          }}
        >
          <input
            autoFocus
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="expression name"
            className="bg-panel-raised min-w-0 flex-1 rounded-md px-2 py-1 text-[11px] outline-none placeholder:text-[#555] focus:ring-1 focus:ring-white/40"
          />
          <button
            type="submit"
            className="rounded-md bg-white px-2.5 py-1 text-[11px] font-medium text-black"
          >
            Save
          </button>
        </form>
      )}

      <div className="mt-1 flex flex-col gap-[7px]">
        <Slider label="Gaze X" value={eyes.gazeX} min={-35} max={35} step={0.5} defaultValue={EYES_NEUTRAL.gazeX} onChange={(v) => patchEyes({ gazeX: v })} />
        <Slider label="Gaze Y" value={eyes.gazeY} min={-35} max={30} step={0.5} defaultValue={EYES_NEUTRAL.gazeY} onChange={(v) => patchEyes({ gazeY: v })} />
        <Slider label="Width" value={eyes.width} min={2} max={30} step={0.5} defaultValue={EYES_NEUTRAL.width} onChange={(v) => patchEyes({ width: v })} />
        <Slider label="Height" value={eyes.height} min={2} max={45} step={0.5} defaultValue={EYES_NEUTRAL.height} onChange={(v) => patchEyes({ height: v })} />
        <Slider label="Gap" value={eyes.gap} min={8} max={42} step={0.5} defaultValue={EYES_NEUTRAL.gap} onChange={(v) => patchEyes({ gap: v })} />
        <Slider label="Tilt" value={eyes.tilt} min={-30} max={30} step={1} defaultValue={EYES_NEUTRAL.tilt} format={(v) => `${v}°`} onChange={(v) => patchEyes({ tilt: v })} />
        <Slider label="Corner" value={eyes.corner} min={0} max={1} step={0.01} defaultValue={1} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => patchEyes({ corner: v })} />
      </div>

      <div className="mt-1.5 flex flex-col gap-2">
        <Toggle
          label="Knockout eyes (transparent holes)"
          checked={eyes.mode === "knockout"}
          onChange={(v) => patchEyes({ mode: v ? "knockout" : "solid" })}
        />
        {eyes.mode === "solid" && (
          <label className="flex items-center justify-between text-[11px]">
            <span className="text-ink-dim">Eye colour</span>
            <span className="relative h-[18px] w-[18px] rounded-full ring-1 ring-white/20" style={{ background: eyes.solidColor }}>
              <input
                type="color"
                value={eyes.solidColor}
                onChange={(e) => patchEyes({ solidColor: e.target.value })}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                aria-label="Solid eye colour"
              />
            </span>
          </label>
        )}
        <Toggle label="Per-eye override" checked={perEyeOpen} onChange={setPerEyeOpen} />
        {perEyeOpen && (
          <div className="flex flex-col gap-[7px] border-l border-panel-line pl-2.5">
            <Slider label="L width" value={eyes.left?.widthScale ?? 1} min={0.1} max={2.5} step={0.02} defaultValue={1} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => perEye("left", "widthScale", v)} />
            <Slider label="L height" value={eyes.left?.heightScale ?? 1} min={0.05} max={2.5} step={0.02} defaultValue={1} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => perEye("left", "heightScale", v)} />
            <Slider label="R width" value={eyes.right?.widthScale ?? 1} min={0.1} max={2.5} step={0.02} defaultValue={1} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => perEye("right", "widthScale", v)} />
            <Slider label="R height" value={eyes.right?.heightScale ?? 1} min={0.05} max={2.5} step={0.02} defaultValue={1} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => perEye("right", "heightScale", v)} />
          </div>
        )}
      </div>
    </Section>
  );
}
