import { COZY_EXPOSURE } from "./CozyLights";
import { AdaptiveQuality } from "./AdaptiveQuality";
import { PHYSICS_STEP } from "./tile-motor";
import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ErrorInfo,
  type ReactNode,
} from "react";
import { Canvas, events as canvasEvents, useFrame } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { useProgress } from "@react-three/drei";
import { ACESFilmicToneMapping } from "three";
import { useGameStore } from "../game/store";
import { RoomScene } from "./RoomScene";
import { AdventureScene } from "./AdventureScene";
import { VillageScene } from "./VillageScene";
import type { Mode } from "../game/types";
import { qualityCap } from "../game/render-quality";
import { assetUrl } from "./Kitty";
class SceneBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Kitty scene could not load", error, info);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function Ready({ mode, revision }: { mode: Mode; revision: number }) {
  const set = useGameStore((s) => s.setSceneReady);
  const frames = useRef(0);
  // Let the first scene draw compile/upload its materials before enabling input.
  useFrame(({ invalidate }) => {
    frames.current++;
    if (frames.current === 1) invalidate();
    if (frames.current === 2) set(true);
  });
  useEffect(() => {
    return () => {
      if (
        useGameStore.getState().mode === mode &&
        useGameStore.getState().worldRevision === revision
      )
        set(false);
    };
  }, [set, mode, revision]);
  return null;
}
function Loader() {
  const progress = useProgress((s) => s.progress);
  return (
    <div className="scene-loading" id="loading" role="status">
      <span className="loading-bow">🎀</span>
      <span>Getting your little world ready…</span>
      {progress > 0 && progress < 100 && <small>{Math.round(progress)}%</small>}
    </div>
  );
}
const COMPACT_VIEW = "(max-width: 640px), (max-height: 640px), (any-pointer: coarse)";

