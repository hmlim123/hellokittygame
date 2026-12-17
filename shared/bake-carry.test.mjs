import assert from "node:assert/strict";
import test from "node:test";
import {
  BAKING_ORDERS, GOLD_AT, DARK_AT, bakeCarryView, bakeProgressChanged, banquetSeat, carrierStop,
  newBakeCarry, ovenHeat, pauseBakeCarry, playBakeCarry, restoreBakeCarry, serviceCounter, serviceSeat, trackBakeCarry,
} from "./bake-carry.mjs";
import { activeRoomBreak, playRoomBreak } from "./activity-break.mjs";
import { villagePath } from "./village-world.mjs";

function fixture(order = "garden") {
  const room = Object.fromEntries(["host", "guest"].map((role) => [role, {
    id: role, ...serviceCounter(role), area: "village", profile: role === "host" ? "nancy" : "melody",
    bakeCarryReady: true, workReady: true, socket: { readyState: 1 }, yaw: 0, speed: 0,
  }]));
  let round = newBakeCarry();
  function act(role, action, value, at = 1000, tea, lead) {
    round = playBakeCarry(round, room, role, { round: round.round, action, value, tea, lead }, at);
    return round;
  }
  act("host", "invite", order);
  act("guest", "accept");
  return { room, act, get round() { return round; } };
}

test("orders vary the route, recipe and settings with reachable positions for each side", () => {
  const layouts = new Set();
  const recipes = new Set();
  const settings = new Set();
  for (const order of BAKING_ORDERS) {
    const f = fixture(order.id);
    layouts.add(JSON.stringify(carrierStop(f.round, "host")));
    recipes.add(bakeCarryView(f.round, "host", true).recipe.join());
    settings.add(JSON.stringify(bakeCarryView(f.round, "host", true).setting));
    for (const role of ["host", "guest"]) {
      let pos = serviceCounter(role);
      for (let leg = 0; leg < 3; leg++) {
        const next = carrierStop({ ...f.round, leg }, role);
        assert.ok(villagePath(pos, next).length, order.name + " " + role + " " + leg);
        pos = next;
      }
    }
  }
  assert.deepEqual([layouts.size, recipes.size, settings.size], [3, 3, 3]);
});

test("the recipe is private until shared, roles swap, and wrong ingredients are repairable", () => {
  const f = fixture();
  const before = f.round;
  f.act("host", "add", "Flour");
  assert.equal(f.round, before);
  assert.deepEqual(bakeCarryView(f.round, "guest", true).recipe, []);
  f.act("host", "share");
  assert.equal(bakeCarryView(f.round, "guest", true).recipe[0], "Flour");
  f.act("guest", "add", "Cocoa");
  assert.equal(f.round.recipeMisses, 1);
  assert.equal(f.round.step, 0);
  for (const ingredient of ["Flour", "Butter", "Lemon zest"]) f.act("guest", "add", ingredient);
  assert.deepEqual(bakeCarryView(f.round, "host", true).recipe, []);
  f.act("guest", "add", "Honey");
  assert.equal(f.round.step, 3);
  for (const ingredient of ["Honey", "Oats", "Vanilla"]) f.act("host", "add", ingredient);
  assert.equal(f.round.phase, "oven");
});

function prepare(f) {
  for (const ingredient of ["Flour", "Butter", "Lemon zest"]) f.act("guest", "add", ingredient);
  for (const ingredient of ["Honey", "Oats", "Vanilla"]) f.act("host", "add", ingredient);
  f.act("guest", "tray");
  f.act("host", "oven", null, 2000);
}

test("a premature pull keeps the heat, a disconnect pauses, and a late batch is usable", () => {
  const f = fixture();
  prepare(f);
  f.act("host", "pull", null, 3700);
  assert.equal(f.round.heat, 1700);
  assert.equal(f.round.ovenAt, 0);
  f.act("host", "oven", null, 4000);
  f.room.guest.socket = null;
  const paused = pauseBakeCarry(f.round, f.room, 5200);
  assert.equal(paused.ovenAt, 0);
  assert.equal(ovenHeat(paused, 30000), 2900);
  f.room.guest.socket = { readyState: 1 };
  f.act("host", "pull", null, 4000 + DARK_AT);
  assert.equal(f.round.phase, "lift");
  assert.equal(f.round.ovenResult, "toasty");
});

