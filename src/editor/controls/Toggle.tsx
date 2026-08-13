interface ToggleProps {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

export function Toggle({ label, checked, onChange }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group flex items-center justify-between gap-2 rounded-sm text-left text-[11px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5b9cf5]"
    >
      <span className="text-ink-dim group-hover:text-ink select-none transition-colors">
        {label}
      </span>
      <span
        className={`relative h-[16px] w-[28px] shrink-0 rounded-full transition-colors ${
          checked ? "bg-[#5b9cf5]" : "bg-[#333]"
        }`}
      >
        {/* left-0 is load-bearing: with `left: auto` the knob falls back to its
            static position, which the button's UA `text-align: center` puts at
            the middle of the track — the translate then pushes it clean out. */}
        <span
          className={`absolute top-[2px] left-0 h-[12px] w-[12px] rounded-full bg-white transition-transform ${
            checked ? "translate-x-[14px]" : "translate-x-[2px]"
          }`}
        />
      </span>
    </button>
  );
}
