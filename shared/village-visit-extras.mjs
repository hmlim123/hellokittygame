import { HOUSE_EXIT, unpackHousePoint } from "./home-geometry.mjs";
import { text } from "./visit-actors.mjs";

export const RHYTHMS = {
  skip: { label: "Quick skip", beats: [0, 1, 3, 4, 6] },
  sway: { label: "Slow sway", beats: [0, 2, 4, 7] },
  twinkle: { label: "Little twinkle", beats: [0, 2, 3, 5, 7] },
};
export const TUNE_BEAT_MS = 375;
export const TUNE_DURATION = 9 * TUNE_BEAT_MS;
export const TUNE_INSTRUMENTS = {
  host: { label: "Plaza bell", x: -1.8, z: 1.6, notes: [72, 76, 79] },
  guest: { label: "Café porch chimes", x: 7.85, z: -3.04, notes: [84, 86, 91] },
};
export const BUTTON_SPOTS = [
  { id: "garden", label: "Flower pots", x: 6.1, z: 3.6, clue: "Pip was tending the beds on the sunny side of the village." },
  { id: "plaza", label: "Plaza lantern", x: -2.65, z: 1.35, clue: "Pip passed through the village square on the way to see Momo." },
  { id: "picnic", label: "Picnic path", x: -5.5, z: 3.8, clue: "Pip stopped near the place where friends share a meal outdoors." },
];
export const BUTTON_OWNER = { label: "Pip", x: 1.25, z: 3.3 };
export const GUESTBOOK = { x: HOUSE_EXIT.x - 1.02, z: HOUSE_EXIT.z - 0.06 };
export const BOOK_STAMPS = { heart: "Heart", flower: "Flower", star: "Star", button: "Pip’s button" };
export const RAIN_SEAT = { x: 9.86, z: -2.88 };
export const RAIN_BLANKETS = {
  rose: { label: "Rose gingham", color: "#e9a5b8", trim: "#fff2ea" },
  mint: { label: "Mint stripes", color: "#b5cead", trim: "#f6f1dc" },
  plum: { label: "Lavender quilt", color: "#bda7d6", trim: "#f1e6f6" },
};
export const RAIN_DRINKS = {
  tea: { label: "Mint tea", color: "#aec87d" },
  cocoa: { label: "Warm cocoa", color: "#b7886d" },
  milk: { label: "Honey milk", color: "#f3d199" },
};
export const RAIN_DURATION = 60000;

const roles = ["host", "guest"];
const blank = (value) => ({ host: value, guest: value });
const has = (options, value) => typeof value === "string" && Object.hasOwn(options, value);
const online = (p) => p?.socket?.readyState === 1;
const near = (p, point, radius) => !!p && Math.hypot(p.x - point.x, p.z - point.z) <= radius;
const at = (p, point, radius = 1.4) => online(p) && p.area === "village" && near(p, point, radius);
const fail = (message) => { throw Object.assign(Error(message), { status: 409 }); };

export const rainSeatFor = (role) => ({ x: RAIN_SEAT.x + (role === "host" ? -0.71 : 0.71), z: RAIN_SEAT.z });
export const atRainSeat = (actor, role) => !!actor && actor.area === "village" && near(actor, rainSeatFor(role), 0.48);
// Home poses are compressed around the village door. Leave room for the last
// movement packet to arrive while the player opens the nearby book.
const atGuestbook = (actor) => !!actor && actor.area === "home" && near(unpackHousePoint(actor), GUESTBOOK, 1.95);
export const sameExtraVisit = (project, roomId) => !!roomId && project?.visit === roomId;

export function visitExtrasView(state, role) {
  const hunt = state.buttonHunt;
  const hiding = hunt?.stage === "find" && BUTTON_SPOTS[hunt.spot];
  return {
    tune: state.tune ?? null,
    buttonHunt: hunt ? {
      visit: hunt.visit, number: hunt.number, stage: hunt.stage, finder: hunt.finder,
      picture: hiding && role === hunt.finder ? hiding.id : null,
      clue: hiding && role !== hunt.finder ? hiding.clue : null,
    } : null,
    rainSeat: state.rainSeat ?? null,
    guestbook: state.guestbook ?? [],
    buttonStamp: (state.buttonReturns ?? 0) > 0,
  };
}

function playTune(previous, room, role, input, now) {
  if (!at(room[role], TUNE_INSTRUMENTS[role])) fail("Walk to your instrument first.");
  const tune = sameExtraVisit(previous, room.id) ? previous : { visit: room.id, rhythms: blank(null), playAt: 0 };
  if (tune.playAt && now < tune.playAt + TUNE_DURATION) fail("Let the tune finish before playing again.");
  if (input.action === "tune-pick" && has(RHYTHMS, input.value)) {
    if (tune.rhythms[role] === input.value) return previous;
    return { ...tune, rhythms: { ...tune.rhythms, [role]: input.value }, playAt: 0 };
  }
  if (input.action === "tune-play" && roles.every((seat) => tune.rhythms[seat] && at(room[seat], TUNE_INSTRUMENTS[seat])))
    return { ...tune, playAt: now + 1700 };
  fail("Each player needs a rhythm and a place at their instrument.");
}

