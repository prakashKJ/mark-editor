import {
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { DEFAULT_TUNABLES, EYES_NEUTRAL, type MotionTunables } from "../mark/motion-config";
import type { EyesConfig, MarkConfig, MarkState, ShapeId } from "../mark/types";
import type { MarkAnimator } from "../mark/useMarkAnimator";

export interface SavedExpression {
  name: string;
  eyes: EyesConfig;
}

export interface EditorState {
  config: MarkConfig;
  markState: MarkState;
  tunables: MotionTunables;
  perEyeOpen: boolean;
  /** Which expression chip is highlighted; null once sliders move manually. */
  activeExpression: string | null;
  savedExpressions: SavedExpression[];
}

export interface EditorApi {
  state: EditorState;
  /** Live animator of the preview mark — the WebM recorder mirrors it. */
  markAnimator: MutableRefObject<MarkAnimator | null>;
  setShape(id: ShapeId): void;
  setColor(c: string): void;
  setBackground(c: string): void;
  /** Manual slider edits — clears the active expression highlight. */
  patchEyes(p: Partial<EyesConfig>): void;
  /** Preset application — keeps the chip highlighted. */
  applyEyes(eyes: EyesConfig, expressionId: string | null): void;
  setMarkState(s: MarkState): void;
  patchTunables(p: Partial<MotionTunables>): void;
  setPerEyeOpen(v: boolean): void;
  saveExpression(name: string): void;
  deleteExpression(name: string): void;
  reset(): void;
}

const STORAGE_KEY = "mark-editor-expressions";

function loadSaved(): SavedExpression[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedExpression[]) : [];
  } catch {
    return [];
  }
}

function defaultConfig(): MarkConfig {
  return {
    shape: "circle",
    color: "#0A0A0A",
    background: "#F2F1EE",
    eyes: { ...EYES_NEUTRAL },
  };
}

const Ctx = createContext<EditorApi | null>(null);

export function EditorProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<EditorState>(() => ({
    config: defaultConfig(),
    markState: "idle",
    tunables: { ...DEFAULT_TUNABLES },
    perEyeOpen: false,
    activeExpression: "neutral",
    savedExpressions: loadSaved(),
  }));

  const markAnimator = useRef<MarkAnimator | null>(null);

  const api = useMemo<EditorApi>(() => {
    const patchConfig = (p: Partial<MarkConfig>) =>
      setState((s) => ({ ...s, config: { ...s.config, ...p } }));
    return {
      state,
      markAnimator,
      setShape: (shape) => patchConfig({ shape }),
      setColor: (color) => patchConfig({ color }),
      setBackground: (background) => patchConfig({ background }),
      patchEyes: (p) =>
        setState((s) => ({
          ...s,
          activeExpression: null,
          config: { ...s.config, eyes: { ...s.config.eyes, ...p } },
        })),
      applyEyes: (eyes, expressionId) =>
        setState((s) => ({
          ...s,
          activeExpression: expressionId,
          config: { ...s.config, eyes },
        })),
      setMarkState: (markState) => setState((s) => ({ ...s, markState })),
      patchTunables: (p) => setState((s) => ({ ...s, tunables: { ...s.tunables, ...p } })),
      setPerEyeOpen: (perEyeOpen) =>
        setState((s) => ({
          ...s,
          perEyeOpen,
          config: perEyeOpen
            ? s.config
            : { ...s.config, eyes: { ...s.config.eyes, left: undefined, right: undefined } },
        })),
      saveExpression: (name) =>
        setState((s) => {
          const entry: SavedExpression = { name, eyes: { ...s.config.eyes } };
          const next = [...s.savedExpressions.filter((e) => e.name !== name), entry];
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          return { ...s, savedExpressions: next, activeExpression: `saved:${name}` };
        }),
      deleteExpression: (name) =>
        setState((s) => {
          const next = s.savedExpressions.filter((e) => e.name !== name);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          return { ...s, savedExpressions: next };
        }),
      reset: () =>
        setState((s) => ({
          ...s,
          config: defaultConfig(),
          markState: "idle",
          tunables: { ...DEFAULT_TUNABLES },
          perEyeOpen: false,
          activeExpression: "neutral",
        })),
    };
  }, [state]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useEditor(): EditorApi {
  const api = useContext(Ctx);
  if (!api) throw new Error("useEditor must be used inside <EditorProvider>");
  return api;
}
