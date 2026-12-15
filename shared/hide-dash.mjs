import { HOUSE_EXIT, HOUSE_VISIT_SCALE, VILLAGE_HOME_DOOR, homeWalkable, straightHomePath, unpackHousePoint } from "./home-geometry.mjs";
import { VILLAGE_SPAWN, straightVillagePath, villagePath } from "./village-world.mjs";

const BELL_SPOTS = [
  { id: "plaza", label: "Plaza bell", x: -1.8, z: 1.6 },
  { id: "cafe", label: "Café door", x: 7, z: -3.1 },
  { id: "garden", label: "Garden gate", x: 6, z: 3.7 },
  { id: "home", label: "Kitty’s porch", x: -7, z: -3.1 },
];
const DOOR = VILLAGE_HOME_DOOR;
export const NIGHT_BEAM_RANGE = 4.8;
export const NIGHT_BEAM_ARC = Math.PI / 5;
const DECOY_TRAILS = [
  { label: "Café path", x: 5.4, z: -3.25, yaw: Math.PI / 2 },
  { label: "Garden path", x: 6, z: 2.2, yaw: 0 },
  { label: "Porch path", x: -7, z: -1.95, yaw: Math.PI },
];
export function nightDecoy(round) {
  return DECOY_TRAILS[(round - 1) % DECOY_TRAILS.length];
}
export function nightBeamYaw(playerYaw, turn) {
  return playerYaw + turn * Math.PI / 4;
}

const HINTS = ["Close by", "Warmer", "Colder"];
const RESULTS = ["ribbon", "bell", "hidden", "time", "called-off", "friend-left", "declined", "expired"];
const PHASES = ["idle", "invite", "hiding", "seeking", "chase", "result"];
export const HIDE_DASH_CHASE_MS = 15000;
export const HIDE_DASH_GRACE_MS = 2000;
const HIDE_MS = 30000;
const SEEK_MS = 75000;
const INVITE_MS = 45000;
const other = (role) => role === "host" ? "guest" : "host";
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function hideDashBell(id) {
  return BELL_SPOTS.find((spot) => spot.id === id);
}

/**
 * @typedef {"host" | "guest"} DashRole
 * @typedef {{
 *   round: number, phase: "idle" | "invite" | "hiding" | "seeking" | "chase" | "result",
 *   hider: DashRole, inviter: DashRole | null, endAt: number, bell: string | null,
 *   hints: number, hint: string | null, result: string | null,
 *   mode: "classic" | "night", beamTurn: number, decoy: boolean
 * }} DashRound
 */

/** @returns {DashRound} */
export function newHideDash() {
  return { round: 0, phase: "idle", hider: "host", inviter: null, endAt: 0, bell: null, hints: 2, hint: null, result: null, mode: "classic", beamTurn: 0, decoy: false };
}

// Validate old and current saved rooms before using a round or exposing its view.
/** @returns {DashRound} */
export function restoreHideDash(value) {
  if (
    !value || !Number.isSafeInteger(value.round) || value.round < 0 ||
    !PHASES.includes(value.phase) || !["host", "guest"].includes(value.hider) ||
    ![null, "host", "guest"].includes(value.inviter) ||
    !Number.isFinite(value.endAt) || value.endAt < 0 ||
    !Number.isInteger(value.hints) || value.hints < 0 || value.hints > 2 ||
    ![null, ...HINTS].includes(value.hint) ||
    ![null, ...RESULTS].includes(value.result) ||
    (value.bell !== null && !hideDashBell(value.bell)) ||
    (value.phase === "chase" && !value.bell) ||
    (value.phase === "invite" && !value.inviter)
  ) return newHideDash();
  const { round, phase, hider, inviter, endAt, bell, hints, hint, result } = value;
  return {
    round, phase, hider, inviter, endAt, bell, hints, hint, result,
    mode: value.mode === "night" ? "night" : "classic",
    beamTurn: Number.isInteger(value.beamTurn) && value.beamTurn >= 0 && value.beamTurn < 8 ? value.beamTurn : 0,
    decoy: value.decoy === true,
  };
}

export function isHideDashActive(round) {
  return !!round && ["hiding", "seeking", "chase"].includes(round.phase);
}

export function hideDashHeld(round, role) {
  return !!round && !!role && (
    (round.phase === "hiding" && role !== round.hider) ||
    (round.phase === "seeking" && role === round.hider)
  );
}

