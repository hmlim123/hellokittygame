import { test } from "node:test";
import assert from "node:assert/strict";
import { newVillageProjects, updateVillageProjects, villageProjectsView, projectStand } from "./village-projects.mjs";
import { CROP_GROWTH, DELIVERY_ROUTES, EVENT_PLACES, deliveryElapsed, festivalPhotoPlace, routeObstacle, villageEventSuggestion } from "./village-events.mjs";
import { VILLAGE_SPAWN, villagePath, villageWalkable } from "./village-world.mjs";

function village() {
  let data = newVillageProjects();
  const room = Object.fromEntries(["host", "guest"].map(seat => [seat, { ...VILLAGE_SPAWN, area: "village", socket: { readyState: 1 } }]));
  const context = { room, journal: [], now: 100000, melodyRegistered: true };
  return {
    get data() { return data; },
    call(role, action, fields = {}) {
      data = updateVillageProjects(data, role, { action, ...fields }, context);
      return data;
    },
    see(role) { return villageProjectsView(data, role, []); },
    go(role, place) { Object.assign(room[role], projectStand(place, role)); },
    tick(ms) { context.now += ms; },
    together(online) { room.guest.socket.readyState = online ? 1 : 3; },
  };
}

test("the festival uses the selected menu, keeps unshared clues private, and saves a paired group photo after the picnic", () => {
  const game = village();
  game.together(false);
  assert.throws(() => game.call("host", "festival-start", { theme: "lantern" }), /both in the village/);
  game.together(true);
  game.call("host", "corner-site", { value: "garden" });
  game.call("host", "festival-start", { theme: "lantern" });
  assert.equal(villageEventSuggestion(game.see("guest")).label, "Finish our festival setup");
  const number = 1;
  assert.throws(() => game.call("host", "festival-menu", { number, food: "tart", drink: "tea" }), /Café prep table/);
  game.go("host", EVENT_PLACES.kitchen);
  game.go("guest", EVENT_PLACES.lights);
  game.call("host", "festival-menu", { number, food: "bun", drink: "cocoa" });
  game.call("guest", "festival-decor", { number, style: "chalk", light: "honey", sign: "Evening tea" });
  for (const role of ["host", "guest"]) game.go(role, EVENT_PLACES.stall);
  game.call("guest", "festival-open", { number });
  assert.match(game.see("guest").festival.clue, /honey buns/i);
  assert.equal(game.see("host").festival.clue, null);
  game.call("guest", "festival-share", { number, order: 0 });
  assert.match(game.see("host").festival.clue, /warm cocoa/);
  game.call("host", "festival-pack", { number, order: 0, food: "tart", drink: "cocoa" });
  assert.equal(game.data.festival.correction, "food");
  game.call("host", "festival-pack", { number, order: 0, food: "bun", drink: "cocoa" });
  game.call("guest", "festival-serve", { number, order: 0 });
  assert.throws(() => game.call("guest", "festival-serve", { number, order: 0 }), /current festival step/);
  game.call("host", "festival-pack", { number, order: 1, food: "tart", drink: "tea" });
  game.call("guest", "festival-serve", { number, order: 1 });
  assert.equal(game.data.festival.stage, "toast");
  for (const role of ["host", "guest"]) {
    game.go(role, EVENT_PLACES.picnic);
    game.call(role, "festival-toast", { number });
  }
  assert.equal(festivalPhotoPlace(game.data.festival).label, "Together Corner");
  for (const role of ["host", "guest"]) game.go(role, festivalPhotoPlace(game.data.festival));
  game.call("host", "festival-ready", { number });
  game.call("guest", "festival-ready", { number });
  const at = game.data.festival.photoAt;
  const image = "data:image/jpeg;base64,/9j/AAAA";
  assert.throws(() => game.call("host", "festival-upload", { number, at, image }), /current festival step/);
  game.tick(3600);
  game.call("guest", "festival-upload", { number, at, image });
  assert.equal(game.see("host").lastFestival.image, image);
  game.call("guest", "festival-start", { theme: "lantern" });
  assert.equal(game.data.festival.cook, "guest");
  assert.equal(game.data.lastFestival.number, 1);
  game.go("guest", EVENT_PLACES.kitchen);
  game.go("host", EVENT_PLACES.lights);
  game.call("guest", "festival-menu", { number: 2, food: "blossom", drink: "cocoa" });
  game.call("host", "festival-decor", { number: 2, style: "chalk", light: "rose", sign: "Evening tea again" });
  for (const role of ["host", "guest"]) game.go(role, EVENT_PLACES.stall);
  game.call("host", "festival-open", { number: 2 });
  assert.match(game.see("host").festival.clue, /remember your honey buns with warm cocoa/i);
  assert.equal(game.see("guest").festival.clue, null);
  assert.equal(game.see("guest").festivalGuests, undefined);
  game.call("guest", "festival-sample", { number: 2, order: 0, food: "blossom", drink: "cocoa" });
  assert.equal(game.see("host").festival.pairing, undefined);
  game.call("host", "festival-serve", { number: 2, order: 0 });
  assert.match(game.see("guest").festival.reaction, /new favorite/);
  assert.deepEqual(game.data.festivalGuests.Hazel, { food: "blossom", drink: "cocoa" });
});

