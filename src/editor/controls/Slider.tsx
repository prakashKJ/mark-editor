import type { CSSProperties, KeyboardEvent } from "react";

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  /** Double-clicking the label or value resets to this. */
  defaultValue?: number;
  format?: (v: number) => string;
}

/**
 * Compact design-tool slider row: label · filled track · live value.
 * Arrow keys nudge by `step` (native), shift+arrow by 10× step.
 */
export function Slider({ label, value, min, max, step = 1, onChange, defaultValue, format }: SliderProps) {
  const pct = ((value - min) / (max - min)) * 100;
  const display = format ? format(value) : String(Math.round(value * 100) / 100);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!e.shiftKey) return;
    const big = step * 10;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onChange(Math.min(max, value + big));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onChange(Math.max(min, value - big));
    }
  };

  const reset = defaultValue === undefined ? undefined : () => onChange(defaultValue);

  return (
    <label className="group flex items-center gap-2.5">
      <span
        className="text-ink-dim w-[72px] shrink-0 cursor-default text-[11px] select-none"
        onDoubleClick={reset}
        title={reset ? "Double-click to reset" : undefined}
      >
        {label}
      </span>
      <input
        type="range"
        className="ctl-slider min-w-0 flex-1"
        style={{ "--fill": `${pct}%` } as CSSProperties}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onKeyDown={onKeyDown}
        aria-label={label}
      />
      <span
        className="w-11 shrink-0 text-right text-[11px] tabular-nums select-none"
        onDoubleClick={reset}
      >
        {display}
      </span>
    </label>
  );
}
