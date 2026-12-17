import { CAFE_ENDINGS, CAFE_MENU_RECIPES, LEMON_WARM_MS, STARS_COOL_MS } from "./cafe-menu.mjs";
import { VILLAGE_PICNIC, villageWalkable } from "./village-world.mjs";

export const INGREDIENTS = ["Flour", "Butter", "Honey", "Lemon zest", "Cocoa", "Vanilla", "Berry jam", "Oats"];
export const COOKIES = ["Heart", "Star", "Flower"];
export const BAKING_ICINGS = { rose: "Rose icing", lemon: "Lemon icing", lavender: "Lavender icing" };
export const TEAS = ["Mint tea", "Berry tea", "Honey tea"];
export const GOLD_AT = 7600;
export const DARK_AT = 11500;
const HOST = "host", GUEST = "guest";
const ROLES = [HOST, GUEST];
const peer = (role) => role === HOST ? GUEST : HOST;
const both = (value) => ({ host: value, guest: value });
const clearWalk = { walk: both(false), walkAt: 0 };
const guideWalk = (now, delay = 380) => ({ walk: both(true), walkAt: now + delay, sampleAt: now, warmupUntil: now + 1450 });
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const orders = [
  {
    id: "garden", name: "Garden tea", parts: [["Flour", "Butter", "Lemon zest"], ["Honey", "Oats", "Vanilla"]],
    route: [{ name: "Plaza lane", x: 2, z: 1.6 }, { name: "Willow bend", x: -3.7, z: 2.25 }],
    settings: [{ cookie: "Flower", tea: "Mint tea" }, { cookie: "Heart", tea: "Honey tea" }],
  },
  {
    id: "berry", name: "Berry gathering", parts: [["Butter", "Flour", "Berry jam"], ["Oats", "Vanilla", "Honey"]],
    route: [{ name: "Garden gate", x: 6.5, z: 2.15 }, { name: "Pip’s path", x: 0, z: 4.65 }],
    settings: [{ cookie: "Star", tea: "Berry tea" }, { cookie: "Flower", tea: "Mint tea" }],
  },
  {
    id: "cocoa", name: "Cocoa afternoon", parts: [["Flour", "Cocoa", "Butter"], ["Vanilla", "Honey", "Cocoa"]],
    route: [{ name: "Café lane", x: 1.3, z: -3.65 }, { name: "Porch corner", x: -6, z: 0.9 }],
    settings: [{ cookie: "Heart", tea: "Honey tea" }, { cookie: "Star", tea: "Berry tea" }],
  },
];
export const BAKING_ORDERS = orders.map(({ id, name }) => ({ id, name }));
const menuOrders = {
  lemon: { ...orders[0], ...CAFE_MENU_RECIPES.lemon },
  stars: { ...orders[2], ...CAFE_MENU_RECIPES.stars },
};
const orderById = (id) => orders.find((order) => order.id === id);
const roundOrder = (round) => menuOrders[round.menu?.recipe] ?? orderById(round.order);
const recipeId = (value) => typeof value === "string" && Object.hasOwn(CAFE_MENU_RECIPES, value) ? value : null;
const endingId = (value) => typeof value === "string" && Object.hasOwn(CAFE_ENDINGS, value) ? value : null;
const menuTea = (value) => TEAS.includes(value) ? value : null;
const newMenu = (recipe = null, tea = null) => ({ recipe, tea, ready: both(false),
  batchAt: 0, coolingPausedAt: 0, checked: false, batch: null, packed: false, ending: null });
const phases = ["idle", "invite", "menu", "recipe", "oven", "finish-tray", "lift", "carry", "serve", "toast", "close-picnic", "done"];
export const banquetAtTable = (round) => ["serve", "toast", "close-picnic", "done"].includes(round?.phase);
export const banquetAtCounter = (round) => ["recipe", "oven", "finish-tray", "lift"].includes(round?.phase);