test("garden crops ripen independently and both keep their individual harvest and picnic job", () => {
  const game = village();
  game.call("guest", "harvest-start");
  const number = 1;
  game.go("guest", EVENT_PLACES.garden);
  game.go("host", EVENT_PLACES.garden);
  game.call("host", "harvest-plant", { number, crop: "mint" });
  game.call("guest", "harvest-plant", { number, crop: "blueberry" });
  game.call("host", "harvest-water", { number });
  game.call("guest", "harvest-water", { number });
  game.tick(CROP_GROWTH.mint);
  assert.throws(() => game.call("guest", "harvest-pick", { number }), /job is ready/);
  game.call("host", "harvest-pick", { number });
  assert.equal(game.data.harvest.stage, "grow");
  game.tick(CROP_GROWTH.blueberry - CROP_GROWTH.mint);
  game.call("guest", "harvest-pick", { number });
  game.go("guest", EVENT_PLACES.kitchen);
  game.go("host", EVENT_PLACES.kitchen);
  game.call("guest", "harvest-cook", { number, recipe: "shortcake" });
  game.call("host", "harvest-cook", { number, recipe: "iced" });
  for (const role of ["host", "guest"]) {
    game.go(role, EVENT_PLACES.picnic);
    game.call(role, "harvest-serve", { number });
  }
  assert.equal(game.see("host").harvest.stage, "done");
  assert.deepEqual(game.see("guest").harvest.recipes, { berries: "shortcake", herbs: "iced" });
});

test("Pip’s card and the chosen bed produce a shared crop, a matching meal and a taste for each role", () => {
  for (const [crop, bed, produce, pastry, drink] of [
    ["mint", "shade", "mint", "shortbread", "hot"],
    ["strawberry", "sun", "strawberry", "topping", "house"],
    ["strawberry", "shade", "blueberry", "topping", "house"],
  ]) {
    const game = village();
    const number = 1;
    game.call("host", "harvest-start", { format: "paired" });
    for (const role of ["host", "guest"]) game.go(role, EVENT_PLACES.garden);
    assert.throws(() => game.call("guest", "harvest-plan", { number, crop }), /whose turn/);
    game.call("host", "harvest-plan", { number, crop });
    assert.throws(() => game.call("host", "harvest-bed", { number, bed }), /whose turn/);
    game.call("guest", "harvest-bed", { number, bed });
    assert.ok(Object.values(game.see("host").harvest.crops).includes(produce));
    assert.throws(() => game.call("host", "harvest-water", { number }), /whose turn/);
    game.call("guest", "harvest-water", { number });
    assert.throws(() => game.call("host", "harvest-pick", { number }), /whose turn/);
    game.tick(CROP_GROWTH[produce]);
    game.call("host", "harvest-pick", { number });
    for (const role of ["host", "guest"]) game.go(role, EVENT_PLACES.kitchen);
    assert.throws(() => game.call("host", "harvest-cook", { number, recipe: "tart" }), /your part/);
    game.call("host", "harvest-cook", { number, recipe: pastry });
    game.call("guest", "harvest-cook", { number, recipe: drink });
    for (const role of ["host", "guest"]) {
      game.go(role, EVENT_PLACES.picnic);
      game.call(role, "harvest-serve", { number });
    }
    assert.equal(villageEventSuggestion(game.see("guest")).label, "Taste our garden picnic");
    assert.throws(() => game.call("host", "harvest-start", { format: "paired" }), /Taste the picnic/);
    for (const role of ["host", "guest"]) game.call(role, "harvest-taste", { number });
    assert.deepEqual(game.see("guest").harvest.tasted, { host: true, guest: true });
    assert.equal(game.see("guest").memories.filter((entry) => entry.kind === "harvest").length, 1);
    game.call("host", "harvest-start", { format: "paired" });
    assert.equal(game.see("host").harvest.plan.reader, "guest");
  }
});

