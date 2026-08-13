import { useEffect, useRef, useState } from "react";
import { Section } from "../controls/Section";
import { useEditor } from "../state";
import { configToReactComponent } from "../export/react-component";
import { configToSvg } from "../export/svg";
import { startRecording, type RecorderHandle } from "../export/webm";

type CopyState = "idle" | "copied" | "failed";

function useCopy(): [CopyState, (text: string) => void] {
  const [copied, setCopied] = useState<CopyState>("idle");
  const copy = (text: string) => {
    void navigator.clipboard
      .writeText(text)
      .then(() => setCopied("copied"))
      .catch(() => setCopied("failed"))
      .finally(() => {
        window.setTimeout(() => setCopied("idle"), 1600);
      });
  };
  return [copied, copy];
}

const label: Record<CopyState, [string, string]> = {
  idle: ["Copy SVG", "Copy React"],
  copied: ["Copied ✓", "Copied ✓"],
  failed: ["Copy failed", "Copy failed"],
};

export function ExportSection() {
  const api = useEditor();
  const { state } = api;
  const [svgState, copySvg] = useCopy();
  const [tsxState, copyTsx] = useCopy();
  const [recording, setRecording] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const recRef = useRef<RecorderHandle | null>(null);

  // The recorder polls this ref so live slider edits show up mid-recording.
  const liveRef = useRef({ config: state.config, tunables: state.tunables });
  liveRef.current = { config: state.config, tunables: state.tunables };

  useEffect(() => () => recRef.current?.stop(), []);

  const toggleRecord = () => {
    if (recording) {
      recRef.current?.stop();
      recRef.current = null;
      setRecording(false);
      return;
    }
    const animator = api.markAnimator.current;
    if (!animator) {
      setNote("Preview animator not ready");
      return;
    }
    setNote(null);
    const handle = startRecording({
      animator,
      getState: () => liveRef.current,
      onDone: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "mark.webm";
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      },
      onError: (message) => {
        setNote(message);
        setRecording(false);
        recRef.current = null;
      },
    });
    if (handle) {
      recRef.current = handle;
      setRecording(true);
    }
  };

  const btn =
    "rounded-lg bg-panel-raised py-[7px] text-[11.5px] transition-colors hover:bg-[#262626]";

  return (
    <Section title="Export">
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          className={btn}
          title="Copy the current pose as a self-contained SVG"
          onClick={() => copySvg(configToSvg(state.config))}
        >
          {label[svgState][0]}
        </button>
        <button
          type="button"
          className={btn}
          title="Copy a standalone React component with this config baked in"
          onClick={() => copyTsx(configToReactComponent(state.config))}
        >
          {label[tsxState][1]}
        </button>
        <button
          type="button"
          className={`rounded-lg py-[7px] text-[11.5px] transition-colors ${
            recording
              ? "bg-[#BD233D] font-medium text-white hover:bg-[#a81f37]"
              : "bg-panel-raised hover:bg-[#262626]"
          }`}
          title="Record the live animation to a .webm file (background is baked in)"
          onClick={toggleRecord}
        >
          {recording ? "Stop ●" : "Record WebM"}
        </button>
      </div>
      <p className="text-[10px] leading-relaxed text-[#555]">
        {note ?? "Recording mirrors the live preview onto a canvas; keep this tab visible while it runs."}
      </p>
    </Section>
  );
}