test("both grip the tray, an uneven carry spills, and both positions govern delivery and the toast", () => {
  const f = fixture();
  prepare(f);
  f.act("host", "pull", null, 2000 + GOLD_AT + 25);
  assert.equal(f.round.ovenResult, "golden");
  f.act("host", "grip");
  assert.equal(f.round.phase, "lift");
  f.act("guest", "grip", null, 11000);
  let round = f.round;
  Object.assign(f.room.host, { x: 4.9, z: -3.4, speed: 2.3 });
  for (let t = 12100; t <= 16500; t += 210) round = trackBakeCarry(round, f.room, t);
  assert.equal(round.spills, 1);
  assert.ok(round.dropped);
  const message = (role, action, value, tea) => {
    round = playBakeCarry(round, f.room, role, { round: round.round, action, value, tea }, 18000);
  };
  message("guest", "pickup");
  assert.ok(round.dropped);
  for (const role of ["host", "guest"]) Object.assign(f.room[role], round.dropped, { speed: 0 });
  message("guest", "pickup");
  assert.equal(round.dropped, null);
  assert.equal(restoreBakeCarry(round).spills, 1);
  message("host", "walk");
  assert.equal(round.walkAt, 0);
  message("guest", "walk");
  assert.equal(round.walkAt, 18380);
  message("guest", "hold");
  assert.deepEqual(round.walk, { host: false, guest: false });
  assert.equal(round.walkAt, 0);
  for (let leg = 0; leg < 3; leg++) {
    for (const role of ["host", "guest"]) Object.assign(f.room[role], carrierStop(round, role));
    const next = trackBakeCarry(round, f.room, 19000 + leg * 1200);
    assert.ok(bakeProgressChanged(round, next));
    round = next;
  }
  assert.equal(round.phase, "serve");
  message("host", "serve", "Heart", "Mint tea");
  assert.equal(round.tableMisses.host, 1);
  assert.equal(bakeCarryView(round, "guest", true).servedSettings.host, null);
  message("host", "serve", "Flower", "Mint tea");
  assert.equal(bakeCarryView(round, "guest", true).servedSettings.host.cookie, "Flower");
  message("guest", "serve", "Heart", "Honey tea");
  assert.equal(round.phase, "toast");
  message("host", "cheers");
  assert.equal(round.phase, "toast");
  f.room.guest.x -= 1;
  const stillWaiting = round;
  message("guest", "cheers");
  assert.equal(round, stillWaiting);
  Object.assign(f.room.guest, serviceSeat("guest"));
  message("guest", "cheers");
  assert.equal(round.phase, "done");
  assert.deepEqual(bakeCarryView(round, "host", true).scores, { recipe: 100, bake: 100, carry: 85, serve: 90 });
});

test("the tray drops once the pair gets too far apart, even if a player stops sending movement", () => {
  const f = fixture();
  prepare(f);
  f.act("host", "pull", null, 2000 + GOLD_AT + 25);
  f.act("host", "grip");
  f.act("guest", "grip", null, 11000);
  Object.assign(f.room.host, { x: 5.8, z: 0.5, speed: 0 });
  const round = trackBakeCarry(f.round, f.room, 12400);
  assert.equal(round.spills, 1);
  assert.equal(round.strain, 100);
});


