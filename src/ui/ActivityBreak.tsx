import type { ActivityBreak, RoomRound } from "../../shared/activity-break.mjs";
import { useVisitsStore, visitPartnerName } from "../game/visits";

export function BreakButton({ pause, online, onPress }: {
  pause?: ActivityBreak | null; online: boolean; onPress(): void;
}) {
  const role = useVisitsStore((s) => s.role);
  const partner = useVisitsStore((s) => s.players.find((p) => p.id !== s.role));
  if (!role) return null;
  const friend = partner ? visitPartnerName(partner) : role === "host" ? "Melody" : "Nancy";
  return <>
    {pause && <p role="status">{!online ? `Waiting for ${friend} to reconnect.` :
      pause.ready[role] ? `Waiting for ${friend} to be ready.` :
      pause.ready[role === "host" ? "guest" : "host"] ? `${friend} is ready when you are.` :
      pause.by === role ? "Taking a break. Tap Ready when you’re back." : `${friend} needs a minute.`}</p>}
    <button type="button" className={pause ? "primary" : undefined} disabled={!online || !!pause?.ready[role]}
      onClick={onPress}>{pause ? "Ready to continue" : "I need a minute"}</button>
  </>;
}

export function RoomBreakButton({ kind, round }: RoomRound) {
  const supportsBreak = useVisitsStore((s) => s.activityBreakAvailable);
  const pause = useVisitsStore((s) => s.activityBreak?.kind === kind ? s.activityBreak : null);
  const online = useVisitsStore((s) => s.status === "online" && s.players.filter((p) => p.connected).length === 2);
  if (!supportsBreak) return null;
  return <BreakButton pause={pause} online={online}
    onPress={() => useVisitsStore.getState().activityBreakAction({ kind, round }, pause ? "ready" : "request")} />;
}
