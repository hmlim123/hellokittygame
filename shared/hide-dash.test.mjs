import assert from "node:assert/strict";
import test from "node:test";
import {
  advanceHideDash, newHideDash, playHideDash, hideDashActor, hideDashAllowsMove,
  hideDashCanCatch, hideDashBell, hideDashView, restoreHideDash,
} from "./hide-dash.mjs";
import { HOUSE_EXIT, packHousePoint, VILLAGE_HOME_DOOR } from "./home-geometry.mjs";

const player = (id, x, z) => ({
  id, x, z, area: "village", profile: id === "host" ? "nancy" : "melody",
  socket: { readyState: 1 }, hideDashReady: true, yaw: 1, speed: 1,
});
const pair = () => ({ host: player("host", -5, 1), guest: player("guest", 0, 2) });
function act(round, room, role, action, time = 1000) {
  return playHideDash(round, room, role, { round: round.round, action }, time);
}
function start(room) {
  const invite = act(newHideDash(), room, "host", "invite-hide");
  return act(invite, room, "guest", "accept");
}

test("invites require both signed-in compatible players and the other person's consent", () => {
  const room = pair();
  const empty = newHideDash();
  room.guest.hideDashReady = false;
  assert.equal(act(empty, room, "host", "invite-hide"), empty);
  room.guest.hideDashReady = true;
  const invite = act(empty, room, "host", "invite-hide");
  assert.equal(invite.hider, "host");
  assert.equal(act(invite, room, "host", "accept"), invite);
  assert.equal(playHideDash(invite, room, "guest", { action: "accept", round: 0 }, 1000), invite);
  assert.equal(act(invite, room, "guest", "decline").result, "declined");
  assert.equal(advanceHideDash(invite, room, 46000).result, "expired");
  assert.equal(act(invite, room, "guest", "accept").phase, "hiding");
});

test("hiding masks the real pose across both areas and unlocks only the correct role", () => {
  const room = pair();
  room.host = { ...room.host, x: VILLAGE_HOME_DOOR.x, z: VILLAGE_HOME_DOOR.z };
  const round = start(room);
  assert.equal(hideDashAllowsMove(round, room.guest, { x: 0, z: 2.2, area: "village" }), false);
  const inside = { ...packHousePoint(HOUSE_EXIT), area: "home" };
  assert.equal(hideDashAllowsMove(round, room.host, inside), true);
  assert.equal(hideDashAllowsMove(round, room.guest, inside), false);
  room.host = { ...room.host, ...inside, destination: "home", holding: "parcel", gesture: { id: 81, kind: "dance" } };
  const masked = hideDashActor(room.host, round, "guest");
  assert.equal(masked.area, "hidden");
  assert.notEqual(masked.x, room.host.x);
  assert.equal(masked.holding, null);
  assert.equal(masked.destination, null);
  assert.deepEqual(masked.gesture, { id: 0, kind: "wave" });
  assert.equal(hideDashActor(room.host, round, "host"), room.host);
  const search = advanceHideDash(round, room, 31000);
  assert.equal(search.phase, "seeking");
  assert.equal(hideDashActor(room.host, search, "guest").area, "hidden");
  assert.equal(hideDashAllowsMove(search, room.host, { ...room.host, x: room.host.x + 0.1 }), false);
  assert.equal(hideDashAllowsMove(search, room.guest, inside), false, "the seeker must use the door");
  assert.equal(hideDashAllowsMove(search, room.guest, { x: 0, z: 2, area: "story" }), false);
});

test("the seeker gets two coarse hints and the hider can win by staying hidden", () => {
  const room = pair();
  const search = act(start(room), room, "host", "hidden");
  const one = act(search, room, "guest", "hint");
  assert.equal(one.hints, 1);
  assert.equal(one.hint, "Warmer");
  assert.equal(hideDashView(one, "host", true).hint, null);
  const two = act(one, room, "guest", "hint");
  assert.equal(two.hints, 0);
  assert.equal(act(two, room, "guest", "hint"), two);
  assert.equal(act(two, room, "host", "hint"), two);
  assert.equal(advanceHideDash(two, room, 76000).result, "hidden");
});

test("detection respects cover and the chase enforces grace, distance, role and deadline", () => {
  const room = pair();
  const search = act(start(room), room, "host", "hidden");
  assert.equal(hideDashCanCatch(player("host", 2.78, -2.2), player("guest", 4.82, -2.2), true), false);
  room.guest = { ...room.guest, x: -4, z: 1 };
  const chase = advanceHideDash(search, room, 2000);
  assert.equal(chase.phase, "chase");
  assert.equal(chase.endAt, 17000);
  assert.equal(hideDashActor(room.host, chase, "guest"), room.host);
  assert.ok(hideDashBell(chase.bell));
  assert.equal(act(chase, room, "host", "catch", 5000), chase);
  assert.equal(act(chase, room, "guest", "catch", 3999), chase);
  assert.equal(act(chase, room, "guest", "catch", 4000).result, "ribbon");
  assert.equal(act(chase, room, "host", "ring", 4500), chase);
  room.host = { ...room.host, ...hideDashBell(chase.bell) };
  const rung = act(chase, room, "host", "ring", 6000);
  assert.equal(rung.result, "bell");
  assert.equal(advanceHideDash(chase, room, 17000).result, "time");
  assert.equal(act(rung, room, "guest", "rematch", 6500).hider, "guest");
});

test("finding each other inside points the runner to the porch and disconnects clear the mask", () => {
  const room = pair();
  const search = act(start(room), room, "host", "hidden");
  room.host = { ...room.host, ...packHousePoint({ x: HOUSE_EXIT.x - 0.55, z: HOUSE_EXIT.z }), area: "home" };
  room.guest = { ...room.guest, ...packHousePoint({ x: HOUSE_EXIT.x + 0.55, z: HOUSE_EXIT.z }), area: "home" };
  const chase = advanceHideDash(search, room, 1600);
  assert.equal(chase.bell, "home");
  assert.equal(act(chase, room, "host", "ring", 2300), chase);
  Object.assign(room.host, packHousePoint(HOUSE_EXIT));
  assert.equal(act(chase, room, "host", "ring", 2600).result, "bell");
  room.guest.socket = null;
  const ended = advanceHideDash(search, room, 2100);
  assert.equal(ended.result, "friend-left");
  assert.equal(act(ended, room, "host", "dismiss").phase, "idle");
  assert.equal(hideDashActor(room.host, ended, "guest"), room.host);
  assert.deepEqual(restoreHideDash(structuredClone(chase)), chase);
  assert.deepEqual(restoreHideDash({ ...chase, endAt: NaN }), newHideDash());
});
