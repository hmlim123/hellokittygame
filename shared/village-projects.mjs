import { eatSavedCafeCookie, recordVillageMemories, villageMemories, villageScrapbookView } from "./village-scrapbook.mjs";
import { updateVillageEvent, villageEventView } from "./village-events.mjs";
import { editVisitExtras, visitExtrasView } from "./village-visit-extras.mjs";
import { CORNER_SITES, VILLAGE_HOME_DOOR } from "./village-world.mjs";
import { atMarketSpot } from "./village-market.mjs";
import { validOutingPhoto } from "./picnic-outing.mjs";

export { CORNER_SITES } from "./village-world.mjs";
export const PROJECT_DOORS = {
  host: VILLAGE_HOME_DOOR,
  guest: { x: -10, z: 1.35 },
};
export const CAFE_WINDOW_DOOR = { x: 7, z: -3.1 };
/** @param {{x: number, z: number}} point @param {"host" | "guest"} role */
export function projectStand(point, role) {
  return { x: point.x + (role === "guest" ? 0.52 : -0.52), z: point.z };
}
export const CORNER_ITEMS = {
  bench: { rose: "Rose bench", honey: "Honeywood bench", mint: "Mint bench" },
  flowers: { lavender: "Lavender", daisies: "Daisies", tulips: "Tulips" },
  lantern: { amber: "Amber lantern", rose: "Rose lantern", mint: "Mint lantern" },
};
export const WRAPS = { rose: "Rose ribbon", gingham: "Blue gingham", lavender: "Lavender paper" };
export const GIFT_COOKIES = { vanilla: "Vanilla heart", cocoa: "Cocoa cookie", lemon: "Lemon cookie" };
export const PASTRIES = { tart: "Lemon tarts", cookie: "Berry cookies", bun: "Honey buns" };
export const DRINKS = { tea: "Warm mint tea", lemonade: "Iced lemonade", cocoa: "Warm cocoa" };
export const WINDOW_LIGHTS = { honey: "Honey gold", rose: "Rose pink", mint: "Mint green" };

const visitors = [
  { name: "Hazel", clues: ["I’d love something tart and lemony.", "I’ve been in the garden all day. A warm mint drink, please!"], food: "tart", drink: "tea" },
  { name: "Clover", clues: ["Something with berries to share, please.", "I’m warm from my walk. A chilled lemon drink would be lovely."], food: "cookie", drink: "lemonade" },
  { name: "Rue", clues: ["Do you have something soft with honey?", "A warm chocolate drink would go nicely with that."], food: "bun", drink: "cocoa" },
  { name: "Juniper", clues: ["Lemon is my favorite, especially in a tart.", "Something chocolatey I can warm my paws on, please."], food: "tart", drink: "cocoa" },
  { name: "Fern", clues: ["I’d love a cookie with berries.", "Fresh mint and hot water would be perfect."], food: "cookie", drink: "tea" },
  { name: "Maple", clues: ["That soft bun with honey smells lovely.", "Could I have a chilled and lemony drink, too?"], food: "bun", drink: "lemonade" },
];
const owns = (options, value) => typeof value === "string" && Object.hasOwn(options, value);
/** @type {(role: "host" | "guest") => "host" | "guest"} */
export const otherPlayer = (role) => role === "host" ? "guest" : "host";
const online = (player) => player?.socket?.readyState === 1 && player.area === "village";
export const nearProject = (player, spot, distance = 1.45) =>
  !!player && Math.hypot(player.x - spot.x, player.z - spot.z) <= distance;
const clean = (value, limit) => typeof value === "string"
  ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, limit) : "";
const fail = (message) => { throw Object.assign(Error(message), { status: 409 }); };

export function newVillageProjects() {
  return {
    revision: 0,
    corner: { site: null, items: { bench: null, flowers: null, lantern: null }, photo: null, photoPosition: "middle" },
    mail: { host: { inbox: null, opened: null }, guest: { inbox: null, opened: null } },
    market: { served: 0, order: null },
    window: { draft: null, display: null },
  };
}

