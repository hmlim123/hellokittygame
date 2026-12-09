import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "./activity-dock.css";

export function ActivitySheet({ children }: { children: ReactNode }) {
  const id = useId();
  const frame = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
  const swipeStart = useRef<number | null>(null);
  const [anchor, setAnchor] = useState<{ left: number; width: number; bottom: number } | null>(null);
  useEffect(() => {
    if (!anchor) return;
    const close = () => setAnchor(null);
    const viewport = window.visualViewport;
    window.addEventListener("resize", close);
    viewport?.addEventListener("resize", close);
    return () => {
      window.removeEventListener("resize", close);
      viewport?.removeEventListener("resize", close);
    };
  }, [anchor]);

  function toggle() {
    if (anchor) { setAnchor(null); return; }
    const rect = frame.current?.getBoundingClientRect();
    if (!rect) return;
    setAnchor({ left: rect.left, width: rect.width, bottom: Math.max(8, window.innerHeight - rect.bottom) });
  }

  return <div className="activity-sheet-frame" ref={frame}>
    <div className="activity-sheet-panel" data-expanded={!!anchor} style={anchor ?? undefined}
      onKeyDown={(event) => {
        if (anchor && event.key === "Escape") {
          event.stopPropagation();
          setAnchor(null);
          handle.current?.focus();
        }
      }}>
      <button type="button" ref={handle} className="activity-sheet-toggle" aria-label={anchor ? "Close details" : "Activity details"}
        aria-expanded={!!anchor} aria-controls={id}
        onTouchStart={(event) => { swipeStart.current = event.touches[0]?.clientY ?? null; }}
        onTouchEnd={(event) => {
          const start = swipeStart.current;
          swipeStart.current = null;
          const end = event.changedTouches[0]?.clientY;
          if (start !== null && end !== undefined && (anchor ? end - start > 28 : start - end > 28)) {
            event.preventDefault();
            toggle();
          }
        }}
        onClick={toggle}>{anchor ? "Close details" : "Activity details"}</button>
      <div className="activity-detail-sheet" id={id} aria-label="Activity details" role="region" tabIndex={0}>
        {children}
      </div>
    </div>
  </div>;
}

export function ActivityProgress({ value, total, label }: { value: number; total: number; label: string }) {
  return <progress className="activity-progress" value={value} max={total} aria-label={label} />;
}

export function ActivityDock({ children, cue, progress }: {
  children?: ReactNode; cue?: string; progress?: { value: number; total: number; label: string };
}) {
  return <div className="activity-dock" role="group" aria-label="Current activity action">
    {progress && <ActivityProgress {...progress} />}
    {cue && <p role="status">{cue}</p>}
    {children}
  </div>;
}

export function StageCaption({ children, signal, work }: { children?: ReactNode; signal?: boolean; work?: boolean }) {
  const [stage, setStage] = useState<Element | null>(null);
  useLayoutEffect(() => {
    setStage(document.querySelector(".scene-container"));
  }, []);
  return stage && children ? createPortal(
    <p className="activity-stage-caption" role="status" data-signal={signal || undefined} data-work={work || undefined}>{children}</p>, stage,
  ) : null;
}

export function PhotoCrew({ host, guest }: { host: string; guest: string }) {
  return <div className="photo-crew-ready" role="status">
    <strong data-ready={host === "Ready"}>Nancy · {host}</strong>
    <strong data-ready={guest === "Ready"}>Melody · {guest}</strong>
  </div>;
}
