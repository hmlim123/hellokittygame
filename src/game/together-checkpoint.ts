import { create } from "zustand";
import type { useVisitsStore } from "./visits";

type Visit = Pick<ReturnType<typeof useVisitsStore.getState>, "server" | "roomId" | "role">;
type Activity = "picnic" | "cafe" | "album" | "outing";
type Checkpoint = { scope: string; kind: Activity; outingId?: string };

const key = "kitty-together-checkpoint-v1";
const scope = (visit: Visit) => visit.roomId && visit.role
  ? JSON.stringify([visit.server, visit.roomId, visit.role])
  : null;

function restore(): Checkpoint | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || "null");
    if (typeof saved?.scope === "string" && ["picnic", "cafe", "album", "outing"].includes(saved.kind))
      return saved;
  } catch {
    // The activity remains available through the picker without session storage.
  }
  return null;
}

const useCheckpoint = create<{ saved: Checkpoint | null }>(() => ({ saved: restore() }));

export function savedOutingId(visit: Visit) {
  const saved = useCheckpoint.getState().saved;
  return saved?.scope === scope(visit) && saved.kind === "outing" && typeof saved.outingId === "string"
    ? saved.outingId : null;
}

export function useTogetherCheckpoint(visit: Visit) {
  const saved = useCheckpoint((s) => s.saved);
  return saved && saved.scope === scope(visit) ? saved.kind : null;
}

export function currentTogetherCheckpoint(visit: Visit) {
  const saved = useCheckpoint.getState().saved;
  return saved && saved.scope === scope(visit) ? saved.kind : null;
}

export function rememberTogetherActivity(visit: Visit, kind: Activity, outingId?: string) {
  const id = scope(visit);
  if (!id) return;
  const saved = { scope: id, kind, outingId };
  useCheckpoint.setState({ saved });
  try { sessionStorage.setItem(key, JSON.stringify(saved)); } catch {}
}

export function clearTogetherActivity(visit: Visit, kind: Activity) {
  const saved = useCheckpoint.getState().saved;
  if (saved?.scope !== scope(visit) || saved?.kind !== kind) return;
  useCheckpoint.setState({ saved: null });
  try { sessionStorage.removeItem(key); } catch {}
}
