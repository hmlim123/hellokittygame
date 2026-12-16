import { VILLAGE_PICNIC, villagePath, villageWalkable } from "./village-world.mjs";
import { text } from "./visit-actors.mjs";

export const OUTING_FOOD = { cookies: "Café cookies", berries: "Berry sandwiches", tart: "Lemon tarts" };
export const OUTING_FLOWERS = { roses: "Pink roses", daisies: "Daisies", lavender: "Lavender" };
export const OUTING_POSES = { wave: "Wave", lean: "Lean in", still: "Stand still", wink: "Wink" };
export const OUTING_FRAMES = { portrait: "Close framing", wide: "Wide framing" };
export const OUTING_MUSIC = { waltz: "Picnic waltz", garden: "Garden melody", quiet: "Quiet picnic" };
export const OUTING_SPOTS = {
  table: { name: "Picnic table", x: VILLAGE_PICNIC.x, z: 5.8, seatZ: VILLAGE_PICNIC.z },
  garden: { name: "Pip’s garden", x: 6.2, z: 7.96, seatZ: 7.32 },
};
export const JOURNAL_STICKERS = { heart: "♡", flower: "✿", star: "✦", ribbon: "🎀" };
export const MEETUP_REPLIES = { coming: "On my way", wait: "Wait here", help: "Need a hand?" };
export const MEETUP_DURATION = 55000;
export const OUTING_PHOTO_LIMIT = 9600;
export const MAX_JOURNAL_ENTRIES = 100;

const has = (object, key) => typeof key === "string" && Object.hasOwn(object, key);
const connected = (p) => p?.socket?.readyState === 1;
const playing = (room) => connected(room.host) && connected(room.guest) &&
  room.host.outingsReady === true && room.guest.outingsReady === true &&
  room.host.area === "village" && room.guest.area === "village";
const emptyReady = () => ({ host: false, guest: false });
export const picnicHost = (outing) => outing?.picnicHost === "host" ? "host" : "guest";
const expressions = (o) => o.expressions ?? { host: o.pose ?? "lean", guest: o.pose ?? "lean" };
const retakeTarget = (o) => o.retake?.at ?? 0;
const outrange = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function outingSeat(spot, role) {
  return { x: spot.x + (role === "guest" ? 0.92 : -0.92), z: spot.seatZ };
}

export function atOutingSeat(player, spot, role) {
  return !!player && !!spot && player.area === "village" &&
    outrange(player, outingSeat(spot, role)) < 0.64 && (player.speed ?? 0) < 0.26;
}

export function outingPhase(outing) {
  if (outing.saved) return "saved";
  if (!outing.food || !outing.spot) return "plan";
  return !outing.served || !outing.flowers || !outing.music ? "setup" : "photo";
}

export function outingView(outing) {
  if (!outing) return null;
  return {
    id: outing.id, started: outing.started, food: outing.food, spot: outing.spot, picnicHost: picnicHost(outing),
    flowers: outing.flowers, music: outing.music, served: outing.served,
    photos: outing.photos.map(({ at }) => at), favorite: outing.favorite, pending: outing.pending, pose: outing.pose ?? "lean",
    expressions: expressions(outing), framing: outing.framing ?? "portrait",
    retake: outing.retake ?? null, work: outing.work ?? null,
    ready: outing.ready, saved: outing.saved, phase: outingPhase(outing),
  };
}

export function restoreOuting(value) {
  return typeof value?.id === "string" && Array.isArray(value.photos)
    ? { ...value, ready: emptyReady() } : null;
}

export function validOutingPhoto(value) {
  return typeof value === "string" && value.length <= OUTING_PHOTO_LIMIT &&
    /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value);
}

export function journalCards(entries) {
  return entries.map(({ image, ...page }) => page);
}

export function writeJournalNote(entries, input, role) {
  const page = entries.find((entry) => entry.id === input.id);
  if (!page || !["host", "guest"].includes(role) || typeof input.note !== "string" ||
      !(input.sticker === null || has(JOURNAL_STICKERS, input.sticker)) ||
      (input.caption !== undefined && typeof input.caption !== "string")) return null;
  const caption = input.caption === undefined ? page.notes[role].caption : text(input.caption, 80);
  const note = { text: text(input.note, 140), sticker: input.sticker, ...(caption ? { caption } : {}) };
  return entries.map((entry) => entry === page ? { ...entry, notes: { ...entry.notes, [role]: note } } : entry);
}

function archive(entries, outing, now) {
  const image = outing.photos.find(({ at }) => at === outing.favorite)?.image;
  if (!image) return null;
  if (entries.some(({ id }) => id === outing.id)) return entries;
  if (entries.length >= MAX_JOURNAL_ENTRIES) return null;
  const note = { text: "", sticker: null };
  return [{
    id: outing.id, at: now, food: outing.food, spot: outing.spot, flowers: outing.flowers,
    music: outing.music, image, picnicHost: picnicHost(outing), notes: { host: note, guest: note },
  }, ...entries];
}

