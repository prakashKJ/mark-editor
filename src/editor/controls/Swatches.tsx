interface SwatchesProps {
  colors: readonly string[];
  value: string;
  onChange: (c: string) => void;
  /** Show a custom colour-picker chip at the end of the grid. */
  withCustom?: boolean;
}

export function Swatches({ colors, value, onChange, withCustom = true }: SwatchesProps) {
  const isPreset = colors.some((c) => c.toLowerCase() === value.toLowerCase());
  return (
    <div className="flex flex-wrap items-center gap-[7px]">
      {colors.map((c) => {
        const selected = c.toLowerCase() === value.toLowerCase();
        return (
          <button
            key={c}
            type="button"
            title={c}
            onClick={() => onChange(c)}
            className={`h-[22px] w-[22px] rounded-full transition-transform hover:scale-110 ${
              selected ? "ring-2 ring-white ring-offset-2 ring-offset-panel" : "ring-1 ring-white/10"
            }`}
            style={{ background: c }}
            aria-label={`Colour ${c}`}
            aria-pressed={selected}
          />
        );
      })}
      {withCustom && (
        <label
          title="Custom colour"
          className={`relative h-[22px] w-[22px] cursor-pointer rounded-full ${
            !isPreset ? "ring-2 ring-white ring-offset-2 ring-offset-panel" : "ring-1 ring-white/20"
          }`}
          style={{
            background: !isPreset
              ? value
              : "conic-gradient(#BD233D, #D68D0A, #2EB25E, #347CDA, #7541CC, #BD233D)",
          }}
        >
          <input
            type="color"
            value={toHex(value)}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            aria-label="Custom colour"
          />
        </label>
      )}
    </div>
  );
}

function toHex(c: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(c) ? c : "#888888";
}
