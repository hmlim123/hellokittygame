import { useVillageMotion } from "./village-motion";
import type { CAFE_ENDINGS, CAFE_MENU_RECIPES } from "../../shared/cafe-menu.mjs";
import type { EventPoint, VillageEvents } from "./village-event-types";
import { routeObstacle } from "../../shared/village-events.mjs";
import { villageWalkable } from "../../shared/village-world.mjs";
import { create } from "zustand";
import type { CORNER_ITEMS, CORNER_SITES, DRINKS, GIFT_COOKIES, PASTRIES, WINDOW_LIGHTS, WRAPS } from "../../shared/village-projects.mjs";
import type { OUTING_SPOTS } from "../../shared/picnic-outing.mjs";
import { accountSession, useAccounts } from "./accounts";
import { useVisitsStore } from "./visits";
import type { BOOK_STAMPS, RAIN_BLANKETS, RAIN_DRINKS, RHYTHMS } from "../../shared/village-visit-extras.mjs";

export type Project = "corner" | "mail" | "market" | "window" | "festival" | "harvest" | "route" | "scrapbook" | "tune" | "button" | "rain-seat";
export type Seat = "host" | "guest";
export type GuestbookStamp = keyof typeof BOOK_STAMPS;
export type GuestbookEntry = { visit: string; role: Seat; at: number; stamp: GuestbookStamp; line: string };
export type RainSeat = {
  visit: string; rainAt: number; blanket: keyof typeof RAIN_BLANKETS;
  drinks: Record<Seat, keyof typeof RAIN_DRINKS | null>; seated: Record<Seat, boolean>;
};
export type VisitExtras = {
  tune: { visit: string; rhythms: Record<Seat, keyof typeof RHYTHMS | null>; playAt: number } | null;
  buttonHunt: { visit: string; number: number; stage: "find" | "return" | "done"; finder: Seat; picture: string | null; clue: string | null } | null;
  rainSeat: RainSeat | null;
  guestbook: GuestbookEntry[];
  buttonStamp: boolean;
};
type CornerItem = keyof typeof CORNER_ITEMS;
export type CornerSite = keyof typeof CORNER_SITES;
export type Placement = "left" | "middle" | "right";
export type Pastry = keyof typeof PASTRIES;
export type Drink = keyof typeof DRINKS;
export type Light = keyof typeof WINDOW_LIGHTS;
export type Wrap = keyof typeof WRAPS;
export type Cookie = keyof typeof GIFT_COOKIES;
export type Parcel = { id: string; cookie: Cookie; wrap: Wrap; note: string; sentAt: number; openedAt?: number };
export type WindowDisplay = { number: number; baker: Seat; pastries: (Pastry | null)[]; light: Light | null; sign: string };
type Order = {
  number: number; talker: Seat; asked: boolean[]; pinned: boolean; visitor: string; returning?: boolean;
  stage: "ask" | "pack" | "serve"; clues: (string | null)[]; correction: "food" | "drink" | "both" | null;
  basket: { food: Pastry; drink: Drink } | null;
};
type CafeRecipe = keyof typeof CAFE_MENU_RECIPES;
export type ScrapbookMemory = {
  id: string; kind: "festival" | "harvest" | "route" | "cafe"; title: string; summary: string;
  at: number | null; hasImage: boolean; place?: EventPoint; recipe?: CafeRecipe; tea?: string;
  ending?: keyof typeof CAFE_ENDINGS; eaten?: boolean;
};
export type ProjectsView = VillageEvents & {
  extras?: VisitExtras;
  memories?: ScrapbookMemory[];
  pipPlate?: { id?: string; visit?: string; recipe: CafeRecipe; icing?: string; sundae: boolean } | null;
  pinnedMemory?: (Omit<ScrapbookMemory, "hasImage"> & { image?: string }) | null;
  revision: number;
  corner: {
    site: CornerSite | null;
    items: Record<CornerItem, { value: string; position: Placement } | null>;
    photo: string | null; photoPosition: Placement; image: string | null;
  };
  photos: { id: string; at: number; spot: keyof typeof OUTING_SPOTS }[];
  mailbox: { inbox: Parcel | null; opened: Parcel | null; outgoing: "opened" | "delivered" | null; outgoingWrap: Wrap | null };
  market: { served: number; last: string | null; nextTalker: Seat | null; order: Order | null };
  window: { draft: WindowDisplay | null; display: WindowDisplay | null };
};
export type ProjectAction = { action: string } & Record<string, string | number | null>;

