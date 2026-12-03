import { straightHomePath, unpackHousePoint } from "./home-geometry.mjs";

export const BOX_MARKS = [
  { id: "moon", label: "Moon", icon: "☾" },
  { id: "star", label: "Star", icon: "✦" },
  { id: "heart", label: "Heart", icon: "♥" },
  { id: "flower", label: "Flower", icon: "✿" },
  { id: "bow", label: "Bow", icon: "🎀" },
];
export const KEEPSAKE_STATIONS = {
  host: { note: { x: -3.65, z: -0.05, label: "Sofa note" }, lock: { x: 1.65, z: 3.75, label: "Desk lock" }, cord: { x: -0.7, z: 0.95, label: "Left cord" } },
  guest: { note: { x: 3.57, z: -2.7, label: "Kitchen note" }, lock: { x: 4.9, z: 3.85, label: "Wardrobe lock" }, cord: { x: 0.7, z: 0.95, label: "Right cord" } },
};
export const KEEPSAKE_BOX = { x: 0, z: 0.95 };
export const CORD_MS = 5000;
const ROLES = ["host", "guest"];
const PHASES = ["idle", "invite", "locks", "cords", "opening", "open"];
const MARKS = BOX_MARKS.map((mark) => mark.id);
const other = (role) => role === "host" ? "guest" : "host";
const blank = (value) => ({ host: value, guest: value });

export function newKeepsakeBox() {
  return {
    round: 0, phase: "idle", inviter: null, variant: 0, read: blank(false), shared: blank(false),
    marks: { host: [], guest: [] }, solved: blank(false), misses: blank(0),
    pulled: blank(0), openAt: 0,
  };
}

export function restoreKeepsakeBox(value) {
  if (!value || !PHASES.includes(value.phase) || !Number.isSafeInteger(value.round) || value.round < 0 ||
      !Number.isSafeInteger(value.variant) || value.variant < 0 || value.variant > 19 ||
      ![null, ...ROLES].includes(value.inviter) || !Number.isFinite(value.openAt)) return newKeepsakeBox();
  const { round, phase, variant, inviter, openAt } = value;
  const state = { ...newKeepsakeBox(), round, phase, variant, inviter, openAt };
  for (const role of ROLES) {
    for (const key of ["read", "shared", "solved"]) state[key][role] = value[key]?.[role] === true;
    const marks = value.marks?.[role];
    state.marks[role] = Array.isArray(marks) ? marks.filter((mark) => MARKS.includes(mark)).slice(0, 3) : [];
    state.misses[role] = Math.min(99, Math.max(0, Number(value.misses?.[role]) || 0));
    state.pulled[role] = Number.isFinite(value.pulled?.[role]) ? value.pulled[role] : 0;
  }
  return state;
}

export function keepsakePair(room) {
  return room.host?.profile === "nancy" && room.guest?.profile === "melody" &&
    [room.host, room.guest].every((player) => player.detailReady && player.socket?.readyState === 1);
}

export function atKeepsakeStation(player, spot) {
  if (!player || player.area !== "home" || !spot) return false;
  const point = unpackHousePoint(player);
  return Math.hypot(spot.x - point.x, spot.z - point.z) <= 0.72 && straightHomePath(point, spot);
}

export function keepsakeCombination(variant, role) {
  const offset = (variant + (role === "host" ? 0 : 2)) % MARKS.length;
  const step = 1 + (Math.floor(variant / MARKS.length) % (MARKS.length - 1));
  return [0, 1, 2].map((index) => MARKS[(offset + index * step) % MARKS.length]);
}

function involvingPlayer(state, field, role, value) {
  return { ...state, [field]: { ...state[field], [role]: value } };
}

export function advanceKeepsakeBox(state, room, now) {
  if (!state) return state;
  if (state.phase === "opening" && now >= state.openAt) return { ...state, phase: "open" };
  if (state.phase === "cords" && ROLES.some((role) => state.pulled[role] > 0 &&
      (state.pulled[role] <= now || !keepsakePair(room) || !atKeepsakeStation(room[role], KEEPSAKE_STATIONS[role].cord)))) {
    const pulled = { ...state.pulled };
    for (const role of ROLES) {
      if (pulled[role] <= now || !keepsakePair(room) ||
          !atKeepsakeStation(room[role], KEEPSAKE_STATIONS[role].cord)) pulled[role] = 0;
    }
    return { ...state, pulled };
  }
  return state;
}

export function playKeepsakeBox(state, room, role, request, now, nextVariant) {
  if (state.round !== request.round || !ROLES.includes(role)) return state;
  const { action, mark } = request;
  if (action === "cancel" && state.phase !== "opening")
    return state.phase === "idle" ? state : { ...newKeepsakeBox(), round: state.round, variant: state.variant };
  if (!keepsakePair(room) || !ROLES.every((id) => room[id].area === "home")) return state;
  if (action === "invite" && ["idle", "open"].includes(state.phase)) {
    return { ...newKeepsakeBox(), round: state.round + 1, variant: nextVariant(), phase: "invite", inviter: role };
  }
  if (state.phase === "invite" && role !== state.inviter && action === "accept")
    return { ...state, phase: "locks", inviter: null };

  const spot = KEEPSAKE_STATIONS[role];
  if (state.phase === "locks") {
    if (action === "read" && !state.read[role] && atKeepsakeStation(room[role], spot.note))
      return involvingPlayer(state, "read", role, true);
    if (action === "share" && state.read[role] && !state.shared[role])
      return involvingPlayer(state, "shared", role, true);
    if (!state.solved[role] && atKeepsakeStation(room[role], spot.lock)) {
      if (action === "clear" && state.marks[role].length) return involvingPlayer(state, "marks", role, []);
      if (action === "mark" && MARKS.includes(mark)) {
        const marks = [...state.marks[role], mark];
        if (marks.length < 3) return involvingPlayer(state, "marks", role, marks);
        if (!keepsakeCombination(state.variant, role).every((id, index) => marks[index] === id))
          return involvingPlayer(involvingPlayer(state, "marks", role, []), "misses", role, Math.min(99, state.misses[role] + 1));
        const solved = involvingPlayer(involvingPlayer(state, "marks", role, marks), "solved", role, true);
        return solved.solved[other(role)] ? { ...solved, phase: "cords" } : solved;
      }
    }
  }
  if (state.phase === "cords" && action === "pull" && !state.pulled[role] && atKeepsakeStation(room[role], spot.cord)) {
    const pulling = involvingPlayer(state, "pulled", role, now + CORD_MS);
    if (pulling.pulled[other(role)] > now && atKeepsakeStation(room[other(role)], KEEPSAKE_STATIONS[other(role)].cord))
      return { ...pulling, phase: "opening", openAt: now + 1050 };
    return pulling;
  }
  return state;
}

export function keepsakeBoxView(state, role, available) {
  const peer = other(role);
  return {
    round: state.round, phase: state.phase, inviter: state.inviter, available,
    note: state.read[role] ? keepsakeCombination(state.variant, peer) : [],
    received: state.shared[peer] ? keepsakeCombination(state.variant, role) : [],
    marks: state.marks[role], solved: state.solved, read: state.read, shared: state.shared,
    misses: state.misses[role], pulled: state.pulled, openAt: state.openAt,
  };
}
