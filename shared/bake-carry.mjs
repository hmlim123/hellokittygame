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
const orderById = (id) => orders.find((order) => order.id === id);
const phases = ["idle", "invite", "recipe", "oven", "lift", "carry", "serve", "toast", "done"];

export function serviceCounter(role) {
  return { x: 7 + (role === HOST ? -0.85 : 0.85), z: -3.04 };
}
export function serviceSeat(role) {
  return { x: VILLAGE_PICNIC.x + (role === HOST ? -0.95 : 0.95), z: VILLAGE_PICNIC.z };
}
export function routeStop(round) {
  return orderById(round.order)?.route[round.leg] ?? { ...VILLAGE_PICNIC, name: "Picnic table" };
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
  return !!actor && ["serve", "toast", "done"].includes(round?.phase) &&
    atServiceSpot(actor, serviceSeat(actor.id), 0.38);
}
export const ovenBaker = (round) => round.lead === GUEST ? GUEST : HOST;
export const trayDecorator = (round) => peer(ovenBaker(round));
export const recipeBaker = (step, lead = HOST) => step < 3 ? peer(lead) : lead;
const hasIcing = (value) => typeof value === "string" && Object.hasOwn(BAKING_ICINGS, value);
const worked = (round, actor, kind, at) => ({
  ...round, work: { ...round.work, [actor]: { kind, at } },
});
const workKinds = ["mix", "oven", "tray", "icing", "pull"];
export const bakeJobsAvailable = (room) => room.host?.workReady === true && room.guest?.workReady === true;

export function newBakeCarry() {
  return {
    round: 0, phase: "idle", order: "garden", inviter: null, step: 0, shared: false, recipeMisses: 0,
    lead: HOST, icing: null, work: both(null),
    ovenAt: 0, heat: 0, ovenResult: "", trayReady: false, grip: both(false),
    ...clearWalk, leg: 0, strain: 0, sampleAt: 0, warmupUntil: 0, dropped: null, spills: 0,
    served: both(false), pours: both(0), tasted: both(false), tableMisses: both(0), cheers: both(false), toastAt: 0,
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
    leg: count(raw.leg, 3),
    dropped: raw.dropped && villageWalkable(raw.dropped.x, raw.dropped.z) ? { x: raw.dropped.x, z: raw.dropped.z } : null,
    spills: count(raw.spills),
    served: { host: raw.served?.host === true, guest: raw.served?.guest === true },
    pours: { host: clock(raw.pours?.host), guest: clock(raw.pours?.guest) },
    tasted: { host: raw.tasted?.host === true, guest: raw.tasted?.guest === true },
    tableMisses: { host: count(raw.tableMisses?.host), guest: count(raw.tableMisses?.guest) },
    cheers: { host: raw.cheers?.host === true, guest: raw.cheers?.guest === true }, toastAt: clock(raw.toastAt),
  };
}

export function ovenHeat(round, now) {
  return round.heat + (round.ovenAt ? Math.max(0, now - round.ovenAt) : 0);
}

