import { atRainSeat, sameExtraVisit } from "../../shared/village-visit-extras.mjs";
import { useVillageMotion } from "./village-motion";
import { useVillageProjects } from "./village-projects";
import { useVisitsStore } from "./visits";

export function useVisitRainSeat() {
  const visit = useVisitsStore((s) => s.roomId);
  const seat = useVillageProjects((s) => s.view?.extras?.rainSeat);
  return sameExtraVisit(seat, visit) ? seat : null;
}

export function useWindowSeatRain() {
  const seat = useVisitRainSeat();
  const role = useVisitsStore((s) => s.role);
  const here = useVillageMotion((s) => !!role && atRainSeat({ ...s.position, area: "village" }, role));
  const partnerHere = useVisitsStore((s) => s.players.some((actor) => actor.id !== s.role && actor.connected && atRainSeat(actor, actor.id)));
  return !!(seat?.rainAt && seat.seated.host && seat.seated.guest && here && partnerHere);
}
