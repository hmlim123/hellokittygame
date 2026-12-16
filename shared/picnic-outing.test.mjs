import assert from "node:assert/strict";
import test from "node:test";
import {
  journalCards, OUTING_PHOTO_LIMIT, OUTING_SPOTS, outingSeat, outingView, playMeetup, playOuting, restoreOuting, writeJournalNote,
} from "./picnic-outing.mjs";
import { VILLAGE_SPAWN, villagePath } from "./village-world.mjs";

function visit() {
  const actor = (id) => ({ id, ...VILLAGE_SPAWN, area: "village", speed: 0, socket: { readyState: 1 }, outingsReady: true });
  return { host: actor("host"), guest: actor("guest") };
}

test("two seats own the outing choices and archive a chosen photo once", () => {
  const room = visit();
  let journal = [];
  const play = (role, action, fields = {}, now = 1000) => {
    const result = playOuting(room, room[role], { action, id: "outing", ...fields }, now, journal, () => "outing");
    if (result) {
      room.outing = result.outing;
      if (result.photo) room.together = result.photo;
      if (result.journal) journal = result.journal;
    }
    return result;
  };
  play("host", "start");
  assert.equal(play("guest", "food", { value: "tart" }), null);
  assert.equal(play("host", "spot", { value: "garden" }), null);
  play("host", "food", { value: "tart" });
  play("guest", "spot", { value: "garden" });
  assert.equal(outingView(room.outing).phase, "setup");
  assert.equal(play("host", "serve"), null);
  for (const id of ["host", "guest"]) {
    const seat = outingSeat(OUTING_SPOTS.garden, id);
    assert.ok(villagePath(VILLAGE_SPAWN, seat).length);
    Object.assign(room[id], seat);
  }
  play("host", "serve");
  play("guest", "flowers", { value: "daisies" });
  play("guest", "music", { value: "quiet" });
  assert.equal(outingView(room.outing).phase, "photo");
  assert.equal(play("host", "ready").photo, undefined);
  assert.deepEqual(restoreOuting(room.outing).ready, { host: false, guest: false });
  play("guest", "pose", { value: "wave" });
  assert.equal(outingView(room.outing).ready.host, false);
  play("host", "ready");
  const photo = play("guest", "ready", {}, 1200).photo;
  assert.equal(photo.pose, "wave");
  assert.equal(photo.shot, "outing");
  assert.equal(photo.at, 1650);
  const image = "data:image/jpeg;base64,/9j/4AAA";
  assert.equal(play("host", "upload", { at: photo.at + 1, image }, 4800), null);
  assert.equal(play("host", "upload", { at: photo.at, image: image + "A".repeat(OUTING_PHOTO_LIMIT) }, 4800), null);
  play("host", "upload", { at: photo.at, image }, 4800);
  assert.equal(play("guest", "upload", { at: photo.at, image }, 4800), null);
  assert.equal(play("host", "save", {}, 4900), null);
  play("host", "save", {}, 8000);
  assert.equal(journal.length, 1);
  assert.equal(journal[0].image, image);
  assert.equal(journalCards(journal)[0].image, undefined);
  assert.equal(play("guest", "save", {}, 8100), null);
  journal = writeJournalNote(journal, { id: "outing", note: "The garden!", sticker: "flower" }, "guest");
  assert.deepEqual(journal[0].notes, { host: { text: "", sticker: null }, guest: { text: "The garden!", sticker: "flower" } });
});

test("personal expressions, shared framing and a full roll retake stay synchronized", () => {
  const room = visit();
  const original = "data:image/jpeg;base64,/9j/4AAA";
  const replacement = "data:image/jpeg;base64,/9j/4BBB";
  const ready = { host: false, guest: false };
  room.outing = {
    id: "picnic", food: "tart", spot: "table", served: true, flowers: "lavender", music: "quiet", ready,
    pose: "lean", photos: [1, 2, 3].map((at) => ({ at, image: original })), favorite: 2,
  };
  for (const role of ["host", "guest"]) Object.assign(room[role], outingSeat(OUTING_SPOTS.table, role));
  function play(role, action, value, now = 20000, image, at) {
    const next = playOuting(room, room[role], { id: "picnic", action, value, image, at }, now, [], () => "new");
    if (next) room.outing = next.outing;
    if (next?.photo) room.together = next.photo;
    return next;
  }
  assert.equal(play("host", "ready"), null);
  assert.equal(play("guest", "retake", 2).outing.photos[1].image, original);
  play("host", "ready");
  play("guest", "expression", "wink");
  assert.deepEqual(room.outing.ready, ready);
  play("host", "expression", "wave");
  play("guest", "framing", "wide");
  play("host", "ready");
  const shot = play("guest", "ready").photo;
  assert.deepEqual(shot.expressions, { host: "wave", guest: "wink" });
  assert.equal(shot.framing, "wide");
  assert.equal(shot.retakeAt, 2);
  assert.equal(play("host", "framing", "portrait"), null);
  assert.equal(play("guest", "upload", null, 23600, original, shot.at - 1), null);
  assert.equal(room.outing.photos[1].image, original);
  play("guest", "upload", null, 23600, replacement, shot.at);
  assert.deepEqual(room.outing.photos.map((p) => p.at), [1, shot.at, 3]);
  assert.equal(room.outing.favorite, shot.at);
  assert.equal(room.outing.retake, null);
  let journal = play("guest", "save", null, 27000).journal;
  journal = writeJournalNote(journal, { id: "picnic", note: "", sticker: null, caption: "Our second take" }, "guest");
  journal = writeJournalNote(journal, { id: "picnic", note: "The tarts!", sticker: null }, "guest");
  assert.equal(journalCards(journal)[0].notes.guest.caption, "Our second take");
  assert.equal(journalCards(journal)[0].notes.host.caption, undefined);
});

test("one marker gets a reply from the other seat and stays hidden during Hide & Dash", () => {
  const room = visit();
  const marker = playMeetup(room, room.host, { action: "place", x: 1.8, z: 1.7 }, 1000);
  assert.equal(marker.from, "host");
  room.meetup = marker;
  assert.equal(playMeetup(room, room.host, { action: "reply", at: marker.at, value: "coming" }, 1100), null);
  assert.equal(playMeetup(room, room.guest, { action: "reply", at: marker.at, value: "coming" }, 1100).reply, "coming");
  assert.equal(playMeetup(room, room.guest, { action: "reply", at: marker.at, value: "coming" }, 90000), null);
  room.hideDash = { endAt: 10000 };
  assert.equal(playMeetup(room, room.guest, { action: "place", x: 1.8, z: 1.7 }, 2000), null);
});

test("next visit swaps the picnic planner and cook without changing legacy clients", () => {
  const room = visit();
  room.host.outingRolesReady = room.guest.outingRolesReady = true;
  const journal = [{ id: "last", picnicHost: "guest" }, { id: "legacy" }];
  const play = (role, action, value) => {
    const next = playOuting(room, room[role], { id: "new", action, value }, 30000, journal, () => "new");
    if (next) room.outing = next.outing;
    return next;
  };
  assert.equal(play("guest", "start").outing.picnicHost, "host");
  assert.equal(play("guest", "spot", "table"), null);
  assert.equal(play("host", "food", "tart"), null);
  assert.equal(play("host", "spot", "garden").outing.spot, "garden");
  assert.equal(play("guest", "food", "tart").outing.food, "tart");
  room.outing.saved = true;
  assert.equal(play("host", "start").outing.picnicHost, "host");
  room.guest.outingRolesReady = false;
  delete room.outing;
  assert.equal(play("guest", "start").outing.picnicHost, "guest");
});
