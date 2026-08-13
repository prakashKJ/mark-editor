import { BACKGROUNDS, PALETTE } from "../../mark/palette";
import { Section } from "../controls/Section";
import { Swatches } from "../controls/Swatches";
import { useEditor } from "../state";

export function ColorSection() {
  const { state, setColor, setBackground } = useEditor();
  const { config } = state;

  return (
    <Section title="Colour">
      <Swatches colors={PALETTE} value={config.color} onChange={setColor} />
      <div className="mt-1.5 flex flex-col gap-2">
        <span className="text-ink-dim text-[11px] select-none">Background</span>
        <Swatches colors={BACKGROUNDS} value={config.background} onChange={setBackground} />
      </div>
    </Section>
  );
}