export function bakeCarryView(round, role, available, jobsAvailable = false) {
  const order = orderById(round.order);
  const partIndex = Math.min(1, Math.floor(round.step / 3));
  const showCard = round.phase === "recipe" && (round.shared || recipeBaker(round.step, ovenBaker(round)) !== role);
  const { sampleAt, warmupUntil, ...view } = round;
  return {
    ...view, available, jobsAvailable, name: order.name,
    recipe: showCard ? order.parts[partIndex] : [],
    stop: routeStop(round),
    setting: order.settings[role === HOST ? 0 : 1],
    servedSettings: {
      host: round.served.host ? order.settings[0] : null,
      guest: round.served.guest ? order.settings[1] : null,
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
  if (!round || bakePair(room)) return round;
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
    if (round.leg >= 2) return { ...round, ...clearWalk, phase: "serve", leg: 3, strain: 0 };
    return { ...round, ...clearWalk, leg: round.leg + 1, strain: 0, warmupUntil: now + 1050, sampleAt: now };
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

export function playBakeCarry(round, room, role, message, now) {
  if (message.round !== round.round || !ROLES.includes(role)) return round;
  const { action, value } = message;
  if (action === "cancel" && round.phase !== "idle")
    return { ...newBakeCarry(), round: round.round };
  if (!bakePair(room) || !ROLES.every((id) => room[id].area === "village")) return round;
  if (action === "invite" && ["idle", "done"].includes(round.phase) && orderById(value) &&
      !ROLES.some((id) => room.benchTea?.seated[id])) {
    return { ...newBakeCarry(), round: round.round + 1, inviter: role, lead: bakeJobsAvailable(room) && ROLES.includes(message.lead) ? message.lead : HOST, order: value, phase: "invite" };
  }
  if (round.phase === "invite" && action === "accept" && role !== round.inviter &&
      !ROLES.some((id) => room.benchTea?.seated[id])) return { ...round, lead: bakeJobsAvailable(room) ? (value === "swap" ? trayDecorator(round) : ovenBaker(round)) : HOST, phase: "recipe" };
  const order = orderById(round.order);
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
      if (action === "icing" && round.trayReady && hasIcing(value) && value !== round.icing)
        return worked({ ...round, icing: value }, role, "icing", now);
    }
    if (action === "oven" && role === ovenBaker(round) && !round.ovenAt)
      return worked({ ...round, ovenAt: now }, role, "oven", now);
    if (action === "pull" && role === ovenBaker(round) && round.ovenAt && round.trayReady) {
      const heat = ovenHeat(round, now);
      return heat < GOLD_AT ? { ...round, heat, ovenAt: 0 }
        : worked({ ...round, phase: "lift", heat, ovenAt: 0,
          ovenResult: heat <= DARK_AT ? "golden" : "toasty" }, role, "pull", now);
    }
  }
  if (round.phase === "lift" && action === "grip" && atCafe && !round.grip[role]) {
    const grip = { ...round.grip, [role]: true };
    return grip.host && grip.guest
      ? { ...round, grip, phase: "carry", sampleAt: now, warmupUntil: now + 1300 }
      : { ...round, grip };
  }
  if (round.phase === "carry" && !round.dropped) {
    if (action === "hold" && (round.walk.host || round.walk.guest)) return { ...round, ...clearWalk };
    if (action === "walk" && !round.walk[role]) {
      const walk = { ...round.walk, [role]: true };
      return walk.host && walk.guest ? { ...round, walk, walkAt: now + 380, warmupUntil: now + 1450 } : { ...round, walk };
    }
  }
  if (round.phase === "carry" && round.dropped && action === "pickup" &&
      atServiceSpot(room[role], round.dropped, 0.85) && atServiceSpot(room[peer(role)], round.dropped, 1.85)) {
    return { ...round, dropped: null, strain: 0, sampleAt: now, warmupUntil: now + 1500 };
  }
  if (round.phase === "serve" && action === "serve" && !round.served[role] &&
      atServiceSpot(room[role], serviceSeat(role), 0.46) && COOKIES.includes(value) && TEAS.includes(message.tea)) {
    const target = order.settings[role === HOST ? 0 : 1];
    if (value !== target.cookie || message.tea !== target.tea)
      return { ...round, tableMisses: { ...round.tableMisses, [role]: Math.min(99, round.tableMisses[role] + 1) } };
    const served = { ...round.served, [role]: true };
    return { ...round, served, pours: { ...round.pours, [role]: now }, phase: served.host && served.guest ? "toast" : "serve" };
  }
  if (round.phase === "done" && action === "taste" && !round.tasted?.[role] &&
      atServiceSpot(room[role], serviceSeat(role), 0.46)) {
    const diner = room[role];
    diner.gesture = { id: diner.gesture.id + 1, kind: "softHappy" };
    return { ...round, tasted: { ...round.tasted, [role]: true } };
  }
  if (round.phase === "toast" && action === "cheers" && !round.cheers[role] && withinBoth(room, serviceSeat, 0.46)) {
    const cheers = { ...round.cheers, [role]: true };
    return cheers.host && cheers.guest ? { ...round, cheers, phase: "done", toastAt: now + 380 } : { ...round, cheers };
  }
  return round;
}