export function hideDashAvailable(room) {
  return room.host?.profile === "nancy" && room.guest?.profile === "melody" &&
    [room.host, room.guest].every((player) => player.hideDashReady && player.socket?.readyState === 1);
}

export function nightAvailable(room) {
  return hideDashAvailable(room) && room.host.detailReady && room.guest.detailReady;
}

export function hideDashView(round, role, available, night = false) {
  return { ...round, available, night, hint: role === round.hider ? null : round.hint };
}

export function activeNightDash(round) {
  return round?.mode === "night" && isHideDashActive(round);
}

// Keep presence and character identity for the call and visit controls.
// Supply a fixed protocol-valid location and a non-renderable area instead of
// allowing any current or historical hider pose into the seeker's snapshots.
export function hideDashActor(snapshot, round, viewer) {
  if (!round || !["hiding", "seeking"].includes(round.phase) ||
      snapshot.id !== round.hider || viewer === round.hider) return snapshot;
  return {
    ...snapshot, ...VILLAGE_SPAWN, area: "hidden", speed: 0, yaw: 0,
    holding: null, tool: null, gesture: { id: 0, kind: "wave" },
    ...("destination" in snapshot && { destination: null }),
  };
}

export function hideDashAllowsMove(round, player, target) {
  if (!isHideDashActive(round)) return true;
  if (activeNightDash(round) && target.area !== "village") return false;
  if (hideDashHeld(round, player.id))
    return target.area === player.area && gap(player, target) < 0.002;
  if (!["village", "home"].includes(target.area)) return false;
  if (target.area === "home") {
    const point = unpackHousePoint(target);
    if (!homeWalkable(point.x, point.z)) return false;
  }
  if (player.area !== target.area)
    return gap(player, DOOR) < 2 && gap(target, DOOR) < 2;
  return true;
}

export function hideDashCanCatch(seeker, hider, discovery = false) {
  if (!seeker || !hider || seeker.area !== hider.area || seeker.dashSceneReady === false || hider.dashSceneReady === false)
    return false;
  if (seeker.area === "home") {
    const a = unpackHousePoint(seeker), b = unpackHousePoint(hider);
    return gap(a, b) <= (discovery ? 2 : 1.08) && straightHomePath(a, b);
  }
  return seeker.area === "village" &&
    gap(seeker, hider) <= (discovery ? 2.15 : 1.12) && straightVillagePath(seeker, hider);
}

export function hideDashCanRing(player, bell) {
  if (!player || !bell) return false;
  if (player.area === "home" && bell.id === "home") {
    const point = unpackHousePoint(player);
    return gap(point, HOUSE_EXIT) <= 0.42 && straightHomePath(point, HOUSE_EXIT);
  }
  return player.area === "village" && gap(player, bell) <= 1.15 && straightVillagePath(player, bell);
}

export function litByNightBeam(seeker, hider, turn) {
  if (!seeker || !hider || seeker.area !== "village" || hider.area !== "village" ||
      seeker.dashSceneReady === false || hider.dashSceneReady === false) return false;
  if (gap(seeker, hider) > NIGHT_BEAM_RANGE || !straightVillagePath(seeker, hider)) return false;
  if (gap(seeker, hider) <= 0.83) return true;
  const direction = Math.atan2(hider.x - seeker.x, hider.z - seeker.z);
  const delta = direction - nightBeamYaw(seeker.yaw, turn);
  return Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) <= NIGHT_BEAM_ARC / 2;
}

function nextBell(hider, round, previous, night) {
  if (hider.area === "home") return "home";
  const order = [...BELL_SPOTS.slice(round % BELL_SPOTS.length), ...BELL_SPOTS.slice(0, round % BELL_SPOTS.length)];
  const routes = order.filter((spot) => !night || spot.id !== "home").map((spot) => {
    const path = villagePath(hider, spot);
    let from = hider, length = 0;
    for (const point of path) {
      length += gap(from, point);
      from = point;
    }
    return { id: spot.id, length };
  });
  const fair = routes.filter(({ length }) => length >= 5 && length <= 27);
  return (fair.find(({ id }) => id !== previous) ?? fair[0] ??
    routes.filter(({ length }) => length >= 5).sort((a, b) => a.length - b.length)[0] ??
    routes.sort((a, b) => b.length - a.length)[0]).id;
}

