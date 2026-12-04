import { useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "./activity-dock.css";

export function ActivitySheet({ children }: { children: ReactNode }) {
  return <div className="activity-detail-sheet" aria-label="Activity details" role="region" tabIndex={0}>
    {children}
  </div>;
}

export function ActivityDock({ children, cue }: { children?: ReactNode; cue?: string }) {
  return <div className="activity-dock" role="group" aria-label="Current activity action">
    {cue && <p role="status">{cue}</p>}
    {children}
  </div>;
}

export function StageCaption({ children, signal }: { children?: ReactNode; signal?: boolean }) {
  const [stage, setStage] = useState<Element | null>(null);
  useLayoutEffect(() => {
    setStage(document.querySelector(".scene-container"));
  }, []);
  return stage && children ? createPortal(
    <p className="activity-stage-caption" role="status" data-signal={signal || undefined}>{children}</p>, stage,
  ) : null;
}

export function PhotoCrew({ host, guest }: { host: string; guest: string }) {
  return <div className="photo-crew-ready" role="status">
    <strong data-ready={host === "Ready"}>Nancy · {host}</strong>
    <strong data-ready={guest === "Ready"}>Melody · {guest}</strong>
  </div>;
}
