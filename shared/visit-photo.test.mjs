import assert from "node:assert/strict";
import test from "node:test";
import { ALBUM_SHOOTS, albumMark, checkVisitPhoto, clearPhotoReady, invalidatePhotoReady, visitPhotoView } from "./visit-photo.mjs";

function village() {
  const garden = ALBUM_SHOOTS[0];
  const actor = (id) => ({ id, ...albumMark(garden, id === "host", 0), speed: 0,
    socket: { readyState: 1 }, area: "village", photoCheck: true });
  return { host: actor("host"), guest: actor("guest") };
}
const ready = (room, role, shot, time = 1000, pose = "wave", revision = 0) =>
  checkVisitPhoto(room, room[role], { action: "ready", shot, pose, revision }, time);

test("a shared album shutter needs two current confirmations at the same shoot", () => {
  const room = village();
  assert.equal(ready(room, "guest", "cafe"), null);
  assert.equal(ready(room, "guest", "garden", 1000, "lean").photo, undefined);
  assert.deepEqual(visitPhotoView(room), { host: null, guest: "garden" });
  const photo = ready(room, "host", "garden", 1100).photo;
  assert.deepEqual(photo, { id: 1, action: "photo", at: 1500, shot: "garden", pose: "lean" });
  room.together = photo;
  assert.equal(ready(room, "guest", "garden", 1200), null);
  assert.deepEqual(visitPhotoView(room), { host: null, guest: null });
});

test("movement, switching photos and reconnecting invalidate stale readiness", () => {
  const room = village();
  ready(room, "host", "garden");
  room.host.x += 0.4;
  invalidatePhotoReady(room.host);
  assert.equal(ready(room, "guest", "garden").photo, undefined);
  clearPhotoReady(room);
  assert.deepEqual(visitPhotoView(room), { host: null, guest: null });
  ready(room, "host", "quick", 1300, "still");
  const result = ready(room, "guest", "quick", 1400, "wave");
  assert.equal(result.photo.pose, "still");
  assert.equal(result.photo.shot, "quick");
  room.guest.photoCheck = false;
  assert.equal(visitPhotoView(room), null);
});