test("either player can lead the oven and the other's icing survives the carry and resume", () => {
  const f = fixture();
  f.act("host", "cancel");
  f.act("host", "invite", "garden", 2000, undefined, "host");
  assert.equal(f.act("guest", "accept", "swap").lead, "guest");
  for (const ingredient of ["Flour", "Butter", "Lemon zest"]) f.act("host", "add", ingredient);
  for (const ingredient of ["Honey", "Oats", "Vanilla"]) f.act("guest", "add", ingredient);
  assert.equal(f.act("host", "oven").ovenAt, 0);
  assert.equal(f.act("guest", "tray").trayReady, false);
  assert.equal(f.act("guest", "oven", null, 3000).ovenAt, 3000);
  f.act("host", "tray", null, 4000);
  assert.equal(f.act("guest", "icing", "lavender").icing, null);
  assert.equal(f.act("host", "icing", "lavender", 4100).icing, "lavender");
  assert.equal(f.round.work.host.kind, "icing");
  assert.equal(f.round.work.guest.kind, "oven");
  assert.equal(f.act("guest", "pull", null, 3000 + GOLD_AT).work.guest.kind, "pull");
  assert.equal(restoreBakeCarry(f.round).icing, "lavender");
  assert.equal(f.round.phase, "lift");
});

test("visits with an older client keep the original café roles", () => {
  const f = fixture();
  f.act("host", "cancel");
  f.room.host.workReady = false;
  assert.equal(f.act("guest", "invite", "garden", 2000, undefined, "guest").lead, "host");
  assert.equal(f.act("host", "accept", "swap").lead, "host");
});

test("a voluntary oven break survives serialization, needs two ready players, and excludes all paused time", () => {
  const f = fixture();
  prepare(f);
  f.act("guest", "icing", "lavender", 3000);
  const round = { kind: "bake-carry", round: f.round.round };
  let room = { ...f.room, bakeCarry: f.round };
  assert.equal(playRoomBreak(room, "guest", { ...round, action: "request" }, 4500), true);
  const pause = activeRoomBreak(room);
  assert.equal(ovenHeat(room.bakeCarry, pause.at), 2500);
  room = JSON.parse(JSON.stringify(room));
  assert.equal(playRoomBreak(room, "host", { ...round, action: "ready", at: 4499 }, 5000), false);
  assert.equal(playRoomBreak(room, "host", { ...round, action: "ready", at: 4500 }, 5000), true);
  room.guest.socket = null;
  assert.equal(playRoomBreak(room, "guest", { ...round, action: "ready", at: 4500 }, 15000), false);
  room.guest.socket = { readyState: 1 };
  assert.equal(playRoomBreak(room, "guest", { ...round, action: "ready", at: 4500 }, 16000), true);
  assert.equal(activeRoomBreak(room), null);
  assert.equal(ovenHeat(room.bakeCarry, 16000), 2500);
  assert.equal(room.bakeCarry.icing, "lavender");
  assert.equal(room.bakeCarry.step, 6);
});

