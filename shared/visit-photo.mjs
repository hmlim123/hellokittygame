import { inVillagePhotoRange } from "./village-world.mjs";

export const ALBUM_SHOOTS = Object.freeze([
  { id: /** @type {const} */ ("garden"), title: "Garden portrait", place: "Pip’s garden",
    x: 6, z: 3.45, side: -1, dresser: "host", setups: ["Garden bouquet", "Wildflower baskets"] },
  { id: /** @type {const} */ ("cafe"), title: "Café afternoon", place: "Momo’s café",
    x: 7, z: -0.58, side: 1, dresser: "guest", setups: ["Cookie service", "Tea for two"] },
  { id: /** @type {const} */ ("lanterns"), title: "Lantern evening", place: "Little plaza",
    x: 0, z: 2.65, side: 1, dresser: "host", setups: ["Rose lanterns", "Lavender lanterns"] },
]);

export function albumMark(shot, dresser, option) {
  return { x: shot.x + (dresser ? -0.8 : 0.8) * shot.side,
    z: shot.z + (option === 0 ? -0.36 : 0.36) * shot.side };
}

/** @returns {0 | 1 | null} */
export function markOption(position, shot, dresser) {
  for (const option of /** @type {const} */ ([0, 1])) {
    const mark = albumMark(shot, dresser, option);
    if (Math.hypot(position.x - mark.x, position.z - mark.z) < 0.31) return option;
  }
  return null;
}

const eligible = (actor) => actor?.socket?.readyState === 1 && actor.photoCheck === true;
const village = (actor) => eligible(actor) && actor.area === "village";
const shotFor = (id) => ALBUM_SHOOTS.find((shot) => shot.id === id);

/** @param {unknown} id */
export const visitPhotoId = (id) => id === "quick" || id === "outing" ? id : shotFor(id)?.id;

export function clearPhotoReady(room) {
  for (const actor of [room.host, room.guest]) {
    if (actor) actor.photoReady = null;
  }
}

function stoodStill(actor, ready) {
  if (!village(actor) || (actor.speed ?? 0) >= 0.25) return false;
  if (ready.shot === "quick") return Math.hypot(actor.x - ready.x, actor.z - ready.z) < 0.28;
  const shot = shotFor(ready.shot);
  return shot && markOption(actor, shot, actor.id === shot.dresser) === ready.mark;
}

export function invalidatePhotoReady(actor) {
  if (actor.photoReady && !stoodStill(actor, actor.photoReady)) actor.photoReady = null;
}

export function visitPhotoView(room) {
  if (!eligible(room.host) || !eligible(room.guest)) return null;
  const ready = (actor) => {
    const check = actor.photoReady;
    return check && check.revision === (room.together?.id ?? 0) && stoodStill(actor, check) ? check.shot : null;
  };
  return { host: ready(room.host), guest: ready(room.guest) };
}

export function checkVisitPhoto(room, actor, message, now) {
  const { host, guest } = room;
  if (message.action === "cancel") {
    if (actor.photoReady?.shot !== message.shot) return null;
    actor.photoReady = null;
    return { changed: true };
  }
  const revision = room.together?.id ?? 0;
  const id = visitPhotoId(message.shot);
  if (message.action !== "ready" || message.revision !== revision || !id || id === "outing" ||
      !village(host) || !village(guest) || !inVillagePhotoRange(host, guest) ||
      (actor.speed ?? 0) >= 0.25 || room.benchTea?.seated.host || room.benchTea?.seated.guest) return null;
  const shot = shotFor(id);
  const mark = shot ? markOption(actor, shot, actor.id === shot.dresser) : null;
  if (shot && mark === null) return null;
  const pose = ["wave", "lean", "still"].includes(message.pose) ? message.pose : "wave";
  actor.photoReady = { shot: id, revision, x: actor.x, z: actor.z, mark, pose, readyAt: now };
  const view = visitPhotoView(room);
  if (view?.host !== id || view?.guest !== id) return { changed: true };
  const photographer = shot ? (shot.dresser === "host" ? guest : host)
    : host.photoReady.readyAt <= guest.photoReady.readyAt ? host : guest;
  const photo = { id: revision + 1, action: "photo", at: now + 400, shot: id, pose: photographer.photoReady.pose };
  clearPhotoReady(room);
  return { changed: true, photo };
}
