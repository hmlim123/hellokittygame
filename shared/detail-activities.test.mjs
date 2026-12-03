import assert from "node:assert/strict";
import test from "node:test";
import { homeWalkable, packHousePoint } from "./home-geometry.mjs";
import {
  advanceHideDash, hideDashActor, hideDashAllowsMove, litByNightBeam, nightDecoy, newHideDash, playHideDash,
} from "./hide-dash.mjs";
import {
  advanceKeepsakeBox, atKeepsakeStation, keepsakeBoxView, keepsakeCombination, KEEPSAKE_STATIONS,
  newKeepsakeBox, playKeepsakeBox, restoreKeepsakeBox,
} from "./keepsake-box.mjs";

const role = (id, x, z, yaw = 0) => ({
  id, x, z, yaw, area: "village", profile: id === "host" ? "nancy" : "melody", socket: { readyState: 1 },
  detailReady: true, hideDashReady: true,
});
const pair = () => ({ host: role("host", -5, 1), guest: role("guest", -7, 1) });

test("night discovery uses the beam instead of a radius and stays in the village", () => {
  const room = pair();
  let state = newHideDash();
  const action = (role, action) => { state = playHideDash(state, room, role, { round: state.round, action }, 1000); };
  room.guest.detailReady = false;
  action("host", "invite-night-hide");
  assert.equal(state.phase, "idle");
  room.guest.detailReady = true;
  action("host", "invite-night-hide");
  action("guest", "accept");
  assert.equal(state.mode, "night");
  assert.equal(hideDashAllowsMove(state, room.host, { ...room.host, area: "home" }), false);
  const originalTrail = nightDecoy(state.round);
  action("guest", "decoy");
  assert.equal(state.decoy, false);
  action("host", "decoy");
  assert.equal(state.decoy, true);
  room.host.z = 1.05;
  assert.deepEqual(nightDecoy(state.round), originalTrail);
  action("host", "hidden");
  assert.equal(advanceHideDash(state, room, 1500).phase, "seeking");
  assert.equal(hideDashActor(room.host, state, "guest").area, "hidden");
  action("guest", "sweep-right");
  action("guest", "sweep-right");
  const chase = advanceHideDash(state, room, 1800);
  assert.equal(chase.phase, "chase");
  assert.ok(chase.bell !== "home");
  assert.equal(litByNightBeam(role("guest", 2.78, -2.2, Math.PI / 2), role("host", 4.82, -2.2), 0), false);
});

test("each note and clue is personalized, incorrect answers reset, and both cords overlap", () => {
  const room = pair();
  const place = (id, station) => Object.assign(room[id], packHousePoint(KEEPSAKE_STATIONS[id][station]), { area: "home" });
  for (const stations of Object.values(KEEPSAKE_STATIONS)) {
    for (const point of Object.values(stations)) assert.ok(homeWalkable(point.x, point.z), point.label);
  }
  place("host", "lock");
  place("guest", "note");
  let state = newKeepsakeBox();
  const action = (id, action, time = 1000, mark) => {
    state = playKeepsakeBox(state, room, id, { round: state.round, action, mark }, time, () => 8);
  };
  action("host", "invite");
  action("host", "accept");
  assert.equal(state.phase, "invite");
  action("guest", "accept");
  action("host", "read");
  assert.equal(state.read.host, false);
  action("guest", "read");
  assert.deepEqual(keepsakeBoxView(state, "guest", true).note, keepsakeCombination(8, "host"));
  assert.deepEqual(keepsakeBoxView(state, "host", true).received, []);
  assert.ok(!("variant" in keepsakeBoxView(state, "host", true)));
  action("guest", "share");
  assert.deepEqual(keepsakeBoxView(state, "host", true).received, keepsakeCombination(8, "host"));
  for (let i = 0; i < 3; i++) action("host", "mark", 1100, "moon");
  assert.deepEqual(state.marks.host, []);
  assert.equal(state.misses.host, 1);
  for (const mark of keepsakeCombination(8, "host")) action("host", "mark", 1200, mark);
  assert.equal(state.phase, "locks");
  place("host", "note");
  action("host", "read");
  place("guest", "lock");
  for (const mark of keepsakeCombination(8, "guest")) action("guest", "mark", 1300, mark);
  assert.equal(state.phase, "cords");
  action("guest", "pull", 1400);
  assert.equal(state.pulled.guest, 0);
  place("host", "cord");
  place("guest", "cord");
  assert.ok(atKeepsakeStation(room.host, KEEPSAKE_STATIONS.host.cord));
  action("host", "pull", 2000);
  state = advanceKeepsakeBox(state, room, 7000);
  assert.equal(state.pulled.host, 0);
  action("guest", "pull", 7500);
  place("guest", "lock");
  state = advanceKeepsakeBox(state, room, 7600);
  assert.equal(state.pulled.guest, 0);
  place("guest", "cord");
  action("host", "pull", 10000);
  action("guest", "pull", 12000);
  assert.equal(state.phase, "opening");
  assert.equal(state.openAt, 13050);
  state = advanceKeepsakeBox(restoreKeepsakeBox(state), room, 13050);
  assert.equal(state.phase, "open");
});
