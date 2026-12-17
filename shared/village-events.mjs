import { startActivityBreak } from "./activity-break.mjs";
import { CORNER_SITES, VILLAGE_PICNIC, inVillagePhotoRange } from "./village-world.mjs";
import { validOutingPhoto } from "./picnic-outing.mjs";

export const EVENT_PLACES = {
  kitchen: { label: "Café prep table", x: 6.12, z: -2.985 },
  stall: { label: "Festival stall at the market", x: 1.94, z: -7.47 },
  lights: { label: "Festival plaza", x: -2.05, z: 1.45 },
  garden: { label: "Pip’s garden", x: 6.1, z: 3.85 },
  picnic: { ...VILLAGE_PICNIC, label: "Picnic table" },
};
export const FESTIVALS = {
  lantern: {
    title: "Lantern tea party", color: "#ffcc88", sign: "Lantern tea tonight",
    foods: { tart: "Lemon tarts", bun: "Honey buns", blossom: "Lemon blossoms" }, drinks: { tea: "Mint tea", cocoa: "Warm cocoa" },
    guests: [
      { name: "Hazel", clue: "Something lemony and a warm mint drink, please.", food: "tart", drink: "tea" },
      { name: "Rue", clue: "A soft honey bun with something chocolatey, please.", food: "bun", drink: "cocoa" },
    ],
  },
  berry: {
    title: "Berry garden party", color: "#efa5bf", sign: "Berry garden party",
    foods: { cookie: "Berry cookies", tart: "Lemon tarts" }, drinks: { lemonade: "Iced lemonade", tea: "Mint tea" },
    guests: [
      { name: "Clover", clue: "Berries to nibble and a cold lemon drink, please.", food: "cookie", drink: "lemonade" },
      { name: "Fern", clue: "I’d like a tart with lemon and a warm mint drink.", food: "tart", drink: "tea" },
    ],
  },
};
export const FESTIVAL_SIGNS = { ribbon: "Ribbon sign", chalk: "Chalkboard sign" };
export const FESTIVAL_LIGHTS = { honey: "Honey gold", rose: "Rose pink", mint: "Mint green" };
export const CROPS = {
  berries: { strawberry: "Strawberries", blueberry: "Blueberries" },
  herbs: { mint: "Mint", chamomile: "Chamomile" },
};
export const GARDEN_RECIPES = {
  berries: { tart: "Berry tart", shortcake: "Berry shortcake", topping: "Berry-topped shortcake", shortbread: "Butter shortbread" },
  herbs: { hot: "Warm tea", iced: "Iced tea", house: "House tea" },
};
export const CROP_GROWTH = { strawberry: 16000, blueberry: 22000, mint: 13000, chamomile: 24000 };
export const PLANTING_CARD = {
  mint: { bed: "shade", surprise: "chamomile", kind: "herbs", label: "Mint for tea" },
  strawberry: { bed: "sun", surprise: "blueberry", kind: "berries", label: "Strawberries for topping" },
};
export const PLANTING_BEDS = { shade: "Shaded bed", sun: "Sunny bed" };
export function gardenRecipeName(harvest, kind) {
  const crop = CROPS[kind][harvest.crops[kind]];
  const recipe = GARDEN_RECIPES[kind][harvest.recipes[kind]];
  return crop && recipe ? `${crop} · ${recipe}` : recipe ?? "";
}
export function gardenFlavor(harvest) {
  const crop = harvest.crops.herbs ?? harvest.crops.berries;
  return { mint: "The tea tastes cool and minty.", chamomile: "The tea has a soft floral taste.",
    strawberry: "The strawberry topping tastes sweet and bright.", blueberry: "The blueberry topping tastes gently tart." }[crop] ?? "";
}
export function gardenCropName(harvest) {
  return CROPS.berries[harvest.crops.berries] ?? CROPS.herbs[harvest.crops.herbs] ?? "";
}
export function gardenWaterTurn(harvest, role) {
  return harvest?.stage === "grow" && !harvest.watered[role] &&
    (harvest.plan ? harvest.plan.reader !== role && !!harvest.plan.bed
      : !!harvest.crops[harvest.berriesBy === role ? "berries" : "herbs"]);
}
export const ROUTE_LIMIT = 85000;
export const DELIVERY_ROUTES = [
  {
    name: "Garden lane", closed: { x: 1.35, z: 3.9, w: 1.65, d: 1.2 },
    start: { label: "Momo’s café", x: 6.7, z: -2.9 },
    stops: [
      { label: "Garden gate", x: 6.1, z: 3.75 },
      { label: "Plaza lantern", x: -2.3, z: 1.65 },
      { ...EVENT_PLACES.picnic },
    ],
    map: [{ label: "Garden gate", x: 6.1, z: 3.75 }, { label: "Plaza lantern", x: -2.3, z: 1.65 }, { label: "Picnic table", x: -5.5, z: 4.2 }, { label: "Momo’s café", x: 6.7, z: -2.9 }],
  },
  {
    name: "Market lane", closed: { x: -1.95, z: -2.6, w: 1.8, d: 1.25 },
    start: { label: "Market stall", x: -0.45, z: -7.35 },
    stops: [
      { label: "Café stepping stones", x: 5.55, z: -2.4 },
      { label: "Plaza lantern", x: -2.3, z: 1.65 },
      { ...EVENT_PLACES.picnic },
    ],
    map: [{ label: "Café stepping stones", x: 5.55, z: -2.4 }, { label: "Plaza lantern", x: -2.3, z: 1.65 }, { label: "Picnic table", x: -5.5, z: 4.2 }, { label: "Market stall", x: -0.45, z: -7.35 }],
  },
];
export const EVENT_NAMES = { festival: "Village festival", harvest: "Garden-to-table picnic", route: "Two-player delivery route" };
const has = (dictionary, key) => typeof key === "string" && Object.hasOwn(dictionary, key);
const other = (role) => role === "host" ? "guest" : "host";
const flags = () => ({ host: false, guest: false });
const both = (f) => f.host && f.guest;
const online = (p) => p?.socket?.readyState === 1 && p.area === "village";
const close = (p, point) => online(p) && Math.hypot(p.x - point.x, p.z - point.z) <= 1.55;
const fail = (message) => { throw Object.assign(Error(message), { status: 409 }); };
function needPlace(room, role, point) {
  if (!close(room?.[role], point)) fail(`Walk to ${point.label} first.`);
}
function needPair(room) {
  if (!online(room?.host) || !online(room?.guest)) fail("Wait until you’re both in the village.");
}
const cleanSign = (value) => typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 36) : "";