export function serviceCounter(role) {
  return { x: 7 + (role === HOST ? -0.85 : 0.85), z: -3.04 };
}
export function serviceSeat(role) {
  return { x: VILLAGE_PICNIC.x + (role === HOST ? -0.95 : 0.95), z: VILLAGE_PICNIC.z };
}
export const CAFE_AWNING = { x: 7, z: -2.18 };
export function banquetSeat(round, role) {
  return round?.shelter && (round.shelter.packed.host && round.shelter.packed.guest || round.shelter.underCover)
    ? { x: CAFE_AWNING.x + (role === HOST ? -0.95 : 0.95), z: CAFE_AWNING.z - 1.16 } : serviceSeat(role);
}
export function routeStop(round) {
  return roundOrder(round)?.route[round.leg] ?? { ...VILLAGE_PICNIC, name: "Picnic table" };
}
export function carrierStop(round, role) {
  const spot = routeStop(round);
  if (round.leg >= 2) return serviceSeat(role);
  return { x: spot.x + (role === HOST ? -0.65 : 0.65), z: spot.z };
}
export function recoverySpot(dropped, role) {
  const delta = role === HOST ? -0.65 : 0.65;
  const points = [{ x: dropped.x + delta, z: dropped.z }, { x: dropped.x, z: dropped.z + delta }];
  return points.find((point) => villageWalkable(point.x, point.z)) ?? dropped;
}
export function atServiceSpot(player, point, radius = 0.57) {
  return !!player && player.area === "village" && distance(player, point) <= radius;
}
export function bakePair(room) {
  return room.host?.profile === "nancy" && room.guest?.profile === "melody" &&
    [room.host, room.guest].every((p) => p.bakeCarryReady && p.socket?.readyState === 1);
}
export function isBakeActive(round) {
  return !!round && !["idle", "invite", "done"].includes(round.phase);
}
export function serviceSeated(round, actor) {
  return !!actor && banquetAtTable(round) &&
    (!round.shelter || round.shelter.underCover) &&
    atServiceSpot(actor, banquetSeat(round, actor.id), 0.38);
}
export const ovenBaker = (round) => round.lead === GUEST ? GUEST : HOST;
export const trayDecorator = (round) => peer(ovenBaker(round));
export const recipeBaker = (step, lead = HOST) => step < 3 ? peer(lead) : lead;
const hasIcing = (value) => typeof value === "string" && Object.hasOwn(BAKING_ICINGS, value);
const worked = (round, actor, kind, at) => ({
  ...round, work: { ...round.work, [actor]: { kind, at } },
});
const workKinds = ["mix", "oven", "tray", "icing", "pull", "serve"];
export const picnicGuideAvailable = (room) => room.host?.picnicGuideReady === true && room.guest?.picnicGuideReady === true;
export const picnicShelterAvailable = (room) => picnicGuideAvailable(room) && ROLES.every((role) => room[role]?.picnicShelterReady === true);
export const cafeMenuAvailable = (room) => room.host?.cafeMenuReady === true && room.guest?.cafeMenuReady === true;
export const bakeJobsAvailable = (room) => room.host?.workReady === true && room.guest?.workReady === true;

