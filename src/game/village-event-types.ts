import type { CROPS, FESTIVALS, FESTIVAL_LIGHTS, FESTIVAL_SIGNS, GARDEN_RECIPES, PLANTING_BEDS, PLANTING_CARD } from "../../shared/village-events.mjs";

import type { ActivityBreak } from "../../shared/activity-break.mjs";

export type EventSeat = "host" | "guest";
type Pair = Record<EventSeat, boolean>;
export type EventPoint = { x: number; z: number; label: string };
export type FestivalTheme = keyof typeof FESTIVALS;
export type Festival = {
  number: number;
  theme: FestivalTheme;
  cook: EventSeat;
  stage: "setup" | "order" | "toast" | "photo" | "done";
  menu: { food: string; drink: string } | null;
  decor: { style: keyof typeof FESTIVAL_SIGNS; light: keyof typeof FESTIVAL_LIGHTS; sign: string } | null;
  served: number;
  clue: string | null;
  clueShared: boolean;
  packed: boolean;
  correction: "food" | "drink" | "both" | null;
  returning?: boolean;
  reaction?: string;
  toast: Pair;
  ready: Pair;
  photoAt: number | null;
  photoSite: "cafe" | "garden" | null;
};
export type Harvest = {
  number: number;
  berriesBy: EventSeat;
  stage: "grow" | "cook" | "serve" | "done";
  crops: { berries: keyof typeof CROPS.berries | null; herbs: keyof typeof CROPS.herbs | null };
  watered: Pair;
  harvested: Pair;
  ripeAt: Record<EventSeat, number | null>;
  recipes: { berries: keyof typeof GARDEN_RECIPES.berries | null; herbs: keyof typeof GARDEN_RECIPES.herbs | null };
  served: Pair;
  plan?: { reader: EventSeat; intent: keyof typeof PLANTING_CARD | null; bed: keyof typeof PLANTING_BEDS | null };
  tasted?: Pair;
};
export type DeliveryRoute = {
  number: number;
  variant: number;
  mode: "relaxed" | "timed";
  guide: EventSeat;
  stage: "pickup" | "carry" | "unpack" | "done";
  stop: number;
  waypoint: EventPoint | null;
  started: number | null;
  break?: ActivityBreak | null;
  breakTime?: number;
  finished: number | null;
  unpacked: Pair;
  best: Record<number, number | undefined>;
  map: { name: string; closed: { x: number; z: number; w: number; d: number }; start: EventPoint; stops: EventPoint[]; map: EventPoint[]; next: EventPoint | null } | null;
};
export type EventWork = { kind: "tray" | "lantern" | "water" | "basket" | "cup"; at: number; action?: string };
export type VillageEvents = {
  festival: Festival | null;
  harvest: Harvest | null;
  route: DeliveryRoute | null;
  lastFestival: { theme: FestivalTheme; number: number; at: number; image: string } | null;
  eventWork: Partial<Record<EventSeat, EventWork>>;
};
