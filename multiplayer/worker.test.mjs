import { WebSocket } from "ws";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestWorker } from "./test-runtime.mjs";
import { teaBenchSeat } from "../shared/bench-tea.mjs";
import { marketSpot } from "../shared/village-market.mjs";
const origin = "https://hmlim123.github.io",
  setupKey = "local-worker-fixture-private-owner-setup-key";
async function setup(t, options = {}) {
  const mf = await createTestWorker(options);
  t.after(() => mf.dispose());
  const request = async (path, input, token = "", requestOrigin = origin) => {
    const r = await mf.dispatchFetch("http://localhost" + path, {
      method: input ? "POST" : "GET",
      headers: {
        Origin: requestOrigin,
        ...(input ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: input ? JSON.stringify(input) : undefined,
    });
    return { status: r.status, body: await r.json() };
  };
  return { mf, request };
}
async function client(mf, hello) {
  const url = new URL("/visit", await mf.ready);
  const ws = new WebSocket(url.href.replace(/^http/, "ws"), { origin });
  await new Promise((resolve, reject) => {
    ws.once("open", resolve);
    ws.once("error", reject);
  });
  const messages = [];
  ws.addEventListener("message", (e) => messages.push(JSON.parse(e.data)));
  const until = async (fn) => {
    const end = Date.now() + 4000;
    while (Date.now() < end) {
      const m = messages.find(fn);
      if (m) return m;
      await new Promise((r) => setTimeout(r, 5));
    }
    throw Error("No matching packet: " + JSON.stringify(messages));
  };
  ws.send(JSON.stringify(hello));
  return {
    ws,
    messages,
    until,
    send: (m) => ws.send(JSON.stringify(m)),
    clear: () => {
      messages.length = 0;
    },
  };
}
async function pair(t, options = {}, position, features = {}) {
  const s = await setup(t, options);
  const n = (
    await s.request("/account/setup", {
      setupKey,
      password: "Nancy local password",
    })
  ).body;
  assert.equal(n.profile.id, "nancy");
  const invite = (await s.request("/account/invite", {}, n.token)).body.invite;
  const m = (
    await s.request("/account/register", {
      invite,
      password: "Melody local password",
    })
  ).body;
  const room = (await s.request("/rooms", { position }, n.token)).body;
  const host = await client(s.mf, {
    type: "hello",
    ...room,
    ...features,
    accountToken: n.token,
  });
  await host.until((m) => m.type === "welcome");
  const guest = await client(s.mf, {
    type: "join",
    roomId: room.roomId,
    invite: room.invite,
    accountToken: m.token,
    name: "Nancy",
    ...features,
  });
  const guestTicket = await guest.until((m) => m.type === "welcome");
  return { ...s, n, m, room, host, guest, guestTicket };
}
test("the actual Cloudflare runtime stores two invited, password-protected identities", async (t) => {
  const s = await pair(t);
  assert.equal(s.guestTicket.you.character, "melody");
  const state = await s.host.until(
    (m) => m.type === "state" && m.players.length === 2,
  );
  assert.deepEqual(
    state.players.map((p) => [p.profile, p.character]),
    [
      ["nancy", "kitty"],
      ["melody", "melody"],
    ],
  );
  assert.equal((await s.request("/rooms", {}, s.m.token)).status, 401);
  assert.equal(
    (
      await s.request("/account/login", {
        profile: "melody",
        password: "wrong password",
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await s.request("/account/register", {
        invite: s.room.invite,
        password: "Another password",
      })
    ).status,
    403,
  );
});
test("origins, owner setup keys, malformed payloads and anonymous sockets fail closed", async (t) => {
  const s = await setup(t);
  assert.equal(
    (await s.request("/account", undefined, "", "https://other.example"))
      .status,
    403,
  );
  assert.equal(
    (
      await s.request("/account/setup", {
        setupKey: "wrong",
        password: "Nancy local password",
      })
    ).status,
    403,
  );
  assert.equal((await s.request("/rooms", {})).status, 401);
  const r = await s.mf.dispatchFetch("http://localhost/rooms", {
    method: "POST",
    headers: { Origin: origin },
    body: "x".repeat(4097),
  });
  assert.equal(r.status, 413);
  const missing = await createTestWorker({ setupKey: "" });
  t.after(() => missing.dispose());
  assert.equal(
    (await missing.dispatchFetch("http://localhost/health")).status,
    503,
  );
});
test("login tokens cannot swap avatars, reuse the other role’s ticket or add a third guest", async (t) => {
  const s = await pair(t);
  const stolen = await client(s.mf, {
    type: "hello",
    ...s.room,
    accountToken: s.m.token,
  });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(
    stolen.messages.some((m) => m.type === "welcome"),
    false,
  );
  const anonymous = await client(s.mf, { type: "hello", ...s.room });
  await anonymous.until((m) => m.type === "error");
  const extra = await client(s.mf, {
    type: "join",
    roomId: s.room.roomId,
    invite: s.room.invite,
    accountToken: s.m.token,
  });
  await extra.until((m) => m.type === "error");
  s.guest.send({
    type: "appearance",
    appearance: { outfit: "sailor", character: "kitty", profile: "nancy" },
  });
  const state = await s.host.until(
    (m) =>
      m.type === "state" &&
      m.players.some((p) => p.appearance.outfit === "sailor"),
  );
  assert.equal(
    state.players.find((p) => p.profile === "melody").character,
    "melody",
  );
});
test("private voice signals reach only the invited peer and never appear in gameplay state", async (t) => {
  const { request, guest, host, guestTicket } = await pair(t);
  assert.equal(guestTicket.voiceAvailable, true);
  const health = (await request("/health")).body;
  assert.equal(health.voiceAvailable, true);
  assert.equal(health.visitGuidanceAvailable, true);
  const callId = randomUUID();
  const invitation = { type: "voice", kind: "invite", callId };
  host.send({ ...invitation, ignored: "this does not get relayed" });
  assert.deepEqual(await guest.until((m) => m.type === "voice"), invitation);

  // Invalid sessions and additional media are skipped. A legitimate audio
  // description can exceed the size of an ordinary gameplay message.
  host.send({ ...invitation, callId: "invalid" });
  host.send({ ...invitation, kind: "offer", sdp: "v=0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\n" });
  const offer = {
    ...invitation,
    kind: "offer",
    sdp: "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n" + "a=ice-options:trickle\r\n".repeat(220),
  };
  host.send(offer);
  assert.deepEqual(await guest.until((m) => m.kind === "offer"), offer);
  const decline = { ...invitation, kind: "decline" };
  guest.send(decline);
  assert.deepEqual(await host.until((m) => m.type === "voice"), decline);
  assert.deepEqual(guest.messages.filter((m) => m.type === "voice"), [invitation, offer]);
  for (const state of guest.messages.filter((m) => m.type === "state")) {
    assert.ok(!JSON.stringify(state).includes(callId));
  }
});
test("Hide & Dash keeps the hider’s movements private without interrupting voice or presence", async (t) => {
  const { host, guest } = await pair(t, {}, { x: -5, z: 1 }, { hideDash: true });
  const dash = (client, action, round = 1) => client.send({ type: "hide-dash", action, round });
  const phase = (client, stage, round = 1) => client.until((m) =>
    m.hideDash?.round === round && m.hideDash.phase === stage);
  await host.until((m) => m.hideDash?.phase === "idle" && m.hideDash.available);
  dash(host, "invite-hide", 0);
  await phase(guest, "invite");
  dash(guest, "accept");
  const counting = await phase(guest, "hiding");
  const mask = counting.players.find((p) => p.id === "host");
  assert.equal(mask.area, "hidden");
  assert.equal(mask.connected, true);
  guest.send({ type: "move", x: -6.2, z: 1, yaw: 0, area: "village" });
  await guest.until((m) => m.type === "correction");

  const signal = { type: "voice", kind: "invite", callId: randomUUID() };
  host.send(signal);
  assert.deepEqual(await guest.until((m) => m.type === "voice"), signal);
  host.clear();
  guest.clear();
  host.send({ type: "move", x: -3.7, z: 1, yaw: 0, area: "village" });
  await host.until((m) => m.players?.some((p) => p.id === "host" && p.x > -3.8));
  const moved = await phase(guest, "hiding");
  assert.deepEqual(moved.players.find((p) => p.id === "host"), mask);

  dash(host, "hidden");
  await phase(guest, "seeking");
  dash(guest, "hint");
  const clue = await guest.until((m) => m.hideDash?.hints === 1);
  assert.equal(clue.hideDash.hint, "Close by");
  const privateClue = await host.until((m) => m.hideDash?.hints === 1);
  assert.equal(privateClue.hideDash.hint, null);
  guest.send({ type: "move", x: -5.15, z: 1, yaw: 0, area: "village" });
  const chase = await phase(guest, "chase");
  assert.equal(chase.players.find((p) => p.id === "host").area, "village");
  assert.ok(chase.players.find((p) => p.id === "host").x > -3.8);
  guest.ws.close();
  const result = await phase(host, "result");
  assert.equal(result.hideDash.result, "friend-left");
});
test("the same authoritative rules synchronize motion, plain chat, gestures and reject teleporting", async (t) => {
  const s = await pair(t);
  s.guest.send({ type: "move", x: 999, z: 999, yaw: 0 });
  await s.guest.until((m) => m.type === "correction");
  s.guest.send({ type: "chat", text: "Hello Nancy ♡ <b>plain text</b>" });
  const chat = await s.host.until(
    (m) => m.type === "state" && m.chat.length === 1,
  );
  assert.equal(chat.chat[0].text, "Hello Nancy ♡ <b>plain text</b>");
  s.guest.send({ type: "gesture", kind: "dance" });
  await s.host.until(
    (m) =>
      m.type === "state" &&
      m.players.some(
        (p) => p.profile === "melody" && p.gesture.kind === "dance",
      ),
  );
  const p = s.guestTicket.you;
  s.guest.send({ type: "move", x: p.x + 0.1, z: p.z, yaw: 0.3 });
  await s.host.until(
    (m) =>
      m.type === "state" &&
      m.players.some((a) => a.profile === "melody" && a.x > p.x + 0.05),
  );
});
test("a nearby pair can complete one shared picnic and only Nancy can end it", async (t) => {
  const s = await pair(t, {}, { x: -5.5, z: 4.2 });
  for (const [client, slot] of [
    [s.host, 0],
    [s.guest, 1],
    [s.host, 2],
  ])
    client.send({ type: "picnic", slot });
  const state = await s.host.until(
    (m) => m.type === "state" && m.picnic.every(Boolean),
  );
  assert.deepEqual(state.picnic, [true, true, true]);
  s.guest.send({ type: "end" });
  await s.guest.until(
    (m) => m.type === "error" && m.message.includes("Only the host"),
  );
  s.host.send({ type: "end" });
  await s.guest.until((m) => m.type === "ended");
});
test("SQL persistence restores accounts and private tickets after a whole runtime restart", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "kitty-free-persist-"));
  const first = await pair(t, { persist: dir }, { x: -1.8, z: 1.6 });
  first.host.send({ type: "postcard-walk", action: "choose", stop: "plaza", revision: 0 });
  first.guest.send({ type: "postcard-walk", action: "choose", stop: "garden", revision: 0 });
  const chosen = await first.guest.until((m) => m.postcardWalk?.host && m.postcardWalk?.guest);
  assert.equal(chosen.postcardWalk.revision, 2);
  first.host.send({ type: "postcard-walk", action: "stamp", stop: "plaza", revision: 2 });
  await first.guest.until((m) => m.postcardWalk?.stamps === 1);
  first.host.send({ type: "lantern-evening", action: "choose", color: "rose", revision: 0 });
  first.guest.send({ type: "lantern-evening", action: "choose", color: "lavender", revision: 0 });
  await first.guest.until((m) => m.lanternEvening?.host.color && m.lanternEvening?.guest.color);
  first.host.send({ type: "lantern-evening", action: "light", revision: 2 });
  const partiallyLit = await first.guest.until((m) => m.lanternEvening?.host.lit);
  first.host.send({ type: "clue-trail", action: "start", round: 0 });
  const hostClue = (await first.host.until((m) => m.clueTrail?.round === 1)).clueTrail;
  const guestClue = (await first.guest.until((m) => m.clueTrail?.round === 1)).clueTrail;
  assert.notEqual(guestClue.clue, hostClue.clue);
  assert.equal(guestClue.partnerClue, null);
  assert.equal(Object.hasOwn(guestClue, "target"), false);
  first.host.send({ type: "clue-trail", action: "share", round: 1 });
  await first.guest.until((m) => m.clueTrail?.partnerClue === hostClue.clue);
  first.guest.send({ type: "petal-match", action: "start", round: 0 });
  await first.host.until((m) => m.petalMatch?.round === 1);
  first.host.send({ type: "petal-match", action: "pick", round: 1, choice: "rose" });
  const hiddenPick = (await first.guest.until((m) => m.petalMatch?.partnerReady)).petalMatch;
  assert.equal(hiddenPick.partner, null);
  first.host.ws.close(1000, "Reload");
  first.guest.ws.close(1000, "Reload");
  await new Promise((r) => setTimeout(r, 50));
  await first.mf.dispose();
  const second = await setup(t, { persist: dir });
  t.after(() => rm(dir, { recursive: true, force: true }));
  const login = await second.request("/account/login", {
    profile: "melody",
    password: "Melody local password",
  });
  assert.equal(login.status, 200);
  const guest = await client(second.mf, {
    type: "hello",
    roomId: first.room.roomId,
    token: first.guestTicket.token,
    accountToken: login.body.token,
  });
  const ready = await guest.until((m) => m.type === "welcome");
  assert.equal(ready.you.character, "melody");
  const snapshot = await guest.until((m) => m.type === "state");
  assert.deepEqual(snapshot.postcardWalk, {
    host: "plaza",
    guest: "garden",
    stamps: 1,
    revision: 3,
    roleRevisions: chosen.postcardWalk.roleRevisions,
    completedAt: null,
  });
  assert.deepEqual(snapshot.lanternEvening, {
    host: { color: "rose", lit: true },
    guest: { color: "lavender", lit: false },
    revision: 3,
    roleRevisions: partiallyLit.lanternEvening.roleRevisions,
  });
  assert.equal(snapshot.clueTrail.clue, guestClue.clue);
  assert.equal(snapshot.clueTrail.partnerClue, hostClue.clue);
  assert.deepEqual(snapshot.petalMatch, hiddenPick);
  const host = await client(second.mf, { type: "hello", ...first.room, accountToken: first.n.token });
  await host.until((m) => m.type === "welcome");
  guest.send({ type: "petal-match", action: "pick", round: 1, choice: "rose" });
  const result = (await host.until((m) => m.petalMatch?.finished)).petalMatch;
  assert.equal(result.partner, "rose");
  assert.equal(result.matches, 1);
  assert.equal((await second.request("/account")).body.melodyRegistered, true);
});
test("the tea bench keeps both seats and readiness across a Worker restart", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "kitty-bench-persist-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const first = await pair(t, { persist: dir }, teaBenchSeat("host"));
  first.host.send({ type: "bench-tea", action: "sit" });
  first.guest.send({ type: "bench-tea", action: "sit" });
  await first.host.until((m) => m.benchTea?.seated.host && m.benchTea?.seated.guest);
  first.host.send({ type: "bench-tea", action: "ready", toastAt: 0 });
  await first.guest.until((m) => m.benchTea?.ready.host);
  first.host.ws.close(1000, "Reload");
  first.guest.ws.close(1000, "Reload");
  await first.mf.dispose();
  const second = await setup(t, { persist: dir });
  const host = await client(second.mf, { type: "hello", ...first.room, accountToken: first.n.token });
  const guest = await client(second.mf, {
    type: "hello", roomId: first.room.roomId, token: first.guestTicket.token, accountToken: first.m.token,
  });
  const ready = await guest.until((m) => m.benchTea?.ready.host);
  assert.deepEqual(ready.benchTea.seated, { host: true, guest: true });
  guest.send({ type: "bench-tea", action: "ready", toastAt: 0 });
  const hostToast = await host.until((m) => m.benchTea?.toastAt > 0);
  const guestToast = await guest.until((m) => m.benchTea?.toastAt > 0);
  assert.equal(hostToast.benchTea.toastAt, guestToast.benchTea.toastAt);
});

