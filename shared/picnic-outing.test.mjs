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
