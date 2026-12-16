import { activeRoomBreak, playRoomBreak } from "./activity-break.mjs";
import { atOutingSeat, MAX_JOURNAL_ENTRIES, OUTING_FRAMES, OUTING_POSES, OUTING_SPOTS, playMeetup, playOuting } from "./picnic-outing.mjs";
import { checkVisitPhoto, invalidatePhotoReady, visitPhotoId, visitPhotoView } from "./visit-photo.mjs";
import { atServiceSpot, serviceCounter, serviceSeat, ovenHeat, bakeProgressChanged, isBakeActive, newBakeCarry, pauseBakeCarry, playBakeCarry, trackBakeCarry } from "./bake-carry.mjs";
import { advanceKeepsakeBox, newKeepsakeBox, playKeepsakeBox } from "./keepsake-box.mjs";
import {
  advanceHideDash, hideDashAllowsMove, hideDashHeld, isHideDashActive, newHideDash, playHideDash,
} from "./hide-dash.mjs";
import { visitVoiceSignal } from "./visit-voice.mjs";
import { validVisitDestination } from "./visit-destinations.mjs";
import { randomBytes, randomInt } from "node:crypto";
import {
  VILLAGE_ACTIONS,
  VILLAGE_PICNIC,
  inVillagePhotoRange,
  villageWalkable,
  moveVillage,
  villagePath,
} from "./village-world.mjs";
import { text, appearance, yaw } from "./visit-actors.mjs";
import {
  atPostcardStop,
  nextPostcardStop,
  newPostcardWalk,
  postcardStop,
} from "./postcard-walk.mjs";
import { atLanternPlaza, lanternColor, newLanternEvening } from "./lantern-evening.mjs";
import { atClueStop, CLUE_STOPS, clueStop, newClueTrail } from "./clue-trail.mjs";
import { newPetalMatch, petal } from "./petal-match.mjs";
import { atTeaBenchSeat, BENCH_TOAST_MS, newBenchTea, standAtTeaBench } from "./bench-tea.mjs";
import { atMarketSpot, newVillageMarket, playVillageMarket } from "./village-market.mjs";

const newTogetherMoment = () => ({
  id: 0,
  action: "wave",
  at: 0,
  weather: "sunshine",
  baking: "mix",
  pose: "wave",
});

const togetherActions = [
  "wave", "highfive", "celebrate", "stir", "decorate", "present",
  "photo", "cancel", "sunshine", "sunset", "rain",
];
export function restoreTogetherMoment(value) {
  if (
    !value ||
    !Number.isSafeInteger(value.id) ||
    value.id < 0 ||
    !Number.isFinite(value.at) ||
    !togetherActions.includes(value.action) ||
    !["sunshine", "sunset", "rain"].includes(value.weather) ||
    !["mix", "decorate", "ready"].includes(value.baking) ||
    !["wave", "lean", "still"].includes(value.pose)
  )
    return null;
  const { id, action, at, weather, baking, pose } = value;
  const shot = action === "photo" ? visitPhotoId(value.shot) : null;
  const result = { id, action, at, weather, baking, pose, ...(shot ? { shot } : {}) };
  if (shot !== "outing") return result;
  const looks = value.expressions;
  return {
    ...result,
    ...(Object.hasOwn(OUTING_POSES, looks?.host) && Object.hasOwn(OUTING_POSES, looks?.guest)
      ? { expressions: { host: looks.host, guest: looks.guest } } : {}),
    ...(Object.hasOwn(OUTING_FRAMES, value.framing) ? { framing: value.framing } : {}),
    ...(Number.isSafeInteger(value.retakeAt) && value.retakeAt > 0 ? { retakeAt: value.retakeAt } : {}),
  };
}

function bothInVillage(room) {
  return room.host?.socket?.readyState === 1 &&
    room.guest?.socket?.readyState === 1 &&
    room.host.area === "village" &&
    room.guest.area === "village";
}