function finish(round, result) {
  return { ...round, phase: "result", result, endAt: 0 };
}
function search(round, now) {
  return { ...round, phase: "seeking", endAt: now + SEEK_MS };
}
export function advanceHideDash(round, room, now) {
  if (!round || ["idle", "result"].includes(round.phase)) return round;
  if (!hideDashAvailable(room) || (round.mode === "night" && !nightAvailable(room))) return finish(round, "friend-left");
  if (now >= round.endAt) {
    if (round.phase === "invite") return finish(round, "expired");
    if (round.phase === "hiding") return search(round, now);
    return finish(round, round.phase === "seeking" ? "hidden" : "time");
  }
  if (round.phase === "seeking") {
    const hider = room[round.hider], seeker = room[other(round.hider)];
    const found = round.mode === "night" ? litByNightBeam(seeker, hider, round.beamTurn) : hideDashCanCatch(seeker, hider, true);
    if (found) return {
      ...round, phase: "chase", bell: nextBell(hider, round.round, round.bell, round.mode === "night"),
      endAt: now + HIDE_DASH_CHASE_MS,
    };
  }
  return round;
}

export function playHideDash(round, room, role, request, now) {
  if (request.round !== round.round) return round;
  if (round.phase === "result" && request.action === "dismiss")
    return { ...round, phase: "idle", result: null };
  if (!hideDashAvailable(room)) return round;
  const inVillage = [room.host, room.guest].every((p) => p.area === "village");
  const benchOccupied = !!(room.benchTea?.seated.host || room.benchTea?.seated.guest);
  if (["invite-hide", "invite-seek", "invite-night-hide", "invite-night-seek", "rematch"].includes(request.action)) {
    if (!["idle", "result"].includes(round.phase) || !inVillage || benchOccupied) return round;
    const mode = request.action === "rematch" ? round.mode :
      request.action.startsWith("invite-night-") ? "night" : "classic";
    if (mode === "night" && !nightAvailable(room)) return round;
    const hider = request.action === "rematch" ? other(round.hider) :
      request.action.endsWith("-hide") ? role : other(role);
    return { ...newHideDash(), mode, bell: round.bell, round: round.round + 1, phase: "invite", inviter: role, hider, endAt: now + INVITE_MS };
  }
  if (round.phase === "invite") {
    if (request.action === "accept" && role !== round.inviter && inVillage && !benchOccupied)
      return { ...round, phase: "hiding", endAt: now + HIDE_MS };
    if (request.action === "decline" && role !== round.inviter) return finish(round, "declined");
    if (request.action === "cancel" && role === round.inviter) return finish(round, "called-off");
  }
  if (isHideDashActive(round) && request.action === "cancel") return finish(round, "called-off");
  if (activeNightDash(round) && role === round.hider && !round.decoy &&
      ["hiding", "seeking"].includes(round.phase) && request.action === "decoy")
    return { ...round, decoy: true };
  if (round.mode === "night" && round.phase === "seeking" && role !== round.hider &&
      ["sweep-left", "sweep-right"].includes(request.action)) {
    const turn = request.action === "sweep-left" ? 7 : 1;
    return { ...round, beamTurn: (round.beamTurn + turn) % 8 };
  }
  if (round.phase === "hiding" && role === round.hider && request.action === "hidden") return search(round, now);
  if (round.phase === "seeking" && role !== round.hider && request.action === "hint" && round.hints) {
    const a = room[role], b = room[round.hider];
    const distance = gap(a, b) / (a.area === "home" ? HOUSE_VISIT_SCALE : 1);
    const hint = a.area !== b.area ? "Colder" : distance < 4 ? "Close by" : distance < 9 ? "Warmer" : "Colder";
    return { ...round, hint, hints: round.hints - 1 };
  }
  if (round.phase === "chase") {
    if (role === round.hider && request.action === "ring" && hideDashCanRing(room[role], hideDashBell(round.bell)))
      return finish(round, "bell");
    if (role !== round.hider && request.action === "catch" &&
        now >= round.endAt - HIDE_DASH_CHASE_MS + HIDE_DASH_GRACE_MS &&
        hideDashCanCatch(room[role], room[round.hider])) return finish(round, "ribbon");
  }
  return round;
}