export function playOuting(room, player, message, now, journal, makeId) {
  if (!playing(room) || room.benchTea?.seated.host || room.benchTea?.seated.guest) return null;
  const { action, value } = message;
  const role = player.id;
  const o = room.outing;
  if (action === "start" && (!o || o.saved)) {
    const last = journal.find((page) => page.picnicHost === "host" || page.picnicHost === "guest");
    const rotating = room.host.outingRolesReady && room.guest.outingRolesReady;
    const planner = rotating ? o ? picnicHost(o) : last?.picnicHost === "guest" ? "host" : "guest" : "guest";
    return { outing: {
      id: makeId(), started: now, food: null, spot: null, flowers: null, music: null, served: false,
      picnicHost: planner,
      photos: [], pending: 0, pose: "lean", ready: emptyReady(), favorite: null, saved: false,
    } };
  }
  if (!o || o.id !== message.id || o.saved) return null;
  const phase = outingPhase(o);
  const planning = role === picnicHost(o);
  if (action === "food" && !planning && phase === "plan" && has(OUTING_FOOD, value))
    return { outing: { ...o, food: value } };
  if (action === "spot" && planning && phase === "plan" && has(OUTING_SPOTS, value))
    return { outing: { ...o, spot: value } };

  const spot = OUTING_SPOTS[o.spot];
  if (!atOutingSeat(player, spot, role)) return null;
  if (action === "serve" && !planning && phase === "setup" && !o.served)
    return { outing: { ...o, served: true, work: { ...o.work, [role]: { kind: "food", at: now } } } };
  if (action === "flowers" && planning && phase === "setup" && has(OUTING_FLOWERS, value) && value !== o.flowers)
    return { outing: { ...o, flowers: value, work: { ...o.work, [role]: { kind: "flowers", at: now } } } };
  if (action === "music" && planning && phase === "setup" && has(OUTING_MUSIC, value))
    return { outing: { ...o, music: value } };

  if (phase !== "photo") return null;
  if (action === "unready" && o.ready[role]) return { outing: { ...o, ready: { ...o.ready, [role]: false } } };
  const moment = room.together;
  const elapsed = now - (moment?.at ?? 0);
  const shooting = moment?.shot === "outing" && elapsed < 6200;
  const looks = expressions(o);
  if (!shooting) {
    if (action === "pose" && value !== "wink" && has(OUTING_POSES, value) && (looks.host !== value || looks.guest !== value))
      return { outing: { ...o, pose: value, expressions: { host: value, guest: value }, ready: emptyReady() } };
    if (action === "expression" && has(OUTING_POSES, value) && value !== looks[role])
      return { outing: { ...o, expressions: { ...looks, [role]: value }, ready: emptyReady() } };
    if (action === "framing" && has(OUTING_FRAMES, value) && value !== (o.framing ?? "portrait"))
      return { outing: { ...o, framing: value, ready: emptyReady() } };
    if (action === "retake" && o.photos.some(({ at }) => at === value) && value !== retakeTarget(o))
      return { outing: { ...o, retake: { at: value, by: role }, ready: emptyReady() } };
    if (action === "keep-photo" && o.retake)
      return { outing: { ...o, retake: null, ready: emptyReady() } };
  }
  if (action === "upload" && o.pending === message.at && moment?.shot === "outing" && moment.at === o.pending &&
      elapsed >= 2900 && elapsed < 12000 && validOutingPhoto(message.image) && !o.photos.some(({ at }) => at === o.pending)) {
    const target = moment.retakeAt ?? 0;
    const replacement = target && o.photos.some(({ at }) => at === target);
    if (!replacement && o.photos.length >= 3) return null;
    const frame = { at: o.pending, image: message.image };
    const photos = replacement ? o.photos.map((photo) => photo.at === target ? frame : photo) : [...o.photos, frame];
    const favorite = o.favorite && o.favorite !== target ? o.favorite : frame.at;
    return { outing: { ...o, photos, favorite, retake: retakeTarget(o) === target ? null : o.retake } };
  }
  if (action === "favorite" && !shooting && o.photos.some(({ at }) => at === value))
    return { outing: { ...o, favorite: value } };
  if (action === "save" && !shooting && !o.retake) {
    const entries = archive(journal, o, now);
    return entries ? { outing: { ...o, saved: true }, journal: entries } : null;
  }
  if (action !== "ready" || o.ready[role] || (o.photos.length >= 3 && !o.retake) ||
      (moment?.at && moment.action !== "cancel" && elapsed < (moment.action === "photo" ? 6200 : 4000))) return null;
  const ready = { ...o.ready, [role]: true };
  if (!ready.host || !ready.guest || !atOutingSeat(room.host, spot, "host") || !atOutingSeat(room.guest, spot, "guest"))
    return { outing: { ...o, ready } };
  const at = now + 450;
  const photo = { id: (moment?.id ?? 0) + 1, at, action: "photo", shot: "outing", pose: o.pose ?? "lean",
    expressions: looks, framing: o.framing ?? "portrait", retakeAt: retakeTarget(o),
    weather: moment?.weather ?? "sunshine", baking: moment?.baking ?? "mix" };
  return { outing: { ...o, ready: emptyReady(), pending: at }, photo };
}

export function playMeetup(room, player, input, now) {
  if (!playing(room) || room.hideDash?.endAt) return null;
  const marker = room.meetup;
  if (input.action === "reply" && marker?.at === input.at && marker.at + MEETUP_DURATION > now &&
      marker.from !== player.id && has(MEETUP_REPLIES, input.value)) {
    return { ...marker, reply: input.value };
  }
  const target = { x: input.x, z: input.z };
  if (input.action !== "place" || !Number.isFinite(target.x) || !Number.isFinite(target.z) ||
      !villageWalkable(target.x, target.z) || !villagePath(player, target).length ||
      (marker?.from === player.id && now - marker.at < 2200)) return null;
  return { ...target, at: now, from: player.id, reply: null };
}