function guestOrder(festival, guests) {
  const config = FESTIVALS[festival.theme];
  const guest = config.guests[festival.served];
  const favorite = guests?.[guest.name];
  if (favorite && has(config.foods, favorite.food) && has(config.drinks, favorite.drink))
    return { ...guest, ...favorite, returning: true, clue: `I remember your ${config.foods[favorite.food].toLowerCase()} with ${config.drinks[favorite.drink].toLowerCase()}. Could I have them again?` };
  const choices = festival.served === 0 ? festival.menu : {
    food: guest.food !== festival.menu.food ? guest.food : Object.keys(config.foods).find((key) => key !== festival.menu.food),
    drink: guest.drink !== festival.menu.drink ? guest.drink : Object.keys(config.drinks).find((key) => key !== festival.menu.drink),
  };
  if (choices.food === guest.food && choices.drink === guest.drink) return guest;
  const food = config.foods[choices.food].toLowerCase();
  const drink = config.drinks[choices.drink].toLowerCase();
  return { ...guest, ...choices, clue: `Could I have ${food} and ${drink}, please?` };
}

export function festivalPhotoPlace(festival) {
  const site = festival.photoSite && CORNER_SITES[festival.photoSite];
  return site ? { x: site.x, z: site.z + 1, label: "Together Corner" } : EVENT_PLACES.lights;
}

