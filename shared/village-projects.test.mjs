import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { marketSpot } from "./village-market.mjs";
import {
  CAFE_WINDOW_DOOR, CORNER_SITES, newVillageProjects, projectStand, updateVillageProjects, villageProjectsView,
} from "./village-projects.mjs";
import { VILLAGE_SPAWN, villagePath } from "./village-world.mjs";

function fixture() {
  const image = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ";
  const journal = [{ id: "picnic-1", at: 100, spot: "garden", image }];
  const player = (role) => ({ ...marketSpot(role), area: "village", socket: { readyState: 1 } });
  const env = {
    now: 125, journal, melodyRegistered: true,
    room: { host: player("host"), guest: player("guest"), together: { weather: "sunshine" } },
  };
  let state = newVillageProjects();
  return {
    env, image,
    play(role, action, fields) {
      state = updateVillageProjects(state, role, { action, ...fields }, env);
      return villageProjectsView(state, role, journal);
    },
    view: (role) => villageProjectsView(state, role, journal),
  };
}

test("both seats can walk to either Together Corner site from the village entrance", () => {
  for (const [name, site] of Object.entries(CORNER_SITES)) {
    for (const role of ["host", "guest"]) {
      const approach = projectStand({ x: site.x, z: site.z + 1 }, role);
      assert.ok(villagePath(VILLAGE_SPAWN, approach).length, `${role} should reach the ${name} corner`);
    }
  }
});

test("two players place and rearrange furniture and frame an archived picnic photo independently", () => {
  const { play, view, image } = fixture();
  assert.throws(() => play("host", "corner-item", { item: "bench", value: "rose" }), /Choose a spot/);
  play("host", "corner-site", { value: "cafe" });
  play("host", "corner-item", { item: "bench", value: "rose" });
  play("guest", "corner-item", { item: "flowers", value: "lavender" });
  play("guest", "corner-move", { item: "bench", position: "left" });
  play("host", "corner-item", { item: "bench", value: "honey" });
  assert.throws(() => play("guest", "corner-photo", { value: "someone-else" }), /saved picnic photo/);
  play("guest", "corner-photo", { value: "picnic-1" });
  play("host", "corner-move", { item: "photo", position: "right" });
  const moved = play("host", "corner-site", { value: "garden" }).corner;
  assert.deepEqual(view("guest").corner, moved);
  assert.equal(moved.image, image);
  assert.equal(moved.photoPosition, "right");
  assert.equal(moved.site, "garden");
  assert.deepEqual(moved.items.bench, { position: "left", value: "honey" });
  assert.deepEqual(moved.items.flowers, { position: "left", value: "lavender" });
});

test("the doorstep accepts one parcel at a time and retries never replace or re-open it", () => {
  const { env, play, view } = fixture();
  env.room = null;
  const parcel = { id: randomUUID(), cookie: "cocoa", wrap: "lavender", note: "Tea later? ♡" };
  const sent = play("host", "mail-send", parcel);
  assert.equal(sent.mailbox.outgoing, "delivered");
  assert.equal(sent.mailbox.inbox, null);
  assert.equal(JSON.stringify(sent).includes(parcel.note), false);
  assert.equal(play("host", "mail-send", parcel).revision, sent.revision);
  assert.throws(() => play("host", "mail-send", { ...parcel, id: randomUUID() }), /already a parcel/);
  assert.equal(view("guest").mailbox.inbox.note, parcel.note);
  const opened = play("guest", "mail-open", { id: parcel.id });
  assert.equal(opened.mailbox.opened.cookie, parcel.cookie);
  assert.equal(opened.mailbox.inbox, null);
  assert.equal(opened.revision, play("guest", "mail-open", { id: parcel.id }).revision);
  assert.equal(opened.revision, play("host", "mail-send", parcel).revision);
  assert.equal(view("host").mailbox.outgoing, "opened");
});

test("a stall order only reveals written clues when shared and requires a correct basket and handover", () => {
  const { env, play, view } = fixture();
  env.room.host.x += 2;
  assert.throws(() => play("host", "market-start"), /Walk to your place/);
  Object.assign(env.room.host, marketSpot("host"));
  const { number } = play("host", "market-start").market.order;
  for (const question of [0, 1]) play("host", "market-ask", { number, question });
  assert.deepEqual(view("guest").market.order.clues, [null, null]);
  assert.throws(() => play("guest", "market-pass", { number }), /whose turn/);
  play("host", "market-pass", { number });
  play("host", "market-pin", { number });
  assert.match(view("guest").market.order.clues[0], /tart/);
  assert.equal(play("guest", "market-pack", { number, food: "tart", drink: "lemonade" }).market.order.correction, "drink");
  assert.equal(play("guest", "market-pack", { number, food: "tart", drink: "tea" }).market.order.stage, "serve");
  assert.equal(play("host", "market-serve", { number }).market.served, 1);
  assert.equal(play("host", "market-start").market.order.talker, "guest");
  assert.throws(() => play("host", "market-ask", { number, question: 0 }), /order has changed/);
});

test("the window takes both jobs to publish and remains displayed through the next rainy workshop", () => {
  const { env, play, view } = fixture();
  for (const player of [env.room.host, env.room.guest]) Object.assign(player, CAFE_WINDOW_DOOR);
  assert.throws(() => play("guest", "window-start"), /raining/);
  env.room.together.weather = "rain";
  const { number } = play("guest", "window-start").window.draft;
  assert.throws(() => play("host", "window-pastry", { number, slot: 0, value: "tart" }), /Both workshop jobs/);
  assert.throws(() => play("guest", "window-publish", { number }), /Both workshop jobs/);
  for (const [slot, value] of ["tart", "cookie", "bun"].entries()) play("guest", "window-pastry", { number, slot, value });
  play("host", "window-sign", { number, light: "rose", sign: "Fresh from the oven ♡" });
  assert.equal(view("host").window.display, null);
  const finished = play("host", "window-publish", { number }).window.display;
  assert.deepEqual(finished.pastries, ["tart", "cookie", "bun"]);
  assert.equal(finished.light, "rose");
  const next = play("host", "window-start").window;
  assert.equal(next.draft.baker, "host");
  assert.deepEqual(next.display, finished);
  env.room = null;
  assert.deepEqual(view("guest").window.display, finished);
});