export function newBakeCarry() {
  return {
    round: 0, phase: "idle", order: "garden", inviter: null, step: 0, shared: false, recipeMisses: 0,
    lead: HOST, icing: null, work: both(null), menu: null,
    ovenAt: 0, heat: 0, ovenResult: "", trayReady: false, grip: both(false),
    ...clearWalk, guided: false, steady: both(false), steadiedAt: 0, leg: 0, strain: 0, sampleAt: 0, warmupUntil: 0, dropped: null, spills: 0,
    served: both(false), pours: both(0), tasted: both(false), tastedAt: both(0), tableMisses: both(0), cheers: both(false), toastAt: 0, shelter: null,
  };
}
const count = (input, limit = 99) => Number.isSafeInteger(input) ? Math.min(limit, Math.max(0, input)) : 0;
const clock = (input) => Number.isFinite(input) && input >= 0 ? input : 0;
export function restoreBakeCarry(raw) {
  const state = newBakeCarry();
  if (!raw || !phases.includes(raw.phase) || !orderById(raw.order) || !Number.isSafeInteger(raw.round)) return state;
  return {
    ...state, phase: raw.phase, order: raw.order, round: count(raw.round, Number.MAX_SAFE_INTEGER),
    inviter: ROLES.includes(raw.inviter) ? raw.inviter : null, step: count(raw.step, 6),
    menu: raw.menu ? {
      ...newMenu(recipeId(raw.menu.recipe), menuTea(raw.menu.tea)),
      ready: { host: raw.menu.ready?.host === true, guest: raw.menu.ready?.guest === true },
      ...(raw.menu.replay === true && recipeId(raw.menu.recipe) && menuTea(raw.menu.tea) ? { replay: true } : {}),
      batchAt: clock(raw.menu.batchAt), coolingPausedAt: clock(raw.menu.coolingPausedAt), checked: raw.menu.checked === true,
      batch: ["fresh", "crumble", "sundae"].includes(raw.menu.batch) ? raw.menu.batch : null,
      packed: raw.menu.packed === true, ending: endingId(raw.menu.ending),
    } : null,
    shared: raw.shared === true, recipeMisses: count(raw.recipeMisses),
    lead: ovenBaker(raw), icing: hasIcing(raw.icing) ? raw.icing : null,
    work: Object.fromEntries(ROLES.map((role) => {
      const action = raw.work?.[role];
      return [role, workKinds.includes(action?.kind) && clock(action?.at) ? { kind: action.kind, at: action.at } : null];
    })),
    ovenAt: clock(raw.ovenAt), heat: Math.min(60000, clock(raw.heat)),
    ovenResult: ["golden", "toasty"].includes(raw.ovenResult) ? raw.ovenResult : "",
    trayReady: raw.trayReady === true,
    grip: { host: raw.grip?.host === true, guest: raw.grip?.guest === true },
    guided: !!raw.menu && raw.guided === true,
    steady: { host: raw.steady?.host === true, guest: raw.steady?.guest === true },
    steadiedAt: clock(raw.steadiedAt), leg: count(raw.leg, 3),
    ...(raw.phase === "carry" && raw.guided && raw.walkAt ? { walk: both(true), walkAt: clock(raw.walkAt) } : {}),
    dropped: raw.dropped && villageWalkable(raw.dropped.x, raw.dropped.z) ? { x: raw.dropped.x, z: raw.dropped.z } : null,
    spills: count(raw.spills),
    served: { host: raw.served?.host === true, guest: raw.served?.guest === true },
    pours: { host: clock(raw.pours?.host), guest: clock(raw.pours?.guest) },
    tasted: { host: raw.tasted?.host === true, guest: raw.tasted?.guest === true },
    tastedAt: { host: clock(raw.tastedAt?.host), guest: clock(raw.tastedAt?.guest) },
    tableMisses: { host: count(raw.tableMisses?.host), guest: count(raw.tableMisses?.guest) },
    cheers: { host: raw.cheers?.host === true, guest: raw.cheers?.guest === true }, toastAt: clock(raw.toastAt),
    shelter: raw.guided && raw.menu && raw.shelter && banquetAtTable(raw) ? {
      packed: { host: raw.shelter.packed?.host === true, guest: raw.shelter.packed?.guest === true },
      underCover: raw.shelter.underCover === true,
    } : null,
  };
}

export function ovenHeat(round, now) {
  return round.heat + (round.ovenAt ? Math.max(0, now - round.ovenAt) : 0);
}

const menuSetting = (menu) => menu?.recipe && menu.tea ? { cookie: CAFE_MENU_RECIPES[menu.recipe].shape, tea: menu.tea } : null;