export function villageEventView(state, role) {
  const festival = state.festival ?? null;
  const route = state.route ?? null;
  const harvest = state.harvest ?? null;
  const r = route && DELIVERY_ROUTES[route.variant];
  return {
    festival: festival && festivalView(festival, role, state.festivalGuests),
    harvest,
    route: route && { ...route, map: role === route.guide && route.stage !== "done"
      ? { ...r, next: r.stops[route.stop] ?? null } : null },
    lastFestival: state.lastFestival ?? null,
    eventWork: state.eventWork ?? {},
  };
}

function festivalView(festival, role, guests) {
  const { pairing, ...view } = festival;
  const order = festival.stage === "order" ? guestOrder(festival, guests) : null;
  return { ...view, returning: order?.returning === true,
    clue: order && (role !== festival.cook || festival.clueShared) ? order.clue : null };
}

function festivalAction(current, input, role, room, now, corner, guests) {
  const action = input.action;
  if (action === "festival-start") {
    if (current && current.stage !== "done") fail("Finish the festival you already started.");
    needPair(room);
    if (!has(FESTIVALS, input.theme)) fail("Choose a festival theme.");
    return {
      number: (current?.number ?? 0) + 1, theme: input.theme, cook: role, stage: "setup",
      menu: null, decor: null, served: 0, clueShared: false, packed: false, correction: null,
      toast: flags(), ready: flags(), photoAt: null, photoSite: corner?.site ?? null,
    };
  }
  if (!current || input.number !== current.number) fail("Open the current festival to continue.");
  const { stage, cook, theme, photoAt, ready } = current;
  const chef = role === cook;
  const config = FESTIVALS[theme];
  if (action === "festival-swap" && stage === "setup" && !current.menu && !current.decor)
    return { ...current, cook: other(cook) };
  if (action === "festival-menu" && stage === "setup" && chef) {
    needPlace(room, role, EVENT_PLACES.kitchen);
    if (!has(config.foods, input.food) || !has(config.drinks, input.drink)) fail("Choose the festival special and a drink.");
    return { ...current, menu: { food: input.food, drink: input.drink } };
  }
  if (action === "festival-decor" && stage === "setup" && !chef) {
    needPlace(room, role, EVENT_PLACES.lights);
    const sign = cleanSign(input.sign);
    if (!has(FESTIVAL_SIGNS, input.style) || !has(FESTIVAL_LIGHTS, input.light) || !sign) fail("Pick lights and write a short festival sign.");
    return { ...current, decor: { style: input.style, light: input.light, sign } };
  }
  if (action === "festival-open" && stage === "setup" && current.decor && current.menu) {
    needPair(room);
    needPlace(room, role, EVENT_PLACES.stall);
    return { ...current, stage: "order" };
  }
  if (stage === "order" && input.order === current.served) {
    needPlace(room, role, EVENT_PLACES.stall);
    const guest = guestOrder(current, guests);
    if (action === "festival-share" && !chef && !current.packed) return { ...current, clueShared: true };
    if (action === "festival-pack" && chef && !current.packed &&
        has(config.foods, input.food) && has(config.drinks, input.drink)) {
      const food = input.food === guest.food, drink = input.drink === guest.drink;
      return { ...current, packed: food && drink, pairing: food && drink ? { food: input.food, drink: input.drink } : null,
        correction: food && drink ? null : food ? "drink" : drink ? "food" : "both" };
    }
    if (action === "festival-sample" && chef && guest.returning && !current.packed &&
        has(config.foods, input.food) && has(config.drinks, input.drink)) {
      return { ...current, packed: true, pairing: { food: input.food, drink: input.drink }, correction: null };
    }
    if (action === "festival-serve" && !chef && current.packed) {
      const served = current.served + 1;
      const food = current.pairing?.food ?? guest.food, drink = current.pairing?.drink ?? guest.drink;
      const matches = Number(food === guest.food) + Number(drink === guest.drink);
      const response = !guest.returning ? "I’ll remember this pairing!" : matches === 2 ? "Just as lovely as last time!"
        : matches === 1 ? "A new favorite. I’d order this again!" : "That was fun to try. I still have a soft spot for my usual.";
      return {
        ...current, served, stage: served === config.guests.length ? "toast" : "order",
        packed: false, pairing: null, clueShared: false, correction: null,
        reaction: `${guest.name}: “${response}”`,
      };
    }
  }
  if (stage === "toast" && action === "festival-toast") {
    needPlace(room, role, EVENT_PLACES.picnic);
    const toast = { ...current.toast, [role]: true };
    return { ...current, toast, stage: both(toast) ? "photo" : "toast" };
  }
  if (stage === "photo") {
    needPair(room);
    for (const seat of ["host", "guest"]) needPlace(room, seat, festivalPhotoPlace(current));
    if (!inVillagePhotoRange(room.host, room.guest)) fail("Stand closer together by the festival lights.");
    if (action === "festival-ready") {
      if (photoAt && now < photoAt + 12000) return current;
      const next = { ...(photoAt ? flags() : ready), [role]: true };
      return { ...current, ready: next, photoAt: both(next) ? now + 3500 : null };
    }
    if (action === "festival-upload" && photoAt && input.at === photoAt &&
        now >= photoAt - 200 && now < photoAt + 12000 && validOutingPhoto(input.image))
      return { ...current, stage: "done" };
  }
  if (stage === "done" && action === "festival-upload" && input.at === photoAt) return current;
  fail("Check your job and the current festival step.");
}