interface ProjectsUI {
  view: ProjectsView | null;
  unavailable: boolean;
  active: Project | null;
  inside: boolean;
  bookOpen: boolean;
  route: { x: number; z: number; label: string; walkedAt?: number } | null;
  sending: boolean;
  error: string;
  open(project: Project | null): void;
  refresh(): Promise<void>;
  save(action: ProjectAction): Promise<boolean>;
}

async function requestProjects(input?: ProjectAction) {
  const current = useAccounts.getState().session;
  const session = current && accountSession(current.server);
  if (!session) throw Error("Sign in to open your village projects.");
  const response = await fetch(session.server + "/village-projects", {
    method: input ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + session.token,
      ...(input && { "Content-Type": "application/json" }),
    },
    ...(input && { body: JSON.stringify({ ...input, roomId: useVisitsStore.getState().roomId }) }),
    signal: AbortSignal.timeout(12000),
    credentials: "omit",
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || !Number.isInteger(data.revision))
    throw Object.assign(Error(data?.error || "The village projects couldn’t load. Try again."), { status: response.status });
  return { data: data as ProjectsView, token: session.token };
}

function accept(data: ProjectsView, token: string) {
  if (useAccounts.getState().session?.token !== token) return;
  const previous = useVillageProjects.getState().view;
  if (previous && previous.revision > data.revision) return;
  useVillageProjects.setState({ view: data, unavailable: false });
  if (data.route?.break && previous?.route?.break?.at !== data.route.break.at && deliveryPaused())
    useVillageMotion.getState().stop();
}

export const useVillageProjects = create<ProjectsUI>((set, get) => ({
  view: null,
  unavailable: false,
  active: null,
  inside: false,
  bookOpen: false,
  route: null,
  sending: false,
  error: "",
  open(active) {
    set({ active, inside: false, route: null, error: "" });
    if (active) void get().refresh();
  },
  async refresh() {
    const token = useAccounts.getState().session?.token;
    if (!token) return;
    try {
      const result = await requestProjects();
      accept(result.data, result.token);
    } catch (error) {
      if (useAccounts.getState().session?.token !== token) return;
      const unavailable = error instanceof Error && "status" in error && error.status === 404;
      set({ unavailable, ...(!unavailable && !get().view ? { error: "Couldn’t reach your village projects. Try again." } : {}) });
    }
  },
  async save(input) {
    const token = useAccounts.getState().session?.token;
    if (!token || get().sending) return false;
    set({ sending: true, error: "" });
    try {
      const result = await requestProjects(input);
      accept(result.data, result.token);
      return useAccounts.getState().session?.token === token;
    } catch (error) {
      if (useAccounts.getState().session?.token === token)
        set({ error: error instanceof Error ? error.message : "That change couldn’t be saved. Try again." });
      return false;
    } finally {
      if (useAccounts.getState().session?.token === token) set({ sending: false });
    }
  },
}));

useAccounts.subscribe((next, prior) => {
  if (next.session?.token !== prior.session?.token)
    useVillageProjects.setState({ view: null, unavailable: false, active: null, inside: false, bookOpen: false, route: null, sending: false, error: "" });
});

export function deliveryWalkableFor(role: Seat | null, x: number, z: number) {
  if (!villageWalkable(x, z)) return false;
  const route = useVillageProjects.getState().view?.route;
  const puddle = role && route && role !== route.guide ? routeObstacle(route) : null;
  return !puddle || Math.abs(x - puddle.x) > puddle.w / 2 + 0.22 || Math.abs(z - puddle.z) > puddle.d / 2 + 0.22;
}

export function deliveryPaused() {
  const role = useVisitsStore.getState().role;
  const route = useVillageProjects.getState().view?.route;
  return !!role && !!route?.break && role !== route.guide;
}

export function deliveryWalkable(x: number, z: number) {
  return deliveryWalkableFor(useVisitsStore.getState().role, x, z);
}


export async function loadMemoryPhoto(id: string, signal: AbortSignal) {
  const current = useAccounts.getState().session;
  const session = current && accountSession(current.server);
  if (!session) throw Error("Sign in to see your festival photos.");
  const response = await fetch(session.server + "/village-projects?memory=" + encodeURIComponent(id), {
    headers: { Authorization: "Bearer " + session.token }, signal, credentials: "omit",
  });
  if (!response.ok) throw Error("This photo couldn’t load.");
  const data = await response.json();
  return typeof data.image === "string" ? data.image : null;
}