export function bakeCarryView(round, role, available, jobsAvailable = false, menuAvailable = false, guideAvailable = false, shelterAvailable = false) {
  const order = roundOrder(round);
  const settings = menuSetting(round.menu);
  const setting = (seat) => settings ?? order.settings[seat === HOST ? 0 : 1];
  const partIndex = Math.min(1, Math.floor(round.step / 3));
  const showCard = round.phase === "recipe" && (round.shared || recipeBaker(round.step, ovenBaker(round)) !== role);
  const { sampleAt, warmupUntil, ...view } = round;
  return {
    ...view, available, jobsAvailable, menuAvailable, guideAvailable, shelterAvailable, name: round.menu && !round.menu.recipe ? "Our café picnic" : order.name,
    recipe: showCard ? order.parts[partIndex] : [],
    stop: routeStop(round),
    setting: setting(role),
    servedSettings: {
      host: round.served.host ? setting(HOST) : null,
      guest: round.served.guest ? setting(GUEST) : null,
    },
    scores: {
      recipe: Math.max(0, 100 - 12 * round.recipeMisses),
      bake: round.ovenResult === "golden" ? 100 : 70,
      carry: Math.max(0, 100 - 15 * round.spills),
      serve: Math.max(0, 100 - 10 * (round.tableMisses.host + round.tableMisses.guest)),
    },
  };
}

function withinBoth(room, pointFor, radius) {
  return ROLES.every((role) => atServiceSpot(room[role], pointFor(role), radius));
}
export function pauseBakeCarry(round, room, now) {
  if (!round) return round;
  const online = bakePair(room);
  if (round.phase === "finish-tray" && round.menu) {
    const { coolingPausedAt, batchAt } = round.menu;
    if (!online && !coolingPausedAt) return { ...round, menu: { ...round.menu, coolingPausedAt: now } };
    if (online && coolingPausedAt) return { ...round, menu: { ...round.menu,
      coolingPausedAt: 0, batchAt: batchAt + Math.max(0, now - coolingPausedAt) } };
  }
  if (online) return round;
  if (round.phase === "oven" && round.ovenAt)
    return { ...round, heat: ovenHeat(round, now), ovenAt: 0 };
  if (round.phase === "carry" && (round.walk.host || round.walk.guest))
    return { ...round, ...clearWalk };
  return round;
}

/** The tray uses accepted server positions. Minor packet skew has a grace period. */
export function trackBakeCarry(round, room, now) {
  if (round?.phase !== "carry" || round.dropped || !bakePair(room)) return round;
  if (withinBoth(room, (role) => carrierStop(round, role), 0.55)) {
    if (round.leg >= 2) return { ...round, ...clearWalk, phase: "serve", leg: 3, strain: 0,
      shelter: round.guided && picnicShelterAvailable(room) && room.together?.weather === "rain" ? newShelter() : null };
    const walk = round.guided && round.walkAt ? guideWalk(now, 120)
      : { ...clearWalk, warmupUntil: now + 1050, sampleAt: now };
    return { ...round, ...walk, leg: round.leg + 1, strain: 0 };
  }
  if (now - round.sampleAt < 190) return round;
  const { host, guest } = room;
  const gap = distance(host, guest);
  const walking = host.speed > 0.32 || guest.speed > 0.32;
  const movingApart = Math.abs(host.speed - guest.speed) > 0.92;
  const bend = Math.abs(Math.atan2(Math.sin(host.yaw - guest.yaw), Math.cos(host.yaw - guest.yaw)));
  // Short changes of direction happen on the marked paths, especially around the plaza.
  const mismatched = !round.walkAt && (movingApart || bend > 1.05);
  const uneven = gap > 2.35 || (walking && (mismatched || gap < 0.48));
  const elapsed = Math.min(310, Math.max(190, now - round.sampleAt));
  const helped = now - (round.steadiedAt ?? 0) < 4000;
  if (round.guided && round.walkAt) {
    // The guide waits for a slower phone. A small delay can tilt the tray,
    // while manual movement and an unguided carry still use spill recovery.
    const change = !helped && uneven ? elapsed / 60 : -elapsed / 20;
    return { ...round, strain: Math.min(74, Math.max(0, round.strain + change)), sampleAt: now };
  }
  const reachedTooFar = now >= round.warmupUntil && gap > 3.9;
  const change = now >= round.warmupUntil && uneven ? elapsed / (gap > 2.9 ? 22 : 39) : -elapsed / 20;
  const strain = reachedTooFar ? 100 : Math.min(100, Math.max(0, round.strain + change));
  if (strain < 100) return { ...round, strain, sampleAt: now };
  const middle = { x: (host.x + guest.x) / 2, z: (host.z + guest.z) / 2 };
  const dropped = villageWalkable(middle.x, middle.z) ? middle : { x: host.x, z: host.z };
  return { ...round, ...clearWalk, dropped, spills: Math.min(99, round.spills + 1), strain: 100, sampleAt: now };
}
export function bakeProgressChanged(a, b) {
  return a?.phase !== b?.phase || a?.leg !== b?.leg || a?.spills !== b?.spills;
}