function harvestAction(current, input, role, room, now) {
  const action = input.action;
  if (action === "harvest-start") {
    needPair(room);
    if (current && current.stage !== "done") fail("Finish your garden picnic first.");
    if (current?.plan && !both(current.tasted ?? flags())) fail("Taste the picnic together before starting a new one.");
    return {
      number: (current?.number ?? 0) + 1, berriesBy: current ? other(current.berriesBy) : role,
      stage: "grow", crops: { berries: null, herbs: null }, watered: flags(), ripeAt: { host: null, guest: null },
      harvested: flags(), recipes: { berries: null, herbs: null }, served: flags(),
      ...(input.format === "paired" && { plan: { reader: current ? other(current.plan?.reader ?? current.berriesBy) : role,
        intent: null, bed: null }, tasted: flags() }),
    };
  }
  if (!current || input.number !== current.number) fail("Open the current garden picnic to continue.");
  const kind = role === current.berriesBy ? "berries" : "herbs";
  const { stage } = current;
  if (stage === "grow") {
    needPlace(room, role, EVENT_PLACES.garden);
    if (current.plan) return plantTogether(current, input, role, now);
    if (action === "harvest-plant" && !current.watered[role] && has(CROPS[kind], input.crop))
      return { ...current, crops: { ...current.crops, [kind]: input.crop } };
    if (action === "harvest-water" && current.crops[kind] && !current.watered[role]) {
      const watered = { ...current.watered, [role]: true };
      return { ...current, watered, ripeAt: { ...current.ripeAt, [role]: now + CROP_GROWTH[current.crops[kind]] } };
    }
    if (action === "harvest-pick" && current.ripeAt[role] && now >= current.ripeAt[role] && !current.harvested[role]) {
      const harvested = { ...current.harvested, [role]: true };
      return { ...current, harvested, stage: both(harvested) ? "cook" : "grow" };
    }
  }
  if (stage === "done" && current.plan && action === "harvest-taste" && !current.tasted?.[role]) {
    needPlace(room, role, EVENT_PLACES.picnic);
    return { ...current, tasted: { ...current.tasted, [role]: true } };
  }
  if (stage === "cook" && action === "harvest-cook" && has(GARDEN_RECIPES[kind], input.recipe)) {
    needPlace(room, role, EVENT_PLACES.kitchen);
    if (current.plan) {
      const expected = kind === "berries" ? current.crops.berries ? "topping" : "shortbread"
        : current.crops.herbs ? "hot" : "house";
      if (input.recipe !== expected || current.recipes[kind]) fail("Make your part of this garden menu.");
    } else if (["topping", "shortbread", "house"].includes(input.recipe)) fail("Choose a recipe for your crop.");
    const recipes = { ...current.recipes, [kind]: input.recipe };
    return { ...current, recipes, stage: recipes.berries && recipes.herbs ? "serve" : "cook" };
  }
  if (stage === "serve" && action === "harvest-serve") {
    needPlace(room, role, EVENT_PLACES.picnic);
    const served = { ...current.served, [role]: true };
    return { ...current, served, stage: both(served) ? "done" : "serve" };
  }
  fail("Check which ingredient or picnic job is ready.");
}

