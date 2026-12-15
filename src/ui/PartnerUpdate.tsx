import { useEffect, useState } from "react";
import { isBakeActive } from "../../shared/bake-carry.mjs";
import { isHideDashActive } from "../../shared/hide-dash.mjs";
import { visitTime } from "../game/visit-clock";
import { useVillageProjects } from "../game/village-projects";
import { WORK_CAPTION_MS } from "../game/village-work";
import { useVisitsStore, visitPartnerName } from "../game/visits";

const picnicCaptions = ["laid the picnic cloth.", "brought cookies for the picnic.", "poured the tea."];
const eventCaptions: Record<string, string> = {
  "festival-menu": "set out the festival menu.",
  "festival-decor": "lit the festival lanterns.",
  "festival-pack": "packed the guest’s order.",
  "festival-serve": "served the festival guest.",
  "festival-toast": "raised their festival cup.",
  "harvest-water": "watered their garden bed.",
  "harvest-pick": "picked their crop.",
  "harvest-cook": "made their part of the picnic menu.",
  "harvest-serve": "served their part of the garden picnic.",
  "route-pickup": "picked up the delivery basket.",
  "route-unpack": "unpacked their part of the delivery.",
};

export function PartnerUpdate() {
  const partner = useVisitsStore((s) => s.status === "online" && !isBakeActive(s.bakeCarry) &&
    !isHideDashActive(s.hideDash) ? s.players.find((p) => p.id !== s.role) : undefined);
  const peer = partner?.id;
  const picnic = useVisitsStore((s) => peer ? s.picnicWork[peer] : null);
  const event = useVillageProjects((s) => peer ? s.view?.eventWork[peer] : null);
  const harvest = useVillageProjects((s) => s.view?.harvest);
  const offset = useVisitsStore((s) => s.clockOffset);
  const [expired, setExpired] = useState(0);
  const projectLine = event?.action === "harvest-serve" && harvest && harvest.berriesBy !== peer
    ? "poured the garden tea." : event?.action ? eventCaptions[event.action] : null;
  const useProject = projectLine && event && event.at > (picnic?.at ?? 0);
  const at = useProject ? event!.at : picnic?.at ?? 0;
  const message = useProject ? projectLine : picnicCaptions[picnic?.slot ?? -1];
  useEffect(() => {
    if (!at) return;
    const timer = setTimeout(() => setExpired(at), Math.max(0, at + WORK_CAPTION_MS - visitTime() - offset));
    return () => clearTimeout(timer);
  }, [at, offset]);
  return <div className="visit-partner-update" role="status">
    {partner && message && at !== expired && visitTime() + offset < at + WORK_CAPTION_MS
      ? <span>{visitPartnerName(partner)} {message}</span> : null}
  </div>;
}