test("the guide has a private map, the carrier must check in at each pin, and both unpack before the timed finish", () => {
  const game = village();
  game.call("host", "route-start", { mode: "timed" });
  const number = 1;
  const path = DELIVERY_ROUTES[0];
  assert.equal(game.see("guest").route.map, null);
  assert.equal(game.see("host").route.map.next.label, path.stops[0].label);
  game.go("guest", path.start);
  game.call("guest", "route-pickup", { number });
  assert.deepEqual(routeObstacle(game.data.route), path.closed);
  for (const [stop, point] of path.stops.entries()) {
    assert.throws(() => game.call("guest", "route-guide", { number, label: point.label, stop }), /map and whose turn/);
    game.call("host", "route-guide", { number, label: point.label, stop });
    if (stop === 0) {
      game.call("guest", "route-break", { number });
      const at = game.data.route.break.at;
      assert.deepEqual(game.see("guest").route.waypoint, point);
      assert.equal(game.see("guest").route.map, null);
      game.tick(120000);
      assert.equal(deliveryElapsed(game.data.route, at + 120000), 0);
      assert.throws(() => game.call("guest", "route-arrive", { number, stop }), /Both players need to be ready/);
      game.call("host", "route-ready", { number, at });
      assert.equal(game.see("guest").route.break.ready.host, true);
      game.call("guest", "route-ready", { number, at });
      assert.equal(game.data.route.break, null);
    }
    assert.throws(() => game.call("guest", "route-arrive", { number, stop }), /Walk to/);
    game.go("guest", point);
    game.call("guest", "route-arrive", { number, stop });
    game.tick(4000);
  }
  game.call("guest", "route-unpack", { number });
  assert.equal(game.data.route.stage, "unpack");
  game.go("host", EVENT_PLACES.picnic);
  game.call("host", "route-unpack", { number });
  assert.equal(game.data.route.best[0], 12000);
  game.call("host", "route-start", { mode: "relaxed" });
  assert.equal(game.data.route.guide, "guest");
  assert.equal(game.data.route.variant, 1);
  const alternate = DELIVERY_ROUTES[1];
  game.go("host", alternate.start);
  game.call("host", "route-pickup", { number: 2 });
  for (const [stop, point] of alternate.stops.entries()) {
    game.call("guest", "route-guide", { number: 2, label: point.label, stop });
    game.go("host", point);
    game.call("host", "route-arrive", { number: 2, stop });
    game.tick(35000);
  }
  game.go("guest", EVENT_PLACES.picnic);
  game.call("host", "route-unpack", { number: 2 });
  game.call("guest", "route-unpack", { number: 2 });
  assert.equal(game.data.route.stage, "done");
  assert.deepEqual(game.data.route.best, { 0: 12000 });
});

test("each role can reach the activity stations, and the basket routes stay clear of their puddles", () => {
  for (const role of ["host", "guest"]) {
    for (const point of Object.values(EVENT_PLACES))
      assert.ok(villagePath(VILLAGE_SPAWN, projectStand(point, role)).length, `${role} can reach ${point.label}`);
    for (const route of DELIVERY_ROUTES) {
      const { closed } = route;
      const dry = (x, z) => villageWalkable(x, z) &&
        (Math.abs(x - closed.x) > closed.w / 2 + 0.22 || Math.abs(z - closed.z) > closed.d / 2 + 0.22);
      let last = projectStand(route.start, role);
      for (const stop of route.stops) {
        const next = projectStand(stop, role);
        assert.ok(villagePath(last, next, dry).length, `${role} can reach ${stop.label} on ${route.name}`);
        last = next;
      }
    }
  }
});