/** One authoritative action implementation for both Node and free Cloudflare hosting. */
export function applyVisitAction({
  room,
  player,
  m,
  now,
  connection,
  send,
  broadcast,
  dirty,
  fail,
  ws,
  endRoom,
  readJournal = () => [],
  saveJournal = () => {},
  saveCafePicnic = () => {},
  deliveryPaused = false,
}) {
  const updateDash = (next) => {
    if (!next || next === room.hideDash) return false;
    room.hideDash = next;
    dirty(true);
    return true;
  };
  const paused = activeRoomBreak(room);
  if (!paused && room.hideDash?.endAt && updateDash(advanceHideDash(room.hideDash, room, now()))) broadcast(room);

  const updateBox = (next) => {
    if (!next || next === room.keepsakeBox) return false;
    room.keepsakeBox = next;
    dirty(true);
    return true;
  };
  if (!paused && ["cords", "opening"].includes(room.keepsakeBox?.phase) &&
      updateBox(advanceKeepsakeBox(room.keepsakeBox, room, now()))) broadcast(room);

  if (m.type === "activity-break") {
    if (playRoomBreak(room, player.id, m, now())) {
      dirty(true);
      broadcast(room);
    }
    return;
  }
  if ((paused || deliveryPaused && m.type === "move") && !["voice", "chat", "appearance", "leave", "end"].includes(m.type)) {
    if (m.type === "move") {
      if (player.area !== m.area || Math.hypot(player.x - m.x, player.z - m.z) > 0.015)
        send(ws, { type: "correction", x: player.x, z: player.z, yaw: player.yaw });
      return;
    }
    if (m.type !== paused?.kind || m.action !== "cancel" || m.round !== paused.round) return;
    room.activityBreak = null;
  }
  const playingBake = isBakeActive(room.bakeCarry);
  const reservingBake = playingBake || room.bakeCarry?.phase === "invite";
  if (m.type === "bake-carry") {
    const current = pauseBakeCarry(room.bakeCarry ?? newBakeCarry(), room, now());
    const occupied = room.hideDash?.endAt || ["invite", "locks", "cords", "opening"].includes(room.keepsakeBox?.phase);
    // A canceled round is always clearable, even when another activity starts.
    if (occupied && m.action !== "cancel") return;
    const time = now();
    const next = playBakeCarry(current, room, player.id, m, time);
    if (current.phase === "close-picnic" && next.phase === "done")
      saveCafePicnic(room.id, next, time);
    if ((room.bakeCarry && room.bakeCarry !== next) || (!room.bakeCarry && next.phase !== "idle")) {
      room.bakeCarry = next;
      dirty(true);
      broadcast(room);
    }
    return;
  }
  if (m.type === "keepsake-box") {
    if (room.hideDash?.endAt || reservingBake) return;
    const state = room.keepsakeBox ?? newKeepsakeBox();
    const next = playKeepsakeBox(state, room, player.id, m, now(), () => (state.variant + randomInt(1, 20)) % 20);
    if (next !== state && updateBox(next)) broadcast(room);
    return;
  }
  if (m.type === "hide-dash") {
    if (reservingBake || ["invite", "locks", "cords", "opening"].includes(room.keepsakeBox?.phase)) return;
    const next = playHideDash(room.hideDash ?? newHideDash(), room, player.id, m, now());
    // Idle, unsupported requests from older clients need no checkpoint.
    if (next.round && updateDash(next)) broadcast(room);
    return;
  }
  const playingDash = isHideDashActive(room.hideDash);
  if ((playingDash || playingBake) && !["move", "voice", "chat", "appearance", "leave", "end"].includes(m.type)) return;

  if (m.type === "outing") {
    if (!player.outingsReady || reservingBake || room.hideDash?.endAt ||
        room.host.profile !== "nancy" || room.guest?.profile !== "melody") return;
    if (m.action === "join" || m.action === "pause") {
      const outing = room.outing;
      if (!outing || m.id !== outing.id || player.area !== "village") return;
      const active = m.action === "join" ? outing.id : null;
      if (player.outingId === active) return;
      player.outingId = active;
      if (!active && outing.ready[player.id]) {
        outing.ready[player.id] = false;
        dirty(true);
      }
      broadcast(room);
      return;
    }
    if (m.action === "thumbnail") {
      const o = room.outing;
      const frame = o?.id === m.id && o.photos.find(({ at }) => at === m.at);
      if (frame) send(ws, { type: "outing-thumbnail", id: o.id, ...frame });
      return;
    }
    const journal = ["start", "save"].includes(m.action) ? readJournal() : [];
    if (m.action === "save" && journal.length >= MAX_JOURNAL_ENTRIES && !journal.some((entry) => entry.id === m.id)) {
      fail("Your journal already has 100 picnics. Your earlier pages are still available.");
      return;
    }
    const next = playOuting(room, player, m, now(), journal,
      () => `${room.id}-${randomBytes(4).toString("hex")}`);
    if (!next) return;
    if (next.journal) saveJournal(next.journal);
    room.outing = next.outing;
    if (m.action === "start") player.outingId = next.outing.id;
    if (next.photo) room.together = next.photo;
    dirty(true);
    broadcast(room);
  } else if (m.type === "meetup") {
    const marker = playMeetup(room, player, m, now());
    if (!marker) return;
    room.meetup = marker;
    broadcast(room);
  } else if (m.type === "voice") {
    const peer = player === room.host ? room.guest : room.host;
    if (room.host?.profile !== "nancy" || room.guest?.profile !== "melody" || !peer?.socket) return;
    const signal = visitVoiceSignal(m);
    if (signal) send(peer.socket, signal);
  } else if (m.type === "cafe-oven") {
    const moment = room.together;
    if (player.id !== "host" || !bothInVillage(room) || moment?.baking !== "ready" ||
        !atServiceSpot(player, serviceCounter("host"), 0.64) || !["warming", "out"].includes(m.stage)) return;
    const oven = room.cafeOven;
    const time = now();
    if (m.stage === "warming" ? oven?.revision === moment.id :
        oven?.revision !== moment.id || oven.stage !== "warming" || time - oven.at < 3400) return;
    room.cafeOven = { revision: moment.id, stage: m.stage, at: time };
    broadcast(room);
  } else if (m.type === "photo-check") {
    const previous = room.together ?? newTogetherMoment();
    const time = now();
    const duration = previous.action === "photo" ? 6000 :
      ["stir", "decorate", "highfive"].includes(previous.action) ? 4000 : 3000;
    if (m.action !== "cancel" && previous.action !== "cancel" && time < previous.at + duration) return;
    const next = checkVisitPhoto(room, player, m, time);
    if (!next) return;
    if (next.photo) {
      room.together = { ...previous, ...next.photo };
      dirty();
    }
    broadcast(room);
  } else if (m.type === "together") {
    const both =
      room.host?.socket?.readyState === 1 &&
      room.guest?.socket?.readyState === 1;
    if (!both) {
      fail("Wait until you are both here before starting together.");
      return;
    }
    if (!togetherActions.includes(m.action)) return;
    const previous = room.together ?? newTogetherMoment();
    if (m.revision !== previous.id) {
      fail("Your shared activity changed. Try again.");
      return;
    }
    const weather = ["sunshine", "sunset", "rain"].includes(m.action);
    if (!weather && m.action !== "cancel" && (room.benchTea?.seated.host || room.benchTea?.seated.guest)) {
      fail("Stand up from the tea bench together first.");
      return;
    }
    if (m.action === "photo" && visitPhotoView(room)) return;
    if (m.action === "photo" && (!bothInVillage(room) || !inVillagePhotoRange(room.host, room.guest))) {
      fail("Walk closer to your partner so you can both fit in the photo.");
      return;
    }
    if (["stir", "decorate", "present"].includes(m.action)) {
      const expected = {
        stir: ["host", "mix"],
        decorate: ["guest", "decorate"],
        present: ["host", "ready"],
      }[m.action];
      if (player.id !== expected[0] || previous.baking !== expected[1]) {
        fail("Follow your partner’s baking step first.");
        return;
      }
    }
    if (
      previous.action !== "cancel" &&
      now() <
        previous.at +
          (previous.action === "photo" ? 6000
            : ["stir", "decorate", "highfive"].includes(previous.action) ? 4000 : 3000) &&
      !["cancel", "sunshine", "sunset", "rain"].includes(m.action)
    ) {
      fail("Let this little moment finish first.");
      return;
    }
    room.together = {
      ...previous,
      id: previous.id + 1,
      action: weather ? previous.action : m.action,
      at: weather ? previous.at : now() + 400,
      weather: weather ? m.action : previous.weather,
      ...(!weather && { shot: undefined }),
      baking:
        m.action === "stir"
          ? "decorate"
          : m.action === "decorate"
            ? "ready"
            : m.action === "present"
              ? "mix"
              : previous.baking,
      pose:
        m.action === "photo" && ["wave", "lean", "still"].includes(m.pose)
          ? m.pose
          : previous.pose,
    };
    if (m.action === "present") {
      room.picnic[1] = true;
      room.picnicTasted = {};
      room.picnicWork = { ...room.picnicWork, [player.id]: { slot: 1, at: now() } };
    }
    broadcast(room);
    dirty();
  } else if (m.type === "postcard-walk") {
    if (!bothInVillage(room)) {
      fail("Come back to the village together to continue your postcard.");
      return;
    }
    const walk = room.postcardWalk ?? newPostcardWalk();
    const role = player.id;
    if (role !== "host" && role !== "guest") return;
    // Independent choices can cross on the wire. Stamps and resets still
    // require the exact shared state, because they advance the whole walk.
    const firstRevision = m.action === "choose" ? walk.roleRevisions[role] : walk.revision;
    if (
      !Number.isSafeInteger(m.revision) || m.revision < firstRevision || m.revision > walk.revision
    ) {
      fail("Your postcard changed. Check the current stop and try again.");
      return;
    }

    let next;
    const revision = walk.revision + 1;
    if (m.action === "choose") {
      const stop = postcardStop(m.stop);
      if (!stop || (walk.host && walk.guest)) return;
      const partner = role === "host" ? walk.guest : walk.host;
      if (stop.id === partner) {
        fail("Choose a different stop so your postcard has two stamps.");
        return;
      }
      if (stop.id === walk[role]) return;
      next = { ...walk, [role]: stop.id, roleRevisions: { ...walk.roleRevisions, [role]: revision } };
    } else if (m.action === "stamp") {
      const stop = nextPostcardStop(walk);
      if (!stop || stop.id !== m.stop) return;
      if (![room.host, room.guest].every((actor) => atPostcardStop(actor, stop))) {
        fail("Walk to this stop together before adding its stamp.");
        return;
      }
      const stamps = walk.stamps + 1;
      next = { ...walk, stamps, completedAt: stamps === 2 ? now() : null };
    } else if (m.action === "reset") {
      if (role !== "host" || walk.stamps !== 2) return;
      next = newPostcardWalk(revision);
    } else return;

    room.postcardWalk = { ...next, revision };
    broadcast(room);
    dirty();
  } else if (m.type === "lantern-evening") {
    if (!bothInVillage(room)) {
      fail("Come back to the village together to light your lanterns.");
      return;
    }
    const evening = room.lanternEvening ?? newLanternEvening();
    const role = player.id;
    if (role !== "host" && role !== "guest") return;
    const firstRevision = m.action === "reset" ? evening.revision : evening.roleRevisions[role];
    if (
      !Number.isSafeInteger(m.revision) || m.revision < firstRevision || m.revision > evening.revision
    ) {
      fail("Your lanterns changed. Check the plaza and try again.");
      return;
    }
    const lantern = evening[role];
    const revision = evening.revision + 1;
    const roleRevisions = { ...evening.roleRevisions, [role]: revision };
    let next;

    if (m.action === "choose") {
      const color = lanternColor(m.color);
      if (!color || lantern.lit || color === lantern.color) return;
      next = { ...evening, [role]: { color, lit: false }, roleRevisions };
    } else if (m.action === "light") {
      if (lantern.lit || !evening.host.color || !evening.guest.color) return;
      if (![room.host, room.guest].every(atLanternPlaza)) {
        fail("Meet your partner at the plaza before lighting the lanterns.");
        return;
      }
      next = { ...evening, [role]: { ...lantern, lit: true }, roleRevisions };
      if (next.host.lit && next.guest.lit) {
        const previous = room.together ?? newTogetherMoment();
        room.together = { ...previous, id: previous.id + 1, weather: "sunset" };
      }
    } else if (m.action === "reset") {
      if (role !== "host" || !evening.host.lit || !evening.guest.lit) return;
      next = newLanternEvening(revision);
    } else return;

    room.lanternEvening = { ...next, revision };
    broadcast(room);
    dirty();
  } else if (m.type === "clue-trail") {
    if (!bothInVillage(room)) {
      fail("Meet in the village before continuing your clue trail.");
      return;
    }
    const trail = room.clueTrail ?? newClueTrail();
    const role = player.id;
    if ((role !== "host" && role !== "guest") || m.round !== trail.round) return;
    const own = trail[role];
    const partner = trail[role === "host" ? "guest" : "host"];
    const revision = trail.revision + 1;
    let next;
    if (m.action === "start") {
      if (trail.target && !(own.searched && partner.searched)) return;
      const available = CLUE_STOPS.filter((stop) => stop.id !== trail.target);
      const target = available[randomInt(available.length)].id;
      next = newClueTrail(target, trail.round + 1, revision);
    } else {
      if (!trail.target) return;
      if (m.action === "share" && !own.shared) {
        next = { ...trail, [role]: { ...own, shared: true } };
      } else if (m.action === "guess" && own.shared && partner.shared && !trail.solved) {
        const guess = clueStop(m.stop)?.id;
        if (!guess || guess === own.guess) return;
        next = {
          ...trail, [role]: { ...own, guess },
          solved: guess === trail.target && partner.guess === guess,
        };
      } else if (m.action === "search" && trail.solved && !own.searched) {
        const stop = clueStop(trail.target);
        if (![room.host, room.guest].every((actor) => atClueStop(actor, stop))) {
          fail("Come to the landmark together before searching.");
          return;
        }
        next = { ...trail, [role]: { ...own, searched: true } };
      } else return;
    }
    room.clueTrail = { ...next, revision };
    broadcast(room);
    dirty();
  } else if (m.type === "petal-match") {
    if (!bothInVillage(room)) {
      fail("Meet in the village before picking petals together.");
      return;
    }
    const match = room.petalMatch ?? newPetalMatch();
    const role = player.id;
    if ((role !== "host" && role !== "guest") || m.round !== match.round) return;
    const revision = match.revision + 1;
    if (m.action === "start" && (!match.round || (match.host && match.guest))) {
      room.petalMatch = newPetalMatch(match.round + 1, revision, match.matches);
    } else if (m.action === "pick" && match.round && !match[role]) {
      const choice = petal(m.choice);
      if (!choice) return;
      const other = role === "host" ? match.guest : match.host;
      room.petalMatch = { ...match, [role]: choice, revision, matches: match.matches + Number(choice === other) };
    } else return;
    broadcast(room);
    dirty();
  } else if (m.type === "village-market") {
    const role = player.id;
    if (role !== "host" && role !== "guest") return;
    if (!bothInVillage(room) || !atMarketSpot(room.host, "host") || !atMarketSpot(room.guest, "guest")) {
      fail("Take your places at the market stall together first.");
      return;
    }
    const market = room.villageMarket ?? newVillageMarket();
    const next = playVillageMarket(market, role, m);
    if (next === market) return;
    room.villageMarket = next;
    broadcast(room);
    dirty();
  } else if (m.type === "bench-tea") {
    const role = player.id;
    if (role !== "host" && role !== "guest") return;
    const tea = room.benchTea ?? newBenchTea();
    const revision = tea.revision + 1;
    if (m.action === "stand") {
      if (!tea.seated[role]) return;
      room.benchTea = standAtTeaBench(tea, role);
    } else if (m.action === "sit") {
      if (!bothInVillage(room) || tea.seated[role] || !atTeaBenchSeat(player, role)) return;
      const moment = room.together;
      const duration = moment?.action === "photo" ? 6000 :
        ["stir", "decorate", "highfive"].includes(moment?.action) ? 4000 : 3000;
      if (moment?.at && moment.action !== "cancel" && now() < moment.at + duration) {
        fail("Let the shared activity finish before sitting down.");
        return;
      }
      room.benchTea = { ...tea, revision, seated: { ...tea.seated, [role]: true } };
    } else if (m.action === "ready") {
      if (!bothInVillage(room) || !tea.seated.host || !tea.seated.guest ||
          !atTeaBenchSeat(room.host, "host") || !atTeaBenchSeat(room.guest, "guest") ||
          m.toastAt !== tea.toastAt || tea.ready[role] ||
          (tea.toastAt > 0 && now() < tea.toastAt + BENCH_TOAST_MS)) return;
      const ready = { ...tea.ready, [role]: true };
      room.benchTea = ready.host && ready.guest
        ? { ...tea, revision, ready: { host: false, guest: false }, toastAt: now() + 400 }
        : { ...tea, revision, ready };
    } else return;
    broadcast(room);
    dirty();
  } else if (m.type === "move") {
    if (
      ![m.x, m.z, m.yaw].every(
        (v) => typeof v === "number" && Number.isFinite(v),
      )
    ) {
      fail("That step could not be followed.");
      return;
    }
    if ((playingDash && !hideDashAllowsMove(room.hideDash, player, m)) || (playingBake && m.area !== "village")) {
      send(ws, { type: "correction", x: player.x, z: player.z, yaw: player.yaw });
      return;
    }
    if (playingDash && hideDashHeld(room.hideDash, player.id)) return;
    const t = now(),
      elapsed = Math.max(0, t - player.lastMove) / 1000;
    player.budget = Math.min(1.8, player.budget + elapsed * 3.4);
    player.lastMove = t;
    const distance = Math.hypot(m.x - player.x, m.z - player.z);
    if (distance > player.budget + 0.03 || !villageWalkable(m.x, m.z)) {
      send(ws, {
        type: "correction",
        x: player.x,
        z: player.z,
        yaw: player.yaw,
      });
      return;
    }
    let next = moveVillage(player, m.x - player.x, m.z - player.z),
      travelled = distance;
    if (Math.hypot(next.x - m.x, next.z - m.z) > 0.12) {
      // A packet can span a turn around a friend or a building corner.
      // Validate the reachable route, charging its full walking distance,
      // rather than treating the straight chord as a walk through a wall.
      const route = villagePath(player, m);
      let from = player;
      travelled = 0;
      for (const point of route) {
        travelled += Math.hypot(point.x - from.x, point.z - from.z);
        from = point;
      }
      if (!route.length || travelled > player.budget + 0.03) {
        send(ws, {
          type: "correction",
          x: player.x,
          z: player.z,
          yaw: player.yaw,
        });
        return;
      }
      next = { x: m.x, z: m.z };
    }
    player.budget = Math.max(0, player.budget - travelled);
    player.area = ["village", "home", "story"].includes(m.area)
      ? m.area
      : "village";
    if (player.area !== "village") player.outingId = null;
    player.destination = player.area === "village" && !playingDash && validVisitDestination(m.destination) ? m.destination : null;
    player.dashSceneReady = m.dashSceneReady !== false;
    player.holding = ["parcel", "cup"].includes(m.holding) ? m.holding : null;
    player.tool = m.tool === "watering" ? "watering" : null;
    player.speed =
      distance > 0.015 && player.area === "village"
        ? Math.min(2.8, travelled / Math.max(0.05, elapsed))
        : 0;
    player.x = next.x;
    player.z = next.z;
    player.yaw = yaw(m.yaw);
    invalidatePhotoReady(player);
    if (room.outing?.ready[player.id] && !atOutingSeat(player, OUTING_SPOTS[room.outing.spot], player.id)) {
      room.outing.ready[player.id] = false;
      dirty(true);
    }
    const tea = room.benchTea;
    const leftBench = tea?.seated[player.id] && !atTeaBenchSeat(player, player.id);
    if (leftBench)
      room.benchTea = standAtTeaBench(tea, player.id);
    if (room.hideDash?.endAt) updateDash(advanceHideDash(room.hideDash, room, t));
    if (room.keepsakeBox?.phase === "cords") updateBox(advanceKeepsakeBox(room.keepsakeBox, room, t));
    const priorBake = room.bakeCarry;
    const nextBake = trackBakeCarry(priorBake, room, t);
    if (nextBake && nextBake !== priorBake) room.bakeCarry = nextBake;
    const bakeMilestone = bakeProgressChanged(priorBake, nextBake);
    broadcast(room);
    if (leftBench || bakeMilestone || distance > 0.01) dirty(leftBench || bakeMilestone);
  } else if (m.type === "appearance") {
    player.appearance = appearance(m.appearance);
    broadcast(room);
    dirty();
  } else if (m.type === "chat") {
    const line = text(m.text, 240);
    connection.chats = connection.chats.filter((t) => now() - t < 10000);
    if (!line) return;
    if (connection.chats.length >= 4) {
      fail("A little pause between messages, please.");
      return;
    }
    connection.chats.push(now());
    room.chat.push({
      id: randomBytes(8).toString("hex"),
      role: player.id,
      name: player.name,
      text: line,
    });
    room.chat = room.chat.slice(-20);
    broadcast(room);
    dirty();
  } else if (m.type === "gesture") {
    if (
      ![
        "wave",
        "dance",
        "softHappy",
        "bow",
        "sip",
        "handoff",
        "present",
      ].includes(m.kind)
    )
      return;
    // A new performance supersedes a stale inferred speed. Fresh movement
    // packets still interrupt it when the player actually walks away.
    player.speed = 0;
    player.gesture = { id: player.gesture.id + 1, kind: m.kind };
    broadcast(room);
  } else if (m.type === "water") {
    const bed = VILLAGE_ACTIONS.find((o) => o.id === "flowers" + m.index);
    if (
      !Number.isInteger(m.index) ||
      !bed ||
      player.area !== "village" ||
      Math.hypot(player.x - bed.x, player.z - bed.z) > 2.3
    ) {
      fail("Walk over to the flower bed first.");
      return;
    }
    if (!room.garden[m.index]) {
      room.garden[m.index] = true;
      broadcast(room);
      dirty();
    }
  } else if (m.type === "picnic-taste") {
    if (!room.picnic[1] || !room.picnic[2] || room.picnicTasted?.[player.id] ||
        !atServiceSpot(player, serviceSeat(player.id), 0.46)) return;
    room.picnicTasted = { ...room.picnicTasted, [player.id]: true };
    player.gesture = { id: player.gesture.id + 1, kind: "softHappy" };
    broadcast(room);
    dirty(true);
  } else if (m.type === "picnic") {
    if (!Number.isInteger(m.slot) || m.slot < 0 || m.slot > 2) return;
    if (!room.host.socket || !room.guest?.socket) {
      fail("Invite your friend before setting the picnic together.");
      return;
    }
    if (
      player.area !== "village" ||
      Math.hypot(player.x - VILLAGE_PICNIC.x, player.z - VILLAGE_PICNIC.z) > 2.5
    ) {
      fail("Walk over to the picnic table first.");
      return;
    }
    if (room.picnic[m.slot]) return;
    room.picnic[m.slot] = true;
    room.picnicWork = { ...room.picnicWork, [player.id]: { slot: m.slot, at: now() } };
    if (m.slot === 2) room.picnicPourAt = now();
    if (room.picnic.every(Boolean))
      for (const a of [room.host, room.guest])
        a.gesture = { id: a.gesture.id + 1, kind: "softHappy" };
    broadcast(room);
    dirty();
  } else if (m.type === "leave") {
    if (player.id !== "guest") return;
    if (room.benchTea) room.benchTea = standAtTeaBench(room.benchTea, "guest");
    if (paused?.kind === "bake-carry" && room.bakeCarry.ovenAt)
      room.bakeCarry = { ...room.bakeCarry, heat: ovenHeat(room.bakeCarry, paused.at), ovenAt: 0 };
    room.activityBreak = null;
    room.guest = null;
    room.guestHash = null;
    send(ws, { type: "ended" });
    ws.close(1000, "You left the visit.");
    broadcast(room);
    dirty();
  } else if (m.type === "end") {
    if (player.id !== "host") {
      fail("Only the host can close this village visit.");
      return;
    }
    endRoom(room.id);
    for (const a of [room.host, room.guest]) {
      send(a?.socket, { type: "ended" });
      a?.socket?.close(1000, "The visit has ended.");
    }
    dirty();
  }
}