function playButton(previous, room, role, input) {
  const current = sameExtraVisit(previous, room.id) ? previous : null;
  if (input.action === "button-start" && (!current || current.stage === "done")) {
    const number = (previous?.number ?? 0) + 1;
    return { visit: room.id, number, finder: number % 2 ? "host" : "guest", spot: (number - 1) % BUTTON_SPOTS.length, stage: "find" };
  }
  if (!current || input.number !== current.number) fail("Open your current button hunt.");
  if (input.action === "button-search" && current.stage === "find") {
    const spot = BUTTON_SPOTS.find((place) => place.id === input.value);
    if (!spot || !at(room[role], spot, 0.85)) fail("Walk to that spot before looking for the button.");
    return spot === BUTTON_SPOTS[current.spot] ? { ...current, stage: "return" } : previous;
  }
  if (input.action === "button-return" && current.stage === "return" && at(room[role], BUTTON_OWNER))
    return { ...current, stage: "done" };
  fail("Check where you are in the button hunt.");
}

function playRainSeat(previous, room, role, input, now) {
  const seat = sameExtraVisit(previous, room.id) ? previous : {
    visit: room.id, seated: blank(false), drinks: blank(null), blanket: "rose", rainAt: 0,
  };
  if (input.action === "seat-stand") return seat.seated[role]
    ? { ...seat, seated: { ...seat.seated, [role]: false }, rainAt: 0 } : previous;
  if (!at(room[role], rainSeatFor(role), 0.55)) fail("Walk to your place at the café window.");

  if (input.action === "seat-blanket" && has(RAIN_BLANKETS, input.value))
    return seat.blanket === input.value && previous === seat ? previous : { ...seat, blanket: input.value };
  if (input.action === "seat-drink" && has(RAIN_DRINKS, input.value))
    return seat.drinks[role] === input.value ? previous : { ...seat, drinks: { ...seat.drinks, [role]: input.value } };
  if (input.action === "seat-sit" && seat.drinks[role]) {
    const seated = Object.fromEntries(roles.map((player) => [
      player, player === role || seat.seated[player] && at(room[player], rainSeatFor(player), 0.58),
    ]));
    if (seated.host === seat.seated.host && seated.guest === seat.seated.guest) return previous;
    return { ...seat, seated, rainAt: seated.host && seated.guest ? now : 0 };
  }
  fail("Pick your drink and walk to the window seat first.");
}

function writeGuestbook(state, room, role, input, now) {
  if (!room.guest || !atGuestbook(room[role])) fail("Walk to the guestbook by Kitty’s door during your visit.");
  const stampsAvailable = has(BOOK_STAMPS, input.stamp) && (input.stamp !== "button" || state.buttonReturns > 0);
  if (!stampsAvailable || typeof input.line !== "string") fail("Choose a stamp and an optional line for the book.");
  const entries = state.guestbook ?? [];
  const note = { visit: room.id, role, at: now, stamp: input.stamp, line: text(input.line, 88) };
  return [note, ...entries.filter((entry) => entry.visit !== note.visit || entry.role !== role)].slice(0, 40);
}

export function editVisitExtras(state, role, input, room, now) {
  if (!room || !online(room[role])) fail("Join your private village together first.");
  if (input.action === "guestbook-write") return { guestbook: writeGuestbook(state, room, role, input, now) };
  if (room[role].area !== "village" || room.hideDash?.endAt && room.hideDash.phase !== "result" ||
      room.bakeCarry && !["idle", "done"].includes(room.bakeCarry.phase) ||
      (room[role].outingId && room[role].outingId === room.outing?.id && !room.outing.saved) || room.benchTea?.seated[role]) fail("Finish what you’re doing before starting another activity.");
  if (input.action.startsWith("seat-")) return { rainSeat: playRainSeat(state.rainSeat, room, role, input, now) };
  if (!roles.every((seat) => online(room[seat]) && room[seat].area === "village")) fail("Wait for both players to arrive in the village.");
  if (input.action.startsWith("tune-")) return { tune: playTune(state.tune, room, role, input, now) };
  const hunt = playButton(state.buttonHunt, room, role, input);
  return { buttonHunt: hunt,
    ...(hunt?.stage === "done" && hunt !== state.buttonHunt ? { buttonReturns: (state.buttonReturns ?? 0) + 1 } : {}) };
}