test("the market keeps the ticket private and restores a handed parcel after a Worker restart", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "kitty-market-persist-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const first = await pair(t, { persist: dir }, marketSpot("host"));
  const play = (player, action, item) => player.send({
    type: "village-market", action, item, shift: action === "start" ? 0 : 1, served: 0, attempt: 0,
  });
  play(first.host, "start");
  const order = (await first.host.until((m) => !!m.villageMarket?.ticket)).villageMarket.ticket;
  const stock = (await first.guest.until((m) => m.villageMarket?.shift === 1)).villageMarket;
  assert.equal(stock.ticket, null);
  assert.ok(stock.choices.includes(order.drink));
  play(first.host, "wrap", order.treat);
  play(first.host, "hand-over", order.treat);
  const handed = (await first.guest.until((m) => m.villageMarket?.partnerHanded)).villageMarket;
  assert.equal(handed.own.item, null);
  assert.equal(handed.ticket, null);
  first.host.ws.close(1000, "Reload");
  first.guest.ws.close(1000, "Reload");
  await first.mf.dispose();

  const second = await setup(t, { persist: dir });
  const host = await client(second.mf, { type: "hello", ...first.room, accountToken: first.n.token });
  const guest = await client(second.mf, {
    type: "hello", roomId: first.room.roomId, token: first.guestTicket.token, accountToken: first.m.token,
  });
  const resumed = (await host.until((m) => m.villageMarket?.own.handed)).villageMarket;
  assert.deepEqual(resumed.ticket, order);
  assert.equal(resumed.own.item, order.treat);
  play(guest, "wrap", order.drink);
  play(guest, "hand-over", order.drink);
  await host.until((m) => m.villageMarket?.servedCustomer === order.customer && m.villageMarket?.served === 1);
});

