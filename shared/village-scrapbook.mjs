import { CROPS, DELIVERY_ROUTES, FESTIVALS, GARDEN_RECIPES, deliveryElapsed } from "./village-events.mjs";
import { CAFE_ENDINGS, CAFE_MENU_RECIPES } from "./cafe-menu.mjs";
import { validOutingPhoto } from "./picnic-outing.mjs";

const CAPACITY = 60;

function festivalMemory(festival) {
  if (!festival || !Object.hasOwn(FESTIVALS, festival.theme) || !validOutingPhoto(festival.image)) return null;
  return {
    id: `festival-${festival.number}`, kind: "festival", title: FESTIVALS[festival.theme].title,
    at: festival.at, summary: "Festival group photo", image: festival.image,
  };
}

function harvestMemory(harvest, at) {
  if (harvest?.stage !== "done") return null;
  const fruit = CROPS.berries[harvest.crops.berries], herb = CROPS.herbs[harvest.crops.herbs];
  const pastry = GARDEN_RECIPES.berries[harvest.recipes.berries], drink = GARDEN_RECIPES.herbs[harvest.recipes.herbs];
  if (!fruit || !herb || !pastry || !drink) return null;
  return {
    id: `harvest-${harvest.number}`, kind: "harvest", at, title: "Garden-to-table picnic",
    summary: `${fruit} · ${pastry} / ${herb} · ${drink}`,
  };
}

function routeMemory(route) {
  if (route?.stage !== "done" || !DELIVERY_ROUTES[route.variant]) return null;
  const seconds = Math.ceil(deliveryElapsed(route, route.finished) / 1000);
  return {
    id: `route-${route.number}`, kind: "route", at: route.finished, title: DELIVERY_ROUTES[route.variant].name,
    summary: `${route.mode === "timed" ? "Timed" : "Relaxed"} delivery · ${seconds}s`,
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
    recipe: menu.recipe, tea: menu.tea, ending: menu.ending,
  };
  return {
    ...state, revision: state.revision + 1,
    scrapbook: villageMemories({ ...state, scrapbook: [record, ...before] }),
    ...(menu.ending === "pip" ? { pipPlate: { id, recipe: menu.recipe, sundae: menu.batch === "sundae" } } : {}),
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
    memories: entries.map(({ image, ...entry }) => ({ ...entry, hasImage: !!image })),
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