function subscribeCompactView(onChange: () => void) {
  const query = window.matchMedia(COMPACT_VIEW);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function isCompactView() {
  return window.matchMedia(COMPACT_VIEW).matches;
}

function villageCanvasEvents(store: Parameters<typeof canvasEvents>[0]) {
  const layer = canvasEvents(store);
  const { handlers } = layer;
  if (!handlers) return layer;
  let start: PointerEvent | null = null;
  let released: PointerEvent | null = null;
  const distance = (a: MouseEvent, b: MouseEvent) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  return {
    ...layer,
    handlers: {
      ...handlers,
      onPointerDown(event: Event) {
        handlers.onPointerDown(event);
        released = null;
        start = event instanceof PointerEvent && event.pointerType === "touch" && event.isPrimary && event.target === store.getState().gl.domElement
          ? event : null;
      },
      onPointerMove(event: Event) {
        if (start && event instanceof PointerEvent && distance(start, event) >= 8) start = null;
        handlers.onPointerMove(event);
      },
      onPointerCancel(event: Event) {
        start = null;
        handlers.onPointerCancel(event);
      },
      onPointerUp(event: Event) {
        handlers.onPointerUp(event);
        if (!(event instanceof PointerEvent) || event.pointerType !== "touch" || event.target !== store.getState().gl.domElement) return;
        released = event;
        // Some touch browsers omit click on a WebGL canvas. Use the same
        // raycast for a completed tap, then ignore a duplicate native click.
        if (start?.pointerId === event.pointerId && event.timeStamp - start.timeStamp < 550 && distance(start, event) < 8)
          handlers.onClick(event);
        start = null;
      },
      onClick(event: Event) {
        if (released && event instanceof MouseEvent && event.target === released.target && event.timeStamp - released.timeStamp < 450 && distance(released, event) < 8)
          return;
        handlers.onClick(event);
      },
    },
  };
}

export function Stage() {
  const revision = useGameStore((s) => s.worldRevision);
  const plush = useGameStore((s) => s.equipment.plush);
  const previewOpen = useGameStore((s) =>
    ["inventory", "baking", "photo", "ending", "friend-tales"].includes(s.panel || ""),
  );
  const mode = useGameStore((s) => s.mode),
    ready = useGameStore((s) => s.sceneReady),
    [error, setError] = useState(false);
  const compactView = useSyncExternalStore(subscribeCompactView, isCompactView);
  const quality = useGameStore((s) => s.preferences.quality);
  const [adaptiveDpr, setAdaptiveDpr] = useState<number>();
  const stableCanvas = compactView && (mode === "room" || mode === "village");
  // Canvas owns the drawing-buffer ratio. Giving it the current target keeps
  // other React updates from briefly restoring the default and clearing it.
  const fixedDpr =
    stableCanvas || quality !== "auto"
      ? Math.min(
          qualityCap(quality === "auto" ? "gentle" : quality, compactView),
          Math.max(1, window.devicePixelRatio || 1),
        )
      : undefined;
  useEffect(() => setError(false), [mode, revision, plush]);
  const camera = useMemo(
    () => ({
      fov: 37,
      position: [2.1, 2.8, 6.5] as [number, number, number],
      near: 0.1,
      far: 80,
    }),
    [mode],
  );
  return (
    <div className={`stage ${mode}`} id={mode === "room" ? "stage" : "world"}>
      <SceneBoundary
        key={`${mode}-${revision}-${plush || "classic"}`}
        onError={() => setError(true)}
      >
        <Canvas
          key={`${mode}-${revision}-${plush || "classic"}`}
          shadows={false}
          events={mode === "village" ? villageCanvasEvents : undefined}
          frameloop={previewOpen ? "demand" : "always"}
          dpr={fixedDpr ?? adaptiveDpr ?? [1, 1.5]}
          resize={
            stableCanvas ? { scroll: false, offsetSize: true } : undefined
          }
          orthographic
          camera={camera}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
          }}
          onCreated={({ gl }) => {
            gl.toneMapping = ACESFilmicToneMapping;
            gl.toneMappingExposure = COZY_EXPOSURE;
            gl.domElement.setAttribute(
              "aria-label",
              mode === "room"
                ? "Nancy’s home. Tap the floor or use the thumb control to walk. Pinch to look closer. Choose Whole house to rotate."
                : mode === "village"
                  ? "Nancy’s village. Tap to walk or use the thumb control. Press E for a nearby action."
                  : "Moonflower Adventure. Arrow keys or WASD to walk.",
            );
            gl.domElement.dataset.renderer = "react-three-fiber";
          }}
          fallback={
            <div className="scene-failure">
              This browser couldn’t start 3D.{" "}
              <a href={assetUrl("classic/")}>Open the classic version</a>
            </div>
          }
        >
          <Suspense fallback={null}>
            <AdaptiveQuality
              enabled={fixedDpr === undefined}
              onDprChange={setAdaptiveDpr}
            />
            <Physics
              paused={previewOpen}
              gravity={[0, 0, 0]}
              timeStep={PHYSICS_STEP}
              interpolate
              updatePriority={-1}
            >
              {mode === "room" ? (
                <RoomScene />
              ) : mode === "village" ? (
                <VillageScene />
              ) : (
                <AdventureScene />
              )}
              <Ready mode={mode} revision={revision} />
            </Physics>
          </Suspense>
        </Canvas>
      </SceneBoundary>
      {!ready && !error && <Loader />}
      {error && (
        <div className="scene-failure" role="alert">
          <h2>Kitty needs a moment.</h2>
          <p>
            The 3D world couldn’t load. Try refreshing, or open the classic
            version.
          </p>
          <button onClick={() => location.reload()}>Try again</button>
          {plush && (
            <button onClick={() => useGameStore.getState().setPlush("classic")}>
              Use original Kitty
            </button>
          )}
          <a href={assetUrl("classic/")}>Open classic version</a>
        </div>
      )}
    </div>
  );
}