test("sign-out revokes an active socket and a replacement login revokes the old session", async (t) => {
  const s = await pair(t);
  await s.request("/account/logout", {}, s.m.token);
  assert.equal(
    (await s.request("/account", undefined, s.m.token)).body.profile,
    null,
  );
  const login = await s.request("/account/login", {
    profile: "nancy",
    password: "Nancy local password",
  });
  assert.equal(login.status, 200);
  assert.equal(
    (await s.request("/account", undefined, s.n.token)).body.profile,
    null,
  );
});

test("rate limits persist when the free runtime restarts", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "kitty-free-rate-"));
  const first = await setup(t, { persist: dir });
  for (let i = 0; i < 20; i++)
    assert.equal((await first.request("/account/invite", {})).status, 401);
  await first.mf.dispose();
  const second = await setup(t, { persist: dir });
  t.after(() => rm(dir, { recursive: true, force: true }));
  assert.equal((await second.request("/account/invite", {})).status, 429);
});

test(
  "hibernation restores authenticated live sockets, gestures and positions without constant SQL writes",
  { timeout: 45000 },
  async (t) => {
    const s = await pair(t, { instrument: true });
    const details = async () =>
      (
        await s.mf.dispatchFetch("http://localhost/__test_runtime", {
          headers: { Origin: origin },
        })
      ).json();
    const before = await details();
    const p = s.guestTicket.you;
    s.guest.send({ type: "move", x: p.x + 0.12, z: p.z, yaw: 0 });
    await s.host.until(
      (m) =>
        m.type === "state" &&
        m.players.some((a) => a.profile === "melody" && a.x > p.x + 0.1),
    );
    assert.equal(
      (await details()).persistedX,
      p.x,
      "Movement must not write the room row on every packet",
    );
    // Force the actual Workerd hibernation path deterministically, retaining
    // live WebSockets while discarding the old JavaScript object instance.
    await s.mf.unsafeEvictDurableObject("nancy-village-free", "TestVillage", {
      name: "nancy-and-melody",
      webSockets: "hibernate",
    });
    const after = await details();
    assert.notEqual(
      after.instance,
      before.instance,
      "The test must exercise a real object eviction, not just idle sockets",
    );
    assert.equal(after.players.filter((p) => p.connected).length, 2);
    assert.equal(
      after.players.find((p) => p.profile === "melody").x,
      p.x + 0.12,
    );
    s.guest.clear();
    s.host.clear();
    s.guest.send({ type: "gesture", kind: "wave" });
    await s.host.until(
      (m) =>
        m.type === "state" &&
        m.players.some(
          (p) => p.profile === "melody" && p.gesture.kind === "wave",
        ),
    );
  },
);

