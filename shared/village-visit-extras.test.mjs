import assert from "node:assert/strict";
import test from "node:test";
import { newVillageProjects, updateVillageProjects, villageProjectsView } from "./village-projects.mjs";
import { packHousePoint, homeWalkable } from "./home-geometry.mjs";
import { VILLAGE_SPAWN, villagePath } from "./village-world.mjs";
import {
  BUTTON_SPOTS, BUTTON_OWNER, GUESTBOOK, rainSeatFor, TUNE_INSTRUMENTS, TUNE_DURATION,
} from "./village-visit-extras.mjs";

function together() {
  const role = (id) => ({ id, ...VILLAGE_SPAWN, area: "village", socket: { readyState: 1 } });
  const room = { id: "visit-a", host: role("host"), guest: role("guest") };
  let state = newVillageProjects();
  return {
    room,
    act(id, action, fields = {}, now = 20000) {
      state = updateVillageProjects(state, id, { action, ...fields }, { room, now, journal: [] });
      return state;
    },
    view(id) { return villageProjectsView(state, id, []).extras; },
  };
}

test("the two village instruments share a start time only after both musicians are in place", () => {
  const game = together();
  assert.throws(() => game.act("guest", "tune-pick", { value: "skip" }), /instrument/);
  for (const role of ["host", "guest"]) {
    assert.ok(villagePath(VILLAGE_SPAWN, TUNE_INSTRUMENTS[role]).length);
    Object.assign(game.room[role], TUNE_INSTRUMENTS[role]);
  }
  game.act("host", "tune-pick", { value: "skip" });
  assert.throws(() => game.act("host", "tune-play"), /Each player/);
  game.act("guest", "tune-pick", { value: "twinkle" });
  game.act("guest", "tune-play");
  const tune = game.view("host").tune;
  assert.deepEqual(tune, { visit: "visit-a", rhythms: { host: "skip", guest: "twinkle" }, playAt: 21700 });
  assert.deepEqual(game.view("guest").tune, tune);
  assert.throws(() => game.act("host", "tune-play"), /finish/);
  game.act("host", "tune-play", {}, tune.playAt + TUNE_DURATION);
  assert.ok(game.view("guest").tune.playAt > tune.playAt);
});

test("button hunt shares a picture and a landmark clue privately and rewards a return to Pip", () => {
  const game = together();
  const round = game.act("host", "button-start");
  const host = game.view("host").buttonHunt;
  const guest = game.view("guest").buttonHunt;
  assert.equal(host.picture, "garden");
  assert.equal(host.clue, null);
  assert.equal(guest.picture, null);
  assert.match(guest.clue, /beds/);
  assert.equal("spot" in guest, false);
  assert.throws(() => game.act("host", "button-search", { number: host.number, value: host.picture }), /Walk/);
  const wrong = BUTTON_SPOTS[1];
  Object.assign(game.room.guest, wrong);
  assert.equal(game.act("guest", "button-search", { number: host.number, value: wrong.id }), round);
  Object.assign(game.room.guest, BUTTON_SPOTS[0]);
  game.act("guest", "button-search", { number: host.number, value: host.picture });
  assert.equal(game.view("host").buttonHunt.stage, "return");
  assert.equal(game.view("host").buttonStamp, false);
  Object.assign(game.room.host, BUTTON_OWNER);
  game.act("host", "button-return", { number: host.number });
  assert.equal(game.view("guest").buttonStamp, true);
  game.act("host", "button-start");
  assert.equal(game.view("guest").buttonHunt.picture, "plaza");
  assert.equal(game.view("host").buttonHunt.picture, null);
});

test("each guestbook entry belongs to a player and a visit, with past entries preserved", () => {
  const game = together();
  assert.ok(homeWalkable(GUESTBOOK.x, GUESTBOOK.z));
  assert.throws(() => game.act("host", "guestbook-write", { stamp: "heart", line: "" }), /Walk/);
  Object.assign(game.room.host, { ...packHousePoint({ x: GUESTBOOK.x, z: GUESTBOOK.z - 2.5 }), area: "home" });
  assert.throws(() => game.act("host", "guestbook-write", { stamp: "heart", line: "" }), /Walk/);
  for (const role of ["host", "guest"]) Object.assign(game.room[role], { ...packHousePoint(GUESTBOOK), area: "home" });
  assert.throws(() => game.act("host", "guestbook-write", { stamp: "button", line: "" }), /stamp/);
  game.act("host", "guestbook-write", { stamp: "flower", line: "" });
  game.act("guest", "guestbook-write", { stamp: "heart", line: "The café was cozy." });
  game.act("host", "guestbook-write", { stamp: "star", line: "See you soon." });
  assert.equal(game.view("host").guestbook.length, 2);
  assert.equal(game.view("guest").guestbook.find((entry) => entry.role === "host").stamp, "star");
  game.room.id = "visit-b";
  game.act("guest", "guestbook-write", { stamp: "flower", line: "Welcome back!" });
  assert.deepEqual(game.view("host").guestbook.map((entry) => entry.visit), ["visit-b", "visit-a", "visit-a"]);
});

test("independent drinks and a shared blanket start the rain when both friends are seated", () => {
  const game = together();
  for (const role of ["host", "guest"]) {
    assert.ok(villagePath(VILLAGE_SPAWN, rainSeatFor(role)).length);
    Object.assign(game.room[role], rainSeatFor(role));
  }
  assert.throws(() => game.act("host", "seat-sit"), /drink/);
  game.act("host", "seat-blanket", { value: "mint" });
  game.act("host", "seat-drink", { value: "tea" });
  game.act("guest", "seat-drink", { value: "cocoa" });
  game.act("host", "seat-sit");
  assert.equal(game.view("host").rainSeat.rainAt, 0);
  game.act("guest", "seat-sit", {}, 36000);
  assert.deepEqual(game.view("host").rainSeat, {
    visit: "visit-a", blanket: "mint", drinks: { host: "tea", guest: "cocoa" },
    seated: { host: true, guest: true }, rainAt: 36000,
  });
  game.act("guest", "seat-stand");
  assert.equal(game.view("host").rainSeat.rainAt, 0);
  assert.equal(game.view("host").rainSeat.seated.host, true);
});
