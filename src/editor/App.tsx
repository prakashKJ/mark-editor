import { Mark } from "../mark/Mark";
import { ColorSection } from "./sections/ColorSection";
import { ExportSection } from "./sections/ExportSection";
import { EyesSection } from "./sections/EyesSection";
import { MotionSection } from "./sections/MotionSection";
import { ShapeSection } from "./sections/ShapeSection";
import { EditorProvider, useEditor } from "./state";

function Preview() {
  const { state, setMarkState, markAnimator } = useEditor();
  return (
    <main className="flex h-[46vh] shrink-0 items-stretch p-4 lg:h-auto lg:min-h-0 lg:flex-1 lg:shrink lg:p-5">
      <div
        className="relative flex w-full items-center justify-center overflow-hidden rounded-2xl transition-colors duration-300"
        style={{ background: state.config.background }}
      >
        <Mark
          config={state.config}
          state={state.markState}
          tunables={state.tunables}
          gazeLoop={state.activeExpression === "lookAround"}
          onSettle={() => setMarkState("idle")}
          animatorRef={(a) => {
            markAnimator.current = a;
          }}
          className="h-[min(72%,420px)] max-w-[80%]"
        />
      </div>
    </main>
  );
}

function Panel() {
  const { reset } = useEditor();
  return (
    <aside className="bg-panel border-panel-line flex w-full shrink-0 flex-col gap-6 overflow-y-auto border-t p-4 pb-8 lg:h-full lg:w-[340px] lg:border-t-0 lg:border-l">
      <header className="flex items-center justify-between">
        <h1 className="text-[13px] font-medium select-none">Mark editor</h1>
        <button
          type="button"
          onClick={reset}
          className="text-ink-dim text-[11px] hover:text-white"
        >
          Reset
        </button>
      </header>
      <ShapeSection />
      <ColorSection />
      <EyesSection />
      <MotionSection />
      <ExportSection />
    </aside>
  );
}

export function App() {
  return (
    <EditorProvider>
      <div className="flex h-full flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        <Preview />
        <Panel />
      </div>
    </EditorProvider>
  );
}