test("paired reunion discovery is authenticated and shared moments survive reconnect", async (t) => {
  const s = await pair(t);
  assert.equal((await s.request("/meeting")).status, 401);
  assert.equal((await s.request("/meeting", undefined, s.n.token)).status, 401);
  const meeting = await s.request("/meeting", undefined, s.m.token);
  assert.equal(meeting.status, 200);
  assert.equal(meeting.body.roomId, s.room.roomId);
  s.host.clear();
  s.guest.clear();
  s.host.send({ type: "together", action: "highfive", revision: 0 });
  const h = await s.host.until((m) => m.together?.action === "highfive");
  const g = await s.guest.until((m) => m.together?.action === "highfive");
  assert.deepEqual(h.together, g.together);
  assert.equal(h.togetherAvailable, true);
  s.guest.ws.close();
  await new Promise((r) => setTimeout(r, 100));
  const resumed = await client(s.mf, {
    type: "hello",
    roomId: s.room.roomId,
    token: s.guestTicket.token,
    accountToken: s.m.token,
  });
  const restored = await resumed.until(
    (m) => m.type === "state" && m.together?.action === "highfive",
  );
  assert.deepEqual(restored.together, h.together);
});

test("village projects notify both accounts and preserve private offline deliveries across restarts and invitations", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "kitty-projects-persist-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const first = await pair(t, { persist: dir });
  const path = "/village-projects";
  assert.equal((await first.request(path)).status, 401);
  assert.equal((await first.request(path, { action: "corner-site", value: "cafe" }, first.n.token)).status, 200);
  await first.guest.until((m) => m.type === "village-projects-changed");
  const decoration = { action: "corner-item", item: "bench", value: "mint" };
  assert.equal((await first.request(path, decoration, first.m.token)).status, 200);
  first.guest.ws.close(1000, "Melody went offline");
  const parcel = { id: randomUUID(), cookie: "lemon", wrap: "gingham", note: "A cookie for your next visit" };
  const sent = await first.request(path, { action: "mail-send", ...parcel }, first.n.token);
  assert.equal(sent.body.mailbox.outgoing, "delivered");
  assert.equal(JSON.stringify(sent.body).includes(parcel.note), false);
  const replacement = await first.request("/rooms", {}, first.n.token);
  assert.equal(replacement.status, 201);
  assert.notEqual(replacement.body.roomId, first.room.roomId);
  await first.mf.dispose();

  const second = await setup(t, { persist: dir });
  const arrival = await second.request(path, null, first.m.token);
  assert.equal(arrival.status, 200);
  assert.equal(arrival.body.corner.items.bench.value, "mint");
  assert.equal(arrival.body.mailbox.inbox.note, parcel.note);
  assert.equal((await second.request(path, { action: "mail-open", id: parcel.id }, first.n.token)).status, 409);
  const opened = await second.request(path, { action: "mail-open", id: parcel.id }, first.m.token);
  assert.equal(opened.body.mailbox.inbox, null);
  assert.equal(opened.body.mailbox.opened.note, parcel.note);
});

test("festival setup persists across an invitation replacement and full Worker restart", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "kitty-festival-persist-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const first = await pair(t, { persist: dir }, { x: 6.12, z: -2.985 });
  const start = await first.request("/village-projects", {
    roomId: first.room.roomId, action: "festival-start", theme: "berry",
  }, first.n.token);
  assert.equal(start.status, 200);
  assert.equal(start.body.festival.cook, "host");
  await first.guest.until((packet) => packet.type === "village-projects-changed");
  const menu = await first.request("/village-projects", {
    roomId: first.room.roomId, action: "festival-menu", number: 1, food: "cookie", drink: "lemonade",
  }, first.n.token);
  assert.equal(menu.status, 200);
  assert.equal((await first.request("/rooms", {}, first.n.token)).status, 201);
  await first.mf.dispose();
  const restarted = await setup(t, { persist: dir });
  const snapshot = await restarted.request("/village-projects", null, first.m.token);
  assert.equal(snapshot.status, 200);
  assert.deepEqual(snapshot.body.festival.menu, { food: "cookie", drink: "lemonade" });
  assert.equal(snapshot.body.festival.stage, "setup");
  assert.equal(snapshot.body.festival.theme, "berry");
});
