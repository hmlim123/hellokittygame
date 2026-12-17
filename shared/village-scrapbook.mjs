import { DELIVERY_ROUTES, EVENT_PLACES, FESTIVALS, deliveryElapsed, festivalPhotoPlace, gardenRecipeName } from "./village-events.mjs";
import { CAFE_ENDINGS, CAFE_MENU_RECIPES } from "./cafe-menu.mjs";
import { validOutingPhoto } from "./picnic-outing.mjs";
import { CAFE_AWNING } from "./bake-carry.mjs";

const awning = { ...CAFE_AWNING, label: "Café awning" };
export const PIP_REPLY_SPOT = { x: 4.3, z: 3.82, label: "Pip’s garden bench" };

export function pipLeftAReply(plate, roomId) {
  if (!plate || !roomId) return false;
  if (plate.visit) return roomId !== plate.visit;
  return !plate.id?.startsWith(`cafe-${roomId}-`);
}

export function memoryPlace(memory) {
  if (memory.place) return memory.place;
  if (memory.kind === "festival") return EVENT_PLACES.lights;
  return EVENT_PLACES.picnic;
}

const CAPACITY = 60;

function festivalMemory(festival) {
  if (!festival || !Object.hasOwn(FESTIVALS, festival.theme) || !validOutingPhoto(festival.image)) return null;
  return {
    id: `festival-${festival.number}`, kind: "festival", title: FESTIVALS[festival.theme].title,
    at: festival.at, summary: "Festival group photo", image: festival.image, place: festivalPhotoPlace(festival),
  };
}

function harvestMemory(harvest, at) {
  if (harvest?.stage !== "done") return null;
  const pastry = gardenRecipeName(harvest, "berries"), drink = gardenRecipeName(harvest, "herbs");
  if (!pastry || !drink) return null;
  return {
    id: `harvest-${harvest.number}`, kind: "harvest", at, title: "Garden-to-table picnic",
    summary: `${pastry} / ${drink}`, place: EVENT_PLACES.picnic,
  };
}

function routeMemory(route) {
  if (route?.stage !== "done" || !DELIVERY_ROUTES[route.variant]) return null;
  const seconds = Math.ceil(deliveryElapsed(route, route.finished) / 1000);
  return {
    id: `route-${route.number}`, kind: "route", at: route.finished, title: DELIVERY_ROUTES[route.variant].name,
    summary: `${route.mode === "timed" ? "Timed" : "Relaxed"} delivery · ${seconds}s`, place: DELIVERY_ROUTES[route.variant].stops.at(-1),
  };
}

export function villageMemories(state, harvestAt = null) {
  const entries = new Map((state.scrapbook ?? []).map((entry) => [entry.id, entry]));
  for (const entry of [festivalMemory(state.lastFestival), harvestMemory(state.harvest, harvestAt), routeMemory(state.route)]) {
    if (entry && !entries.has(entry.id)) entries.set(entry.id, entry);
  }
  const sorted = [...entries.values()].sort((a, b) => (b.at ?? 0) - (a.at ?? 0) || b.id.localeCompare(a.id));
  const pinned = entries.get(state.corner?.memory);
  const recent = sorted.slice(0, CAPACITY);
  if (pinned && !recent.includes(pinned)) return [...recent.slice(0, -1), pinned];
  return recent;
}

export function saveCafeMemory(state, roomId, round, now) {
  const { menu } = round;
  if (round.phase !== "done" || !CAFE_MENU_RECIPES[menu?.recipe] || !CAFE_ENDINGS[menu.ending]) return state;
  const id = `cafe-${roomId}-${round.round}`;
  const before = villageMemories(state);
  if (before.some((entry) => entry.id === id)) return state;
  const recipe = CAFE_MENU_RECIPES[menu.recipe];
  const record = { id, kind: "cafe", title: recipe.name, at: now,
    summary: `${menu.batch === "sundae" ? "Cookie crumble sundaes" : recipe.name} · ${menu.tea}`,
    recipe: menu.recipe, tea: menu.tea, ending: menu.ending, place: round.shelter?.underCover ? awning : EVENT_PLACES.picnic,
  };
  return {
    ...state, revision: state.revision + 1,
    scrapbook: villageMemories({ ...state, scrapbook: [record, ...before] }),
    ...(menu.ending === "pip" ? { pipPlate: { id, visit: roomId, recipe: menu.recipe, icing: round.icing ?? recipe.icing, sundae: menu.batch === "sundae" } } : {}),
  };
}

export function eatSavedCafeCookie(state, id) {
  const entries = villageMemories(state);
  const existing = entries.find((entry) => entry.id === id && entry.kind === "cafe" && entry.ending === "take");
  if (!existing || existing.eaten) return state;
  return { ...state, revision: state.revision + 1,
    scrapbook: entries.map((entry) => entry === existing ? { ...entry, eaten: true } : entry) };
}

export function villageMemoryPhoto(state, id) {
  const memory = villageMemories(state).find((entry) => entry.id === id);
  return validOutingPhoto(memory?.image) ? memory.image : null;
}

export function villageScrapbookView(state) {
  const entries = villageMemories(state);
  return {
    memories: entries.map(({ image, ...entry }) => ({ ...entry, place: memoryPlace(entry), hasImage: !!image })),
    pinnedMemory: entries.find((entry) => entry.id === state.corner.memory) ?? null,
  };
}

export function recordVillageMemories(before, after, now) {
  // Pull in the last completion from older saves before a new round replaces it.
  const previous = villageMemories(before);
  return {
    ...after,
    scrapbook: villageMemories({ ...after, scrapbook: previous }, now),
  };
}
