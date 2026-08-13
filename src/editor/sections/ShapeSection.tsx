import { Mark } from "../../mark/Mark";
import { PICKER_SHAPES, SHAPES } from "../../mark/shapes";
import { Section } from "../controls/Section";
import { useEditor } from "../state";

/** Preset tiles, each a live thumbnail of the mark in the current colour. */
export function ShapeSection() {
  const { state, setShape } = useEditor();
  const { config } = state;

  return (
    <Section title="Shape">
      <div className="grid grid-cols-4 gap-1.5">
        {PICKER_SHAPES.map((id) => {
          const selected = config.shape === id;
          return (
            <button
              key={id}
              type="button"
              title={SHAPES[id].label}
              onClick={() => setShape(id)}
              aria-pressed={selected}
              className={`flex aspect-square items-center justify-center rounded-xl bg-[#222] p-2 transition-colors hover:bg-[#2a2a2a] ${
                selected ? "ring-1 ring-white/70" : ""
              }`}
            >
              <Mark config={{ ...config, shape: id }} animated={false} className="h-full w-full" />
            </button>
          );
        })}
      </div>
    </Section>
  );
}
