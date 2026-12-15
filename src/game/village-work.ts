import { useEffect, useState } from "react";
import { visitTime } from "./visit-clock";
import { useVisitsStore } from "./visits";

export type VillageWorkKind = "mix" | "oven" | "tray" | "icing" | "pull" | "serve" | "food" | "flowers";
export const WORK_HANDOFF_MS = 1080;
export const WORK_CAPTION_MS = 18_000;

export const ICING_COLORS: Record<string, string> = {
  rose: "#d989a9", lemon: "#f5d982", lavender: "#b598d9",
};

export type VillageWork = { kind: VillageWorkKind; at: number };

const captions: Record<VillageWorkKind, string> = {
  mix: "added to the mixing bowl.",
  oven: "put the cookies in the oven.",
  tray: "got the cooling tray ready.",
  icing: "chose the icing.",
  pull: "lifted the cookies out.",
  serve: "poured the tea.",
  food: "set out the picnic food.",
  flowers: "set the flowers on the picnic table.",
};

export function useWorkCaption(work: VillageWork | null | undefined, name: string, detail?: string, duration = 3600) {
  const offset = useVisitsStore((s) => s.clockOffset);
  const [expired, setExpired] = useState<VillageWork | null>(null);
  useEffect(() => {
    if (!work) return;
    const remaining = duration - (visitTime() + useVisitsStore.getState().clockOffset - work.at);
    const timer = setTimeout(() => setExpired(work), Math.max(0, remaining));
    return () => clearTimeout(timer);
  }, [work?.at, work?.kind, duration]);
  if (!work || (expired?.at === work.at && expired.kind === work.kind) || visitTime() + offset - work.at >= duration) return "";
  return detail || `${name} ${captions[work.kind]}`;
}