function chooseMenu(round, role, action, value) {
  const menu = round.menu;
  const ingredient = role === ovenBaker(round) ? "recipe" : "tea";
  const pick = ingredient === "recipe" ? recipeId(value) : menuTea(value);
  if (round.guided && action === "choose-menu" && pick && !menu.ready[role]) {
    const ready = { ...menu.ready, [role]: true };
    return { ...round, menu: { ...menu, [ingredient]: pick, ready }, ...(ready.host && ready.guest ? { phase: "recipe" } : {}) };
  }
  if (action === "choose-menu" && pick && menu[ingredient] !== pick && !menu.ready[role])
    return { ...round, menu: { ...menu, [ingredient]: pick } };
  if (action !== "lock-menu" || !menu[ingredient] || menu.ready[role]) return round;
  const ready = { ...menu.ready, [role]: true };
  if (!ready.host || !ready.guest) return { ...round, menu: { ...menu, ready } };
  return { ...round, menu: { ...menu, ready }, phase: "recipe" };
}

function finishBatch(round, role, action, now) {
  const menu = round.menu;
  const lead = ovenBaker(round);
  const isLemon = menu.recipe === "lemon";
  const elapsed = now - menu.batchAt;
  if (menu.batch === "crumble")
    return role === lead && action === "rescue-batch"
      ? worked({ ...round, phase: "lift", menu: { ...menu, batch: "sundae" } }, role, "tray", now) : round;
  if (!menu.checked && action === "check-batch" && role === (isLemon ? lead : peer(lead))) {
    const spoiled = isLemon ? elapsed > LEMON_WARM_MS : elapsed < STARS_COOL_MS;
    return { ...round, menu: { ...menu, checked: true, batch: spoiled ? "crumble" : null } };
  }
  if (menu.checked && action === "finish-batch" && role === (isLemon ? peer(lead) : lead)) {
    if (isLemon && elapsed > LEMON_WARM_MS) return { ...round, menu: { ...menu, batch: "crumble" } };
    return worked({ ...round, phase: "lift", icing: CAFE_MENU_RECIPES[menu.recipe].icing,
      menu: { ...menu, batch: "fresh" } }, role, isLemon ? "icing" : "tray", now);
  }
  return round;
}

function closePicnic(round, role, action, value) {
  const menu = round.menu;
  if (action === "pack-leftovers" && !menu.packed && role === ovenBaker(round))
    return { ...round, menu: { ...menu, packed: true } };
  const ending = endingId(value);
  if (action === "choose-ending" && ending && role === trayDecorator(round) && ending !== menu.ending)
    return { ...round, menu: { ...menu, ending } };
  if (action === "finish-picnic" && menu.packed && menu.ending && role === trayDecorator(round))
    return { ...round, phase: "done" };
  return round;
}

const newShelter = () => ({ packed: both(false), underCover: false });

