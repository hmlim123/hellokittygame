import { test } from "node:test";
import assert from "node:assert/strict";
import { newVillageProjects, updateVillageProjects, villageProjectsView } from "./village-projects.mjs";
import { eatSavedCafeCookie, saveCafeMemory, recordVillageMemories, villageMemoryPhoto, villageMemories, memoryPlace, pipLeftAReply, PIP_REPLY_SPOT } from "./village-scrapbook.mjs";

import { VILLAGE_SPAWN, villagePath } from "./village-world.mjs";

const image = "data:image/jpeg;base64,/9j/AAAA";
const previousFestival = { theme: "lantern", number: 1, at: 1000, image };

test("older completed events migrate, keep their photos after a new festival, and can be pinned by either role", () => {
  const legacy = {
    ...newVillageProjects(),
    lastFestival: previousFestival,
    harvest: { stage: "done", number: 1, crops: { berries: "blueberry", herbs: "mint" }, recipes: { berries: "shortcake", herbs: "iced" } },
    route: { stage: "done", number: 1, variant: 0, mode: "timed", started: 1000, finished: 22000 },
  };
  legacy.corner.site = "garden";
  const second = recordVillageMemories(legacy, { ...legacy, lastFestival: { theme: "berry", number: 2, at: 30000, image, photoSite: "garden" } }, 30000);
  assert.deepEqual(villageMemories(second).map((entry) => entry.id), ["festival-2", "route-1", "festival-1", "harvest-1"]);
  assert.equal(villageMemoryPhoto(second, "festival-1"), image);
  assert.equal(villageMemoryPhoto(second, "route-1"), null);
  const context = { now: 40000, journal: [] };
  const pinned = updateVillageProjects(second, "guest", { action: "scrapbook-pin", value: "festival-1" }, context);
  const view = villageProjectsView(pinned, "host", []);
  assert.equal(view.pinnedMemory.image, image);
  assert.equal(view.pinnedMemory.id, "festival-1");
  assert.equal(view.memories[0].place.label, "Together Corner");
  assert.equal(view.memories.find((entry) => entry.id === "festival-1").place.label, "Festival plaza");
  assert.ok(view.memories.every(({ place }) => villagePath(VILLAGE_SPAWN, place).length));
  assert.ok(view.memories.every((entry) => !("image" in entry)));
  assert.throws(() => updateVillageProjects(pinned, "host", { action: "scrapbook-pin", value: "invented" }, context), /saved memory/);
  const cleared = updateVillageProjects(pinned, "host", { action: "scrapbook-pin", value: null }, context);
  assert.equal(villageProjectsView(cleared, "guest", []).pinnedMemory, null);
});

test("the timeline is bounded and retains an older pinned memory", () => {
  const state = newVillageProjects();
  state.scrapbook = Array.from({ length: 61 }, (_, index) => ({ id: `route-${index}`, at: index, kind: "route" }));
  state.corner.memory = "route-0";
  const recent = villageMemories(state);
  assert.equal(recent.length, 60);
  assert.equal(recent[0].id, "route-60");
  assert.equal(recent.at(-1).id, "route-0");
});

test("a café ending saves once, preserves a plate for Pip, and shares one leftover between both players", () => {
  const state = newVillageProjects();
  const lemon = { phase: "done", round: 3, menu: { recipe: "lemon", tea: "Berry tea", ending: "pip", batch: "fresh" } };
  const withPip = saveCafeMemory(state, "visit-one", lemon, 1100);
  assert.deepEqual(withPip.pipPlate, { id: "cafe-visit-one-3", visit: "visit-one", recipe: "lemon", icing: "lemon", sundae: false });
  assert.equal(pipLeftAReply(withPip.pipPlate, "visit-one"), false);
  assert.equal(pipLeftAReply(withPip.pipPlate, "visit-two"), true);
  assert.equal(pipLeftAReply(withPip.pipPlate, null), false);
  assert.equal(pipLeftAReply({ id: "cafe-visit-one-3" }, "visit-one"), false);
  assert.ok(villagePath(VILLAGE_SPAWN, PIP_REPLY_SPOT).length);
  assert.equal(saveCafeMemory(withPip, "visit-one", lemon, 1200), withPip);
  const withTin = saveCafeMemory(withPip, "visit-two", {
    phase: "done", round: 3, shelter: { underCover: true }, menu: { recipe: "stars", tea: "Mint tea", ending: "take", batch: "sundae" },
  }, 2000);
  assert.deepEqual(withTin.pipPlate, withPip.pipPlate);
  const saved = villageMemories(withTin).find(({ id }) => id === "cafe-visit-two-3");
  assert.equal(saved.summary, "Cookie crumble sundaes · Mint tea");
  assert.equal(memoryPlace(saved).label, "Café awning");
  assert.ok(villagePath(VILLAGE_SPAWN, memoryPlace(saved)).length);
  assert.equal(eatSavedCafeCookie(withTin, "cafe-visit-one-3"), withTin);
  const shared = eatSavedCafeCookie(withTin, saved.id);
  assert.equal(villageMemories(shared).find(({ id }) => id === saved.id).eaten, true);
  assert.equal(eatSavedCafeCookie(shared, saved.id), shared);
});