test("both picks lock the café menu, and warm lemon blossoms carry the selected tea into the picnic", () => {
  const f = fixture();
  for (const actor of Object.values(f.room)) {
    actor.cafeMenuReady = true;
    actor.gesture = { id: 0 };
  }
  f.act("host", "cancel");
  f.act("host", "plan-menu");
  f.act("guest", "accept");
  assert.equal(f.round.phase, "menu");
  f.act("guest", "choose-menu", "lemon");
  assert.equal(f.round.menu.recipe, null);
  f.act("host", "choose-menu", "lemon");
  f.act("host", "lock-menu");
  f.act("host", "choose-menu", "stars");
  assert.equal(f.round.menu.recipe, "lemon");
  f.act("guest", "lock-menu");
  assert.equal(f.round.phase, "menu");
  f.act("guest", "choose-menu", "Berry tea");
  f.act("guest", "lock-menu");
  assert.equal(f.round.phase, "recipe");
  for (const item of ["Flour", "Butter", "Lemon zest"]) f.act("guest", "add", item);
  for (const item of ["Honey", "Vanilla", "Oats"]) f.act("host", "add", item);
  f.act("guest", "tray");
  f.act("host", "oven", null, 2000);
  f.act("host", "pull", null, 10000);
  assert.equal(f.round.phase, "finish-tray");
  f.act("guest", "finish-batch", null, 11000);
  assert.equal(f.round.phase, "finish-tray");
  f.act("host", "check-batch", null, 12000);
  f.act("guest", "finish-batch", null, 13000);
  assert.equal(f.round.phase, "lift");
  assert.equal(f.round.icing, "lemon");
  assert.deepEqual(bakeCarryView(f.round, "host", true).setting, { cookie: "Flower", tea: "Berry tea" });
  let round = restoreBakeCarry({ ...f.round, phase: "serve" });
  for (const role of ["host", "guest"]) {
    Object.assign(f.room[role], serviceSeat(role));
    round = playBakeCarry(round, f.room, role, { action: "serve", round: round.round }, 15000);
  }
  assert.deepEqual(bakeCarryView(round, "guest", true).servedSettings.guest, { cookie: "Flower", tea: "Berry tea" });
  for (const role of ["host", "guest"])
    round = playBakeCarry(round, f.room, role, { action: "cheers", round: round.round }, 18000);
  assert.equal(round.phase, "close-picnic");
  const act = (role, action, value) => {
    round = playBakeCarry(round, f.room, role, { action, value, round: round.round }, 19000);
  };
  act("host", "taste");
  assert.equal(round.tastedAt.host, 19000);
  assert.equal(restoreBakeCarry(round).tastedAt.host, 19000);
  assert.equal(bakeCarryView(round, "guest", true).tastedAt.host, 19000);
  act("guest", "choose-ending", "recipe");
  act("guest", "finish-picnic");
  assert.equal(round.phase, "close-picnic");
  act("host", "pack-leftovers");
  act("guest", "finish-picnic");
  assert.equal(round.phase, "done");
  assert.equal(round.menu.ending, "recipe");
});

test("cocoa stars can be cooled, or a soft star can be made into a crumble sundae", () => {
  const f = fixture();
  for (const actor of Object.values(f.room)) actor.cafeMenuReady = true;
  f.act("host", "cancel");
  f.act("guest", "plan-menu", "stars", 1000, "Mint tea", "guest");
  f.act("host", "accept");
  f.act("host", "lock-menu");
  f.act("guest", "lock-menu");
  for (const item of ["Cocoa", "Flour", "Butter"]) f.act("host", "add", item);
  for (const item of ["Vanilla", "Oats", "Cocoa"]) f.act("guest", "add", item);
  f.act("host", "tray");
  f.act("guest", "oven", null, 2000);
  f.act("guest", "pull", null, 10000);
  const round = f.round;
  const fullyCooled = playBakeCarry(round, f.room, "host", { action: "check-batch", round: round.round }, 16500);
  assert.equal(fullyCooled.menu.checked, true);
  assert.equal(playBakeCarry(fullyCooled, f.room, "guest", { action: "finish-batch", round: round.round }, 17000).menu.batch, "fresh");
  f.act("host", "check-batch", null, 11500);
  assert.equal(f.round.menu.batch, "crumble");
  f.act("guest", "rescue-batch", null, 12000);
  assert.equal(f.round.phase, "lift");
  assert.equal(f.round.menu.batch, "sundae");
});