export function villageProjectsView(state, role, journal) {
  const { revision, corner, mail, market, window } = state;
  const selected = journal.find((page) => page.id === corner.photo);
  const partner = mail[otherPlayer(role)];
  const order = market.order;
  const { visitor, returning } = order ? visitorAt(order.number) : {};
  return {
    revision,
    corner: { ...corner, photoPosition: corner.photoPosition ?? "middle", image: validOutingPhoto(selected?.image) ? selected.image : null },
    photos: journal.filter((page) => validOutingPhoto(page.image)).map(({ id, at, spot }) => ({ id, at, spot })),
    mailbox: {
      inbox: mail[role].inbox, opened: mail[role].opened,
      outgoing: partner.inbox ? "delivered" : partner.opened ? "opened" : null,
      outgoingWrap: partner.inbox?.wrap ?? null,
    },
    market: {
      served: market.served, last: market.last ?? null, nextTalker: market.nextTalker ?? null,
      order: order && {
        ...order, visitor: visitor.name, returning,
        clues: order.asked.map((asked, i) => asked && (order.talker === role || order.pinned) ? visitor.clues[i] : null),
      },
    },
    window,
    pipPlate: state.pipPlate ?? null,
    extras: visitExtrasView(state, role),
    ...villageEventView(state, role),
    ...villageScrapbookView(state),
  };
}

function editCorner(corner, input, journal) {
  if (input.action === "corner-site" && owns(CORNER_SITES, input.value))
    return { ...corner, site: input.value };
  if (!corner.site) fail("Choose a spot for Together Corner first.");
  if (input.action === "corner-photo") {
    if (input.value !== null && !journal.some((page) => page.id === input.value && validOutingPhoto(page.image)))
      fail("Choose a saved picnic photo from your journal.");
    return { ...corner, photo: input.value };
  }
  const { item, value, position } = input;
  if (input.action === "corner-move") {
    if (!["left", "middle", "right"].includes(position)) fail("Choose a position.");
    if (item === "photo" && corner.photo) return { ...corner, photoPosition: position };
    const existing = owns(CORNER_ITEMS, item) && corner.items[item];
    if (!existing) fail("Choose a decoration to move.");
    return { ...corner, items: { ...corner.items, [item]: { ...existing, position } } };
  }
  if (!owns(CORNER_ITEMS, item)) fail("Choose a decoration.");
  const existing = corner.items[item];
  if (value !== null && !owns(CORNER_ITEMS[item], value)) fail("Choose a decoration.");
  const defaultPosition = { bench: "middle", flowers: "left", lantern: "right" }[item];
  return { ...corner, items: { ...corner.items, [item]: value ? { value, position: existing?.position ?? defaultPosition } : null } };
}

function editMail(mail, role, input, now) {
  const target = otherPlayer(role);
  if (typeof input.id !== "string" || !/^[a-f0-9-]{36}$/.test(input.id)) fail("Choose a parcel.");
  if (input.action === "mail-open") {
    const mailbox = mail[role];
    if (mailbox.opened?.id === input.id) return mail;
    if (mailbox.inbox?.id !== input.id) fail("That parcel has already been collected.");
    return { ...mail, [role]: { ...mailbox, inbox: null, opened: { ...mailbox.inbox, openedAt: now } } };
  }
  const mailbox = mail[target];
  if (mailbox.recent?.includes(input.id)) return mail;
  if (mailbox.inbox) fail("There’s already a parcel waiting at their door.");
  if (!owns(WRAPS, input.wrap) || !owns(GIFT_COOKIES, input.cookie))
    fail("Choose a cookie and wrapping for your parcel.");
  const inbox = { id: input.id, wrap: input.wrap, cookie: input.cookie, note: clean(input.note, 120), sentAt: now };
  return { ...mail, [target]: { ...mailbox, inbox, recent: [input.id, ...(mailbox.recent ?? [])].slice(0, 16) } };
}

function visitorAt(number) {
  const seats = [0, 1, 2, 0, 3, 4, 5, 1];
  const slot = number % seats.length;
  return { visitor: visitors[seats[slot]], returning: number >= seats.length || slot === 3 || slot === 7 };
}

function editMarket(market, role, input) {
  const { served, order } = market;
  const { action } = input;
  if (action === "market-start") {
    if (order) fail("There’s already a visitor at the stall.");
    // Switch jobs with each visitor. Either player can welcome the first one.
    const talker = market.nextTalker ?? role;
    return { ...market, order: { number: served, talker, asked: [false, false], pinned: false, stage: "ask", correction: null, basket: null } };
  }
  if (!order || input.number !== order.number) fail("This visitor’s order has changed.");
  const { visitor } = visitorAt(order.number);
  const talker = role === order.talker;
  let change;
  if (action === "market-ask" && talker && order.stage === "ask" && [0, 1].includes(input.question)) {
    change = { asked: order.asked.map((asked, i) => asked || input.question === i) };
  } else if (action === "market-pass" && talker && order.stage === "ask" && order.asked.every(Boolean)) {
    change = { stage: "pack" };
  } else if (action === "market-pin" && talker && order.asked.every(Boolean)) {
    change = { pinned: true };
  } else if (action === "market-pack" && !talker && order.stage === "pack" &&
      owns(PASTRIES, input.food) && owns(DRINKS, input.drink)) {
    const foodOK = input.food === visitor.food, drinkOK = input.drink === visitor.drink;
    change = foodOK && drinkOK
      ? { stage: "serve", basket: { food: input.food, drink: input.drink }, correction: null }
      : { correction: !foodOK && !drinkOK ? "both" : foodOK ? "drink" : "food" };
  } else if (action === "market-serve" && talker && order.stage === "serve") {
    return { served: served + 1, order: null, nextTalker: otherPlayer(order.talker), last: visitor.name };
  } else {
    fail("Check whose turn it is and what the visitor is waiting for.");
  }
  return { ...market, order: { ...order, ...change } };
}