function shelterPicnic(round, room, role, action) {
  const shelter = round.shelter;
  if (action === "rain") {
    return round.guided && picnicShelterAvailable(room) && !shelter && !round.cheers.host && !round.cheers.guest &&
      ["serve", "toast"].includes(round.phase) && withinBoth(room, serviceSeat, 0.58)
      ? { ...round, shelter: newShelter() } : round;
  }
  if (!shelter || shelter.underCover) return round;
  if (action === "collect-picnic" && !shelter.packed[role] && atServiceSpot(room[role], serviceSeat(role), 0.7))
    return { ...round, shelter: { ...shelter, packed: { ...shelter.packed, [role]: true } } };
  if (action === "unpack-picnic" && shelter.packed.host && shelter.packed.guest &&
      withinBoth(room, (id) => banquetSeat(round, id), 0.52))
    return { ...round, shelter: { ...shelter, underCover: true } };
  return round;
}

export function playBakeCarry(round, room, role, message, now) {
  if (message.round !== round.round || !ROLES.includes(role)) return round;
  const { action, value } = message;
  if (action === "cancel" && round.phase !== "idle")
    return { ...newBakeCarry(), round: round.round };
  if (!bakePair(room) || !ROLES.every((id) => room[id].area === "village")) return round;
  if (action === "rain" || round.shelter && !round.shelter.underCover)
    return shelterPicnic(round, room, role, action);
  const replay = action === "replay-menu" && recipeId(value) && menuTea(message.tea);
  const plan = (action === "plan-menu" || replay) && cafeMenuAvailable(room);
  if ((plan || (action === "invite" && orderById(value))) && ["idle", "done"].includes(round.phase) &&
      !ROLES.some((id) => room.benchTea?.seated[id])) {
    return {
      ...newBakeCarry(), round: round.round + 1, inviter: role,
      lead: bakeJobsAvailable(room) && ROLES.includes(message.lead) ? message.lead : HOST,
      guided: plan && picnicGuideAvailable(room), order: plan ? "garden" : value,
      menu: plan ? { ...newMenu(recipeId(value), menuTea(message.tea)), ...(replay ? { replay: true } : {}) } : null,
      phase: "invite",
    };
  }
  if (round.phase === "invite" && action === "accept" && role !== round.inviter &&
      !ROLES.some((id) => room.benchTea?.seated[id])) return {
    ...round, lead: bakeJobsAvailable(room) ? (value === "swap" ? trayDecorator(round) : ovenBaker(round)) : HOST,
    ...(round.menu?.replay ? { menu: { ...round.menu, ready: both(true) } } : {}),
    phase: round.menu && !round.menu.replay ? "menu" : "recipe",
  };
  if (round.phase === "menu" && round.menu) return chooseMenu(round, role, action, value);
  const order = roundOrder(round);
  const atCafe = withinBoth(room, serviceCounter, 0.64);
  if (round.phase === "recipe" && atCafe) {
    const baker = recipeBaker(round.step, ovenBaker(round));
    if (action === "share" && role === peer(baker) && !round.shared) return { ...round, shared: true };
    if (action === "add" && role === baker && INGREDIENTS.includes(value)) {
      const expected = order.parts[Math.floor(round.step / 3)][round.step % 3];
      if (value !== expected) return { ...round, recipeMisses: Math.min(99, round.recipeMisses + 1) };
      const step = round.step + 1;
      return worked({ ...round, step, shared: step === 3 ? false : round.shared,
        phase: step === 6 ? "oven" : "recipe" }, role, "mix", now);
    }
  }
  if (round.phase === "oven" && atCafe) {
    if (role === trayDecorator(round)) {
      if (action === "tray" && !round.trayReady)
        return worked({ ...round, trayReady: true }, role, "tray", now);
      if (!round.menu && action === "icing" && round.trayReady && hasIcing(value) && value !== round.icing)
        return worked({ ...round, icing: value }, role, "icing", now);
    }
    if (action === "oven" && role === ovenBaker(round) && !round.ovenAt)
      return worked({ ...round, ovenAt: now }, role, "oven", now);
    if (action === "pull" && role === ovenBaker(round) && round.ovenAt && round.trayReady) {
      const heat = ovenHeat(round, now);
      return heat < GOLD_AT ? { ...round, heat, ovenAt: 0 }
        : worked({ ...round, phase: round.menu ? "finish-tray" : "lift", heat, ovenAt: 0,
          menu: round.menu ? { ...round.menu, batchAt: now } : null,
          ovenResult: heat <= DARK_AT ? "golden" : "toasty" }, role, "pull", now);
    }
  }
  if (round.phase === "finish-tray" && atCafe && round.menu) return finishBatch(round, role, action, now);
  if (round.phase === "lift" && action === "grip" && atCafe && !round.grip[role]) {
    const grip = { ...round.grip, [role]: true };
    return grip.host && grip.guest
      ? { ...round, grip, phase: "carry", sampleAt: now, warmupUntil: now + 1300,
        ...(round.guided ? guideWalk(now) : {}) }
      : { ...round, grip };
  }
  if (round.phase === "carry" && !round.dropped) {
    if (round.guided && round.walkAt && action === "steady" && !round.steady[role]) {
      const steady = { ...round.steady, [role]: true };
      return { ...round, steady, ...(steady.host && steady.guest ? { steadiedAt: now, strain: 0 } : {}) };
    }
    if (!round.guided && action === "hold" && (round.walk.host || round.walk.guest)) return { ...round, ...clearWalk };
    if (action === "walk" && !round.walk[role]) {
      const walk = { ...round.walk, [role]: true };
      return walk.host && walk.guest ? { ...round, ...guideWalk(now) } : { ...round, walk };
    }
  }
  if (round.phase === "carry" && round.dropped && action === "pickup" &&
      atServiceSpot(room[role], round.dropped, 0.85) && atServiceSpot(room[peer(role)], round.dropped, 1.85)) {
    return { ...round, dropped: null, strain: 0, sampleAt: now, warmupUntil: now + 1500 };
  }
  if (round.phase === "serve" && action === "serve" && !round.served[role] &&
      atServiceSpot(room[role], banquetSeat(round, role), 0.46) &&
      (round.menu || COOKIES.includes(value) && TEAS.includes(message.tea))) {
    const target = order.settings[role === HOST ? 0 : 1];
    if (!round.menu && (value !== target.cookie || message.tea !== target.tea))
      return { ...round, tableMisses: { ...round.tableMisses, [role]: Math.min(99, round.tableMisses[role] + 1) } };
    if (round.guided) {
      if (!withinBoth(room, (id) => banquetSeat(round, id), 0.46)) return round;
      return worked({ ...round, served: both(true), pours: { host: now, guest: now + 280 }, phase: "toast" }, role, "serve", now);
    }
    const served = { ...round.served, [role]: true };
    return worked({ ...round, served, pours: { ...round.pours, [role]: now }, phase: served.host && served.guest ? "toast" : "serve" }, role, "serve", now);
  }
  if (["done", "close-picnic"].includes(round.phase) && action === "taste" && !round.tasted?.[role] &&
      atServiceSpot(room[role], banquetSeat(round, role), 0.46)) {
    const diner = room[role];
    diner.gesture = { id: diner.gesture.id + 1, kind: "softHappy" };
    return { ...round, tasted: { ...round.tasted, [role]: true }, tastedAt: { ...round.tastedAt, [role]: now } };
  }
  if (round.phase === "toast" && action === "cheers" && !round.cheers[role] && withinBoth(room, (id) => banquetSeat(round, id), 0.46)) {
    const cheers = { ...round.cheers, [role]: true };
    return cheers.host && cheers.guest ? { ...round, cheers, phase: round.menu ? "close-picnic" : "done", toastAt: now + 380 } : { ...round, cheers };
  }
  if (round.phase === "close-picnic" && round.menu && atServiceSpot(room[role], banquetSeat(round, role), 0.58))
    return closePicnic(round, role, action, value);
  return round;
}