test("one guided carry continues between waypoints and serves both selected settings together", () => {
  const f = fixture();
  for (const actor of Object.values(f.room)) {
    actor.cafeMenuReady = true;
    actor.picnicGuideReady = true;
  }
  f.act("host", "cancel");
  f.act("host", "plan-menu");
  f.act("guest", "accept");
  assert.equal(f.round.guided, true);
  f.act("host", "choose-menu", "lemon");
  assert.equal(f.round.phase, "menu");
  f.act("guest", "choose-menu", "Berry tea");
  assert.equal(f.round.phase, "recipe");
  let round = restoreBakeCarry({ ...f.round, phase: "lift", step: 6 });
  const act = (role, action, now) => {
    round = playBakeCarry(round, f.room, role, { action, round: round.round }, now);
  };
  act("host", "grip", 2000);
  act("guest", "grip", 2100);
  assert.ok(round.walkAt);
  act("host", "steady", 3000);
  act("guest", "steady", 3050);
  assert.equal(round.steadiedAt, 3050);
  f.room.guest.socket.readyState = 3;
  const paused = pauseBakeCarry(round, f.room, 3200);
  assert.equal(paused.walkAt, 0);
  f.room.guest.socket.readyState = 1;
  round = paused;
  act("host", "walk", 3500);
  act("guest", "walk", 3600);
  for (let leg = 0; leg < 3; leg++) {
    for (const role of ["host", "guest"]) Object.assign(f.room[role], carrierStop(round, role));
    round = trackBakeCarry(round, f.room, 4100 + leg * 400);
    assert.equal(round.leg, leg + 1);
    if (leg < 2) assert.ok(round.walkAt, "the shared walk continues automatically");
  }
  assert.equal(round.phase, "serve");
  act("guest", "serve", 5500);
  assert.deepEqual(round.served, { host: true, guest: true });
  assert.equal(round.phase, "toast");
  assert.deepEqual(bakeCarryView(round, "host", true).servedSettings.host, { cookie: "Flower", tea: "Berry tea" });
});

test("rain keeps both servings while the two players pack, walk and unpack the same picnic under the awning", () => {
  const f = fixture();
  for (const actor of Object.values(f.room)) {
    actor.cafeMenuReady = true;
    actor.picnicGuideReady = true;
    actor.picnicShelterReady = true;
    Object.assign(actor, serviceSeat(actor.id));
  }
  const menu = { recipe: "lemon", tea: "Berry tea", batch: "fresh" };
  let round = restoreBakeCarry({ ...f.round, menu, phase: "serve", guided: true });
  const act = (role, action) => {
    round = playBakeCarry(round, f.room, role, { action, round: round.round }, 6000);
    return round;
  };
  act("host", "serve");
  act("host", "rain");
  assert.equal(round.phase, "toast");
  assert.deepEqual(round.served, { host: true, guest: true });
  assert.equal(act("host", "cheers").cheers.host, false);
  act("guest", "collect-picnic");
  assert.deepEqual(act("guest", "collect-picnic").shelter.packed, { host: false, guest: true });
  act("host", "collect-picnic");
  round = restoreBakeCarry(round);
  assert.equal(act("host", "unpack-picnic").shelter.underCover, false);
  for (const role of ["host", "guest"]) {
    const shelter = banquetSeat(round, role);
    assert.ok(villagePath(serviceSeat(role), shelter).length);
    Object.assign(f.room[role], shelter);
  }
  act("guest", "unpack-picnic");
  assert.equal(round.shelter.underCover, true);
  act("host", "cheers");
  act("guest", "cheers");
  assert.equal(round.phase, "close-picnic");
  assert.deepEqual(bakeCarryView(round, "guest", true).servedSettings.guest, { cookie: "Flower", tea: "Berry tea" });
});


test("a shared scrapbook invitation starts the same recipe and tea once the partner accepts", () => {
  const f = fixture();
  for (const actor of Object.values(f.room)) {
    actor.cafeMenuReady = true;
    actor.picnicGuideReady = true;
  }
  f.act("host", "cancel");
  f.act("host", "replay-menu", "lemon", 1000, "missing");
  assert.equal(f.round.phase, "idle");
  f.act("guest", "replay-menu", "stars", 2000, "Mint tea");
  assert.equal(f.round.phase, "invite");
  assert.equal(restoreBakeCarry(f.round).menu.replay, true);
  f.act("guest", "accept");
  assert.equal(f.round.phase, "invite");
  f.act("host", "accept", "swap");
  assert.equal(f.round.phase, "recipe");
  assert.equal(f.round.menu.recipe, "stars");
  assert.equal(f.round.menu.tea, "Mint tea");
  assert.deepEqual(f.round.menu.ready, { host: true, guest: true });
});
