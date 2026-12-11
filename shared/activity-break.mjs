import { isBakeActive } from "./bake-carry.mjs";
import { isHideDashActive } from "./hide-dash.mjs";

/** @typedef {"host" | "guest"} BreakSeat */
/** @typedef {{ by: BreakSeat, at: number, ready: Record<BreakSeat, boolean> }} ActivityBreak */
/** @typedef {{ kind: "bake-carry" | "hide-dash" | "keepsake-box", round: number }} RoomRound */
/** @typedef {ActivityBreak & RoomRound} RoomBreak */

const player = (role) => role === "host" || role === "guest";
export const breakPairOnline = (room) => [room?.host, room?.guest].every((p) => p?.socket?.readyState === 1);

/** @returns {ActivityBreak | null} */
export function readActivityBreak(value) {
  if (!player(value?.by) || !Number.isFinite(value.at) || value.at <= 0) return null;
  return { by: value.by, at: value.at, ready: { host: value.ready?.host === true, guest: value.ready?.guest === true } };
}

/** @returns {ActivityBreak} */
export function startActivityBreak(role, now) {
  return { by: role, at: now, ready: { host: false, guest: false } };
}

/** @returns {RoomRound | null} */
export function roomRound(room) {
  if (isBakeActive(room.bakeCarry)) return { kind: "bake-carry", round: room.bakeCarry.round };
  if (isHideDashActive(room.hideDash)) return { kind: "hide-dash", round: room.hideDash.round };
  if (["locks", "cords"].includes(room.keepsakeBox?.phase)) return { kind: "keepsake-box", round: room.keepsakeBox.round };
  return null;
}

/** @returns {RoomBreak | null} */
export function activeRoomBreak(room) {
  const round = roomRound(room);
  const value = room.activityBreak;
  if (!room.guest || !value || !round || round.kind !== value.kind || round.round !== value.round) return null;
  const pause = readActivityBreak(value);
  return pause && { ...round, ...pause };
}

export function playRoomBreak(room, role, message, now) {
  if (!player(role) || !breakPairOnline(room)) return false;
  const round = roomRound(room);
  if (!round || message.kind !== round.kind || message.round !== round.round) return false;
  const pause = activeRoomBreak(room);
  if (message.action === "request" && !pause) {
    room.activityBreak = { ...round, ...startActivityBreak(role, now) };
    for (const seat of ["host", "guest"]) room[seat].speed = 0;
    return true;
  }
  if (message.action !== "ready" || !pause || message.at !== pause.at || pause.ready[role]) return false;
  const ready = { ...pause.ready, [role]: true };
  if (!ready.host || !ready.guest) {
    room.activityBreak = { ...pause, ready };
    return true;
  }
  const elapsed = Math.max(0, now - pause.at);
  const shift = (stamp) => stamp ? stamp + elapsed : 0;
  if (round.kind === "bake-carry") {
    const bake = room.bakeCarry;
    room.bakeCarry = {
      ...bake, ovenAt: shift(bake.ovenAt), walkAt: shift(bake.walkAt),
      menu: bake.menu ? { ...bake.menu, batchAt: shift(bake.menu.batchAt) } : null,
      sampleAt: now, warmupUntil: Math.max(shift(bake.warmupUntil), now + 600),
    };
  } else if (round.kind === "hide-dash") {
    room.hideDash = { ...room.hideDash, endAt: shift(room.hideDash.endAt) };
  } else {
    const box = room.keepsakeBox;
    room.keepsakeBox = { ...box, pulled: { host: shift(box.pulled.host), guest: shift(box.pulled.guest) } };
  }
  room.activityBreak = null;
  return true;
}