function plantTogether(current, input, role, now) {
  const { plan } = current;
  const reader = role === plan.reader;
  const planter = other(plan.reader);
  if (input.action === "harvest-plan" && reader && !plan.intent && has(PLANTING_CARD, input.crop))
    return { ...current, plan: { ...plan, intent: input.crop } };
  const card = PLANTING_CARD[plan.intent];
  if (input.action === "harvest-bed" && !reader && card && !plan.bed && has(PLANTING_BEDS, input.bed)) {
    const crop = input.bed === card.bed ? plan.intent : card.surprise;
    return { ...current, plan: { ...plan, bed: input.bed }, crops: { ...current.crops, [card.kind]: crop } };
  }
  if (input.action === "harvest-water" && gardenWaterTurn(current, role))
    return { ...current, watered: { ...current.watered, [role]: true },
      ripeAt: { ...current.ripeAt, [role]: now + CROP_GROWTH[current.crops[card.kind]] } };
  if (input.action === "harvest-pick" && reader && current.ripeAt[planter] && now >= current.ripeAt[planter])
    return { ...current, harvested: { host: true, guest: true }, stage: "cook" };
  fail("Check Pip’s planting card and whose turn it is.");
}

export function routeObstacle(route) {
  return route?.stage === "carry" ? DELIVERY_ROUTES[route.variant].closed : null;
}

export function deliveryElapsed(route, now) {
  if (route.started === null) return 0;
  return Math.max(0, (route.finished ?? route.break?.at ?? now) - route.started - (route.breakTime ?? 0));
}

function routeAction(current, input, role, room, now) {
  const action = input.action;
  if (action === "route-start") {
    needPair(room);
    if (current && current.stage !== "done") fail("Finish your delivery first.");
    if (!["relaxed", "timed"].includes(input.mode)) fail("Choose relaxed or timed delivery.");
    const number = (current?.number ?? 0) + 1;
    return {
      number, variant: (number - 1) % DELIVERY_ROUTES.length, mode: input.mode, guide: current ? other(current.guide) : role,
      stage: "pickup", stop: 0, waypoint: null, started: null, finished: null, unpacked: flags(),
      break: null, breakTime: 0,
      best: current?.best ?? {},
    };
  }
  if (!current || input.number !== current.number) fail("Open the current delivery to continue.");
  if (action === "route-break" && current.mode === "timed" && ["carry", "unpack"].includes(current.stage)) {
    needPair(room);
    if (!current.break) return { ...current, break: startActivityBreak(role, now) };
    return current;
  }
  if (action === "route-ready" && current.break && input.at === current.break.at) {
    needPair(room);
    if (current.break.ready[role]) return current;
    const ready = { ...current.break.ready, [role]: true };
    return both(ready)
      ? { ...current, break: null, breakTime: (current.breakTime ?? 0) + Math.max(0, now - current.break.at) }
      : { ...current, break: { ...current.break, ready } };
  }
  if (current.break) fail("Both players need to be ready before you continue the delivery.");
  const route = DELIVERY_ROUTES[current.variant];
  const guiding = role === current.guide;
  if (action === "route-pickup" && !guiding && current.stage === "pickup") {
    needPlace(room, role, route.start);
    return { ...current, stage: "carry", started: now };
  }
  if (current.stage === "carry" && input.stop === current.stop) {
    const waypoint = route.stops[current.stop];
    if (action === "route-guide" && guiding) {
      if (input.label !== waypoint.label) fail("That lane doesn’t match the route. Check the map around the puddle.");
      return { ...current, waypoint };
    }
    if (action === "route-arrive" && !guiding && current.waypoint) {
      needPlace(room, role, waypoint);
      const stop = current.stop + 1;
      return { ...current, stop, waypoint: null, stage: stop === route.stops.length ? "unpack" : "carry" };
    }
  }
  if (action === "route-unpack" && current.stage === "unpack") {
    needPlace(room, role, route.stops.at(-1));
    const unpacked = { ...current.unpacked, [role]: true };
    if (!both(unpacked)) return { ...current, unpacked };
    const elapsed = deliveryElapsed(current, now);
    const best = current.mode === "timed"
      ? { ...current.best, [current.variant]: Math.min(current.best[current.variant] ?? Infinity, elapsed) } : current.best;
    return { ...current, stage: "done", finished: now, unpacked, best };
  }
  fail("Check the map and whose turn it is.");
}