function editWindow(window, role, input) {
  const { draft, display } = window;
  if (input.action === "window-start") {
    if (draft) fail("There’s already a display on the workbench.");
    return { ...window, draft: {
      number: (display?.number ?? 0) + 1,
      baker: display ? otherPlayer(display.baker) : role,
      pastries: [null, null, null], light: null, sign: "",
    } };
  }
  if (!draft || input.number !== draft.number) fail("This window display has changed.");
  if (input.action === "window-pastry" && role === draft.baker &&
      [0, 1, 2].includes(input.slot) && (input.value === null || owns(PASTRIES, input.value))) {
    return { ...window, draft: {
      ...draft, pastries: draft.pastries.map((pastry, i) => i === input.slot ? input.value : pastry),
    } };
  }
  if (input.action === "window-sign" && role !== draft.baker && owns(WINDOW_LIGHTS, input.light)) {
    const sign = clean(input.sign, 42);
    if (!sign) fail("Write a short sign for the café window.");
    return { ...window, draft: { ...draft, light: input.light, sign } };
  }
  if (input.action === "window-publish" && draft.pastries.every(Boolean) && draft.light && draft.sign)
    return { draft: null, display: draft };
  fail("Both workshop jobs need to be ready before you open the shutters.");
}

export function updateVillageProjects(state, role, input, { now, journal, room, melodyRegistered }) {
  const action = typeof input?.action === "string" ? input.action : "";
  if (/^(tune|button|seat|guestbook)-/.test(action)) {
    const change = editVisitExtras(state, role, input, room, now);
    if (Object.entries(change).every(([key, value]) => state[key] === value)) return state;
    return { ...state, ...change, revision: state.revision + 1 };
  }
  if (/^(festival|harvest|route)-/.test(action)) {
    const next = updateVillageEvent(state, role, input, { room, now });
    if (next === state) return state;
    const kind = action.split("-")[0];
    if (action.endsWith("-start") || next[kind]?.stage === "done") return recordVillageMemories(state, next, now);
    return next;
  }
  if (action === "cafe-taste-saved") return eatSavedCafeCookie(state, input.id);
  let change;
  if (action === "scrapbook-pin") {
    if (!state.corner.site) fail("Choose a location for Together Corner first.");
    if (input.value !== null && !villageMemories(state).some((entry) => entry.id === input.value))
      fail("Choose a saved memory from your scrapbook.");
    if ((state.corner.memory ?? null) === input.value) return state;
    change = { corner: { ...state.corner, memory: input.value } };
  } else if (["corner-site", "corner-item", "corner-move", "corner-photo"].includes(action)) {
    change = { corner: editCorner(state.corner, input, journal) };
  } else if (["mail-send", "mail-open"].includes(action)) {
    if (!melodyRegistered) fail("Set up My Melody’s account before leaving a parcel.");
    const mail = editMail(state.mail, role, input, now);
    if (mail === state.mail) return state;
    change = { mail };
  } else if (["market-start", "market-ask", "market-pass", "market-pin", "market-pack", "market-serve"].includes(action)) {
    if (!online(room?.[role]) || !atMarketSpot(room[role], role))
      fail("Walk to your place at the market stall first.");
    if (action === "market-start" && !online(room[otherPlayer(role)]))
      fail("Wait for your partner to join the village.");
    change = { market: editMarket(state.market, role, input) };
  } else if (["window-start", "window-pastry", "window-sign", "window-publish"].includes(action)) {
    if (!online(room?.[role]) || !nearProject(room[role], CAFE_WINDOW_DOOR))
      fail("Walk to the café door first.");
    if (room.together?.weather !== "rain") fail("Open the workshop when it’s raining.");
    if (action === "window-start" && !online(room[otherPlayer(role)]))
      fail("Wait for your partner to join the village.");
    change = { window: editWindow(state.window, role, input) };
  } else {
    fail("Choose one of the available village actions.");
  }
  return { ...state, ...change, revision: state.revision + 1 };
}