const visibleWork = {
  "festival-menu": "tray", "festival-decor": "lantern", "festival-pack": "tray", "festival-sample": "tray", "festival-serve": "tray", "festival-toast": "cup", "harvest-water": "water",
  "harvest-pick": "basket", "harvest-cook": "tray", "harvest-serve": "tray", "route-pickup": "basket", "route-unpack": "basket",
};
export function updateVillageEvent(state, role, input, { room, now }) {
  const kind = input.action.split("-")[0];
  if (!online(room?.[role])) fail("Join your private village together to continue.");
  const edit = { festival: festivalAction, harvest: harvestAction, route: routeAction }[kind];
  const current = state[kind];
  const next = edit(current, input, role, room, now, state.corner, state.festivalGuests);
  if (next === current) return state;
  const work = input.action === "festival-pack" && !next.packed ? null : visibleWork[input.action];
  const served = input.action === "festival-serve" ? guestOrder(current, state.festivalGuests) : null;
  const pairing = served && (current.pairing ?? { food: served.food, drink: served.drink });
  const remember = served && (!served.returning || pairing.food === served.food || pairing.drink === served.drink);
  return {
    ...state, [kind]: next, revision: state.revision + 1,
    ...(work ? { eventWork: { ...state.eventWork, [role]: { kind: work, at: now, action: input.action } } } : {}),
    ...(remember ? { festivalGuests: { ...state.festivalGuests, [served.name]: pairing } } : {}),
    ...(input.action === "festival-upload" ? {
      lastFestival: { theme: next.theme, number: next.number, at: now, image: input.image, photoSite: next.photoSite },
    } : {}),
  };
}

/** @returns {{project: "festival" | "harvest" | "route", label: string} | null} */
export function villageEventSuggestion(view) {
  if (!view) return null;
  if (view.festival && view.festival.stage !== "done")
    return { project: "festival", label: view.festival.stage === "setup" ? "Finish our festival setup" : "Resume our festival" };
  if (view.harvest?.stage === "done" && view.harvest.plan && !both(view.harvest.tasted ?? flags()))
    return { project: "harvest", label: "Taste our garden picnic" };
  if (view.harvest && view.harvest.stage !== "done")
    return { project: "harvest", label: Object.values(view.harvest.ripeAt).some(Boolean) && view.harvest.stage === "grow" ? "Check our garden crops" : "Continue our garden picnic" };
  if (view.route && view.route.stage !== "done") return { project: "route", label: "Resume our delivery" };
  return { project: "festival", label: "Plan a festival together" };
}
