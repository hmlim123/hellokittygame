import type { RoomBreak, RoomRound } from "../../shared/activity-break.mjs";
import { validOutingPhoto } from "../../shared/picnic-outing.mjs";
import { useOutingUI, type Meetup, type OutingView, type OutingPose, type OutingFrame } from "./picnic-outing";
import { savedOutingId, currentTogetherCheckpoint } from "./together-checkpoint";
import { deliveryWalkable, useVillageProjects } from "./village-projects";
import { visitPhotoId } from "../../shared/visit-photo.mjs";
import { isBakeActive, type bakeCarryView } from "../../shared/bake-carry.mjs";
import type { keepsakeBoxView } from "../../shared/keepsake-box.mjs";
import { activeNightDash, hideDashHeld, restoreHideDash } from "../../shared/hide-dash.mjs";
import { pauseVoiceCall, receiveVoiceSignal, stopVoiceCall, useVoiceCall, type VoiceSignal } from "./voice-call";
import { useHomeMotion } from "./home-motion";
import { homePath } from "./home-world";
import { useHomeVisit, packHousePose, unpackHousePose, VILLAGE_HOME_DOOR } from "./home-visit";
import { useCafeWorkshop } from "./cafe-workshop";
import { VisitMovementCadence } from "./visit-movement-cadence";
import { VisitClock, visitTime } from "./visit-clock";
import { visitDestination } from "../../shared/visit-destinations.mjs";
import { beginGuestSession, endGuestSession } from "./guest-session";
import { accountSession, useAccounts } from "./accounts";
import { create } from "zustand";
import { useEffect, useRef } from "react";
import { useGameStore } from "./store";
import { useVillageMotion } from "./village-motion";
import { villageWalkable, villagePath } from "./village";
import type { OutfitId, PlushId, Gesture, ItemId } from "./types";
import { normalizePostcardWalk, type PostcardWalk } from "../../shared/postcard-walk.mjs";
import { normalizeLanternEvening, type LanternEvening, type LanternColor } from "../../shared/lantern-evening.mjs";
import type { ClueTrailView } from "../../shared/clue-trail.mjs";
import type { Petal, PetalMatchView } from "../../shared/petal-match.mjs";
import { restoreBenchTea, type BenchTea } from "../../shared/bench-tea.mjs";
import type { MarketAction, MarketItem, VillageMarketView } from "../../shared/village-market.mjs";
export type HideDashAction = "invite-hide" | "invite-seek" | "accept" | "decline" | "cancel" |
  "hidden" | "hint" | "catch" | "ring" | "rematch" | "dismiss" | "tick" |
  "invite-night-hide" | "invite-night-seek" | "sweep-left" | "sweep-right" | "decoy";
type HideDashView = ReturnType<typeof restoreHideDash> & { available: boolean; night: boolean };
type KeepsakeBoxAction = "invite" | "accept" | "cancel" | "read" | "share" | "mark" | "clear" | "pull" | "tick";
type KeepsakeBoxView = ReturnType<typeof keepsakeBoxView>;
type BakeCarryView = ReturnType<typeof bakeCarryView>;
type BakeCarryAction = "invite" | "accept" | "cancel" | "share" | "add" | "tray" | "icing" |
  "oven" | "pull" | "grip" | "walk" | "hold" | "pickup" | "serve" | "cheers" | "taste" |
  "plan-menu" | "replay-menu" | "choose-menu" | "lock-menu" | "check-batch" | "finish-batch" | "rescue-batch" |
  "pack-leftovers" | "choose-ending" | "finish-picnic" | "steady" | "rain" | "collect-picnic" | "unpack-picnic";
export interface VisitPlayer {
  id: "host" | "guest";
  name: string;
  profile?: "nancy" | "melody";
  character?: "kitty" | "melody";
  x: number;
  z: number;
  yaw: number;
  speed: number;
  connected: boolean;
  area?: string;
  destination?: string | null;
  outingId?: string | null;
  holding?: "parcel" | "cup" | null;
  tool?: "watering" | null;
  appearance: { outfit: OutfitId; plush: PlushId | null; item?: ItemId };
  gesture: { id: number; kind: Gesture };
}
interface Invitation {
  server: string;
  roomId: string;
  invite: string;
}
interface Ticket {
  server: string;
  roomId: string;
  token: string;
  role: "host" | "guest";
}
interface ChatLine {
  id: string;
  role: string;
  name: string;
  text: string;
}
export type PhotoCheckId = NonNullable<ReturnType<typeof visitPhotoId>>;
export interface TogetherMoment {
  shot?: PhotoCheckId;
  id: number;
  action: string;
  at: number;
  weather: "sunshine" | "sunset" | "rain";
  baking: "mix" | "decorate" | "ready";
  pose: Exclude<OutingPose, "wink">;
  expressions?: Record<VisitPlayer["id"], OutingPose>;
  framing?: OutingFrame;
}
interface Visits {
  together: TogetherMoment | null;
  togetherAvailable: boolean;
  outing: OutingView | null;
  outingsAvailable: boolean;
  meetup: Meetup | null;
  outingImages: Record<number, string>;
  journalChange: number;
  projectsChange: number;
  outingAction(action: string, value?: string | number, extra?: { at: number; image?: string }): boolean;
  placeMeetup(point: { x: number; z: number }): boolean;
  replyMeetup(value: keyof typeof import("../../shared/picnic-outing.mjs").MEETUP_REPLIES): void;
  photoReady: { host: PhotoCheckId | null; guest: PhotoCheckId | null } | null;
  cafeOven: { stage: "warming" | "out"; at: number } | null;
  showCafeOven(stage: "warming" | "out"): void;
  checkPhoto(action: "ready" | "cancel", shot: PhotoCheckId, pose?: TogetherMoment["pose"]): void;
  voiceAvailable: boolean;
  hideDash: HideDashView | null;
  keepsakeBox: KeepsakeBoxView | null;
  bakeCarry: BakeCarryView | null;
  activityBreak: RoomBreak | null;
  activityBreakAvailable: boolean;
  activityBreakAction(round: RoomRound, action: "request" | "ready"): void;
  bakeCarryAction(action: BakeCarryAction, value?: string, tea?: string, lead?: VisitPlayer["id"]): void;
  keepsakeBoxAction(action: KeepsakeBoxAction, mark?: string): void;
  hideDashAction(action: HideDashAction): void;
  clockOffset: number;
  meet(): Promise<void>;
  togetherAction(action: string, pose?: string): void;
  status: "idle" | "connecting" | "online" | "reconnecting" | "ended" | "error";
  showResume: boolean;
  server: string;
  role: "host" | "guest" | null;
  roomId: string | null;
  invitation: Invitation | null;
  link: string;
  players: VisitPlayer[];
  chat: ChatLine[];
  picnic: boolean[];
  picnicPourAt: number;
  picnicWork: Partial<Record<VisitPlayer["id"], { slot: number; at: number }>>;
  picnicTasted: Partial<Record<VisitPlayer["id"], boolean>>;
  tastePicnicCookie(): void;
  garden: boolean[];
  postcardWalk: PostcardWalk | null;
  lanternEvening: LanternEvening | null;
  clueTrail: ClueTrailView | null;
  clueTrailAction(action: "start" | "share" | "guess" | "search", stop?: string): void;
  petalMatch: PetalMatchView | null;
  petalMatchAction(action: "start" | "pick", choice?: Petal): void;
  benchTea: BenchTea | null;
  benchTeaAction(action: "sit" | "stand" | "ready"): void;
  villageMarket: VillageMarketView | null;
  marketAction(action: MarketAction, item?: MarketItem): void;
  lanternAction(action: "choose" | "light" | "reset", color?: LanternColor): void;
  postcardWalkAction(action: "choose" | "stamp" | "reset", stop?: string): void;
  error: string;
  configure(url: string): boolean;
  host(name: string): Promise<void>;
  join(name: string, link?: string): void;
  leave(): void;
  sendChat(text: string): void;
  gesture(kind: Gesture): void;
  placePicnic(slot: number): void;
}
export function visitPartnerName(player: VisitPlayer) {
  return player.profile === "melody" ? "Melody" : player.name;
}
export function villagePartner({ players, role }: Pick<Visits, "players" | "role">) {
  return players.find(
    (p) => p.id !== role && p.connected && (!p.area || p.area === "village"),
  );
}
function hasResumeStep(visit: Visits) {
  const project = useVillageProjects.getState().active;
  return !!(isBakeActive(visit.bakeCarry) || visit.hideDash?.endAt ||
    ["locks", "cords", "opening"].includes(visit.keepsakeBox?.phase ?? "") ||
    currentTogetherCheckpoint(visit) || project === "festival" || project === "harvest" || project === "route");
}
export function visitServerUrl(
  input: string,
  gameOrigin = typeof location === "undefined" ? "" : location.origin,
) {
  try {
    const u = new URL(input.trim()),
      game = new URL(gameOrigin || "https://hmlim123.github.io");
    if (
      u.username ||
      u.password ||
      u.search ||
      u.hash ||
      !["", "/"].includes(u.pathname)
    )
      return "";
    const configured = import.meta.env.VITE_VISITS_URL || "";
    const render =
      u.protocol === "https:" && u.hostname.endsWith(".onrender.com");
    const cloudflare =
      u.protocol === "https:" && u.hostname.endsWith(".workers.dev");
    const local =
      ["localhost", "127.0.0.1"].includes(game.hostname) &&
      ["localhost", "127.0.0.1"].includes(u.hostname) &&
      u.protocol === "http:";
    const custom =
      configured &&
      u.origin === new URL(configured).origin &&
      u.protocol === "https:";
    return render || cloudflare || local || custom ? u.origin : "";
  } catch {
    return "";
  }
}
export function parseVisitLink(
  value: string,
  gameOrigin?: string,
): Invitation | null {
  try {
    const hash = value.startsWith("#")
      ? value
      : value.includes("#")
        ? new URL(value).hash
        : value;
    const encoded = hash.replace(/^#?visit=/, "");
    if (encoded.length > 2000) return null;
    const data = JSON.parse(
        atob(encoded.replace(/-/g, "+").replace(/_/g, "/")),
      ),
      server = visitServerUrl(data.server, gameOrigin);
    return server &&
      /^[0-9a-f]{16}$/.test(data.roomId) &&
      /^[A-Za-z0-9_-]{43}$/.test(data.invite)
      ? { server, roomId: data.roomId, invite: data.invite }
      : null;
  } catch {
    return null;
  }
}
function savedServer() {
  try {
    return visitServerUrl(
      import.meta.env.VITE_VISITS_URL ||
        localStorage.getItem("kitty-visits-server-v1") ||
        "",
    );
  } catch {
    return "";
  }
}
let socket: WebSocket | null = null,
  ticket: Ticket | null = null,
  generation = 0,
  retries = 0,
  timer: ReturnType<typeof setTimeout> | undefined,
  movement: ReturnType<typeof setInterval> | undefined;
function rememberTicket(value: Ticket | null) {
  ticket = value;
  try {
    if (value)
      sessionStorage.setItem("kitty-private-visit-v1", JSON.stringify(value));
    else sessionStorage.removeItem("kitty-private-visit-v1");
  } catch {}
}
const transmit = (value: object) => {
  if (socket?.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify(value));
  return true;
};
function restorePersonalSave() {
  endGuestSession((original) => useGameStore.setState(original));
}
function finishHomeVisit() {
  if (useHomeVisit.getState().arrival && useVisitsStore.getState().role === "guest")
    useGameStore.getState().enterVillage();
  useHomeVisit.setState({ arrival: null });
}
export function sendVisitVoice(signal: VoiceSignal) {
  transmit(signal);
}
function stopTransport() {
  stopVoiceCall();
  generation++;
  clearTimeout(timer);
  clearInterval(movement);
  if (socket) {
    const old = socket;
    socket = null;
    old.close();
  }
}
export function invitationLink(
  invite: Invitation,
  pageAddress = location.href,
) {
  const base = new URL(import.meta.env.BASE_URL, pageAddress),
    url = new URL("adventure.html", base);
  url.hash =
    "visit=" +
    btoa(
      JSON.stringify({
        server: invite.server,
        roomId: invite.roomId,
        invite: invite.invite,
      }),
    )
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  return url.href;
}
function connect(server: string, hello: object) {
  stopTransport();
  const epoch = generation;
  const clock = new VisitClock();
  let outingToRestore: string | null = null;
  const ws = new WebSocket(server.replace(/^http/, "ws") + "/visit");
  socket = ws;
  const handshake = setTimeout(() => {
    if (epoch === generation && useVisitsStore.getState().status !== "online")
      ws.close();
  }, 25000);
  ws.onopen = () => {
    if (epoch === generation)
      ws.send(
        JSON.stringify({
          ...hello,
          hideDash: true,
          detailPlay: true,
          bakeCarry: true,
          sharedWork: true,
          cafeMenu: true,
          picnicGuide: true,
          picnicShelter: true,
          photoCheck: true,
          outings: true,
          outingRoles: true,
          ...(accountSession(server)
            ? { accountToken: accountSession(server)!.token }
            : {}),
        }),
      );
  };
  ws.onmessage = (event) => {
    if (
      epoch !== generation ||
      typeof event.data !== "string" ||
      event.data.length > 30000
    )
      return;
    let m;
    try {
      m = JSON.parse(event.data);
    } catch {
      return;
    }
    if (m.type === "welcome") {
      if (
        !["host", "guest"].includes(m.role) ||
        !/^[A-Za-z0-9_-]{43}$/.test(m.token) ||
        !/^[0-9a-f]{16}$/.test(m.roomId) ||
        !villageWalkable(m.you?.x, m.you?.z) ||
        !Number.isFinite(m.you.yaw)
      )
        return;
      clearTimeout(handshake);
      retries = 0;
      rememberTicket({
        server,
        roomId: m.roomId,
        token: m.token,
        role: m.role,
      });
      const previous = useVisitsStore.getState();
      const rejoining = previous.status === "reconnecting" &&
        previous.roomId === m.roomId && previous.role === m.role && previous.server === server;
      if (!rejoining) useVoiceCall.setState({ notice: "" });
      useVisitsStore.setState({
        status: "online",
        showResume: rejoining && hasResumeStep(previous),
        photoReady: null,
        cafeOven: null,
        ...(!rejoining ? { outing: null, meetup: null, outingImages: {}, outingsAvailable: false } : {}),
        server,
        role: m.role,
        roomId: m.roomId,
        voiceAvailable: m.voiceAvailable === true,
        ...(rejoining ? {} : { clueTrail: null, petalMatch: null, benchTea: null, villageMarket: null, hideDash: null, keepsakeBox: null, bakeCarry: null, activityBreak: null }),
        error: "",
        link:
          m.role === "host" && m.invite
            ? invitationLink({ server, roomId: m.roomId, invite: m.invite })
            : "",
      });
      const previousMotion = useVillageMotion.getState();
      const game = useGameStore.getState();
      if (m.role === "guest") beginGuestSession(game);
      else restorePersonalSave();
      const homePose = m.you.area === "home" ? unpackHousePose(m.you) : null;
      const outside = homePose ? { x: VILLAGE_HOME_DOOR.x, z: VILLAGE_HOME_DOOR.z, yaw: 0 } : m.you;
      if (homePose) {
        useHomeVisit.setState({ arrival: homePose });
        if (game.mode === "room" && game.sceneReady) useHomeMotion.setState({ relocate: homePose });
        else game.setMode("room");
      } else if (!rejoining) {
        useHomeVisit.setState({ arrival: null });
        game.enterVillage();
      }
      if (m.role === "host" || homePose)
        game.saveVillagePosition(outside.x, outside.z, outside.yaw);
      useVillageMotion.setState({
        position: { x: outside.x, z: outside.z },
        yaw: outside.yaw,
        relocate: { x: outside.x, z: outside.z, yaw: outside.yaw },
        guestVisit: m.role === "guest",
        guestName:
          typeof m.you.name === "string"
            ? m.you.name.slice(0, 24)
            : "Your friend",
        input: { x: 0, z: 0 },
        path:
          !homePose && rejoining && previousMotion.path.length
            ? villagePath(outside, previousMotion.path.at(-1)!)
            : [],
        pending: !homePose && rejoining ? previousMotion.pending : null,
      });
      if (!rejoining && !homePose) {
        outingToRestore = "token" in hello
          ? savedOutingId({ server, roomId: m.roomId, role: m.role }) : null;
        if (!outingToRestore) game.openPanel("visits");
      }
      if (location.hash.startsWith("#visit="))
        history.replaceState({}, "", location.pathname + location.search);
      const traffic = new VisitMovementCadence(m.you);
      movement = setInterval(() => {
        if (epoch !== generation) return;
        const motion = useVillageMotion.getState(),
          g = useGameStore.getState();
        const atHome = g.mode === "room" && useHomeVisit.getState().arrival;
        const home = useHomeMotion.getState();
        const target = g.mode === "village" && g.sceneReady ? motion.path.at(-1) : undefined;
        const pose = atHome ? packHousePose(g.sceneReady ? { ...home.position, yaw: home.yaw } : atHome)
          : { ...motion.position, yaw: motion.yaw };
        const packet = {
          type: "move",
          ...pose,
          dashSceneReady: g.sceneReady,
          area: g.mode === "village" ? "village" : g.mode === "room" ? "home" : "story",
          destination: target && !useVisitsStore.getState().hideDash?.endAt ? visitDestination(target) : null,
          holding: g.mode === "village" && motion.picnic === "visit"
            ? "cup"
            : g.mode === "village" && !motion.baking && (g.cozy.cookie.packed || performance.now() < motion.givingUntil)
              ? "parcel"
              : null,
          tool: g.mode === "village" && g.effect?.kind === "water" ? "watering" : null,
        };
        // A final stop is sent immediately, even when the final position did not
        // change. Idle players need only a quiet keepalive, allowing hibernation.
        const key = JSON.stringify([packet, (atHome ? home.speed : motion.speed) > 0.05]);
        if (!traffic.shouldSend(key, packet, performance.now())) return;
        transmit(packet);
      }, 100);
    } else if (m.type === "voice") {
      const { role, voiceAvailable, status } = useVisitsStore.getState();
      if (role && voiceAvailable && status === "online")
        void receiveVoiceSignal(m, { role, send: sendVisitVoice });
    } else if (m.type === "state") {
      if (
        !Array.isArray(m.players) ||
        m.players.length > 2 ||
        new Set(m.players.map((p: VisitPlayer) => p?.id)).size !==
          m.players.length ||
        m.players.some(
          (p: VisitPlayer) =>
            !p ||
            !["host", "guest"].includes(p.id) ||
            !villageWalkable(p.x, p.z) ||
            ![p.yaw, p.speed].every(Number.isFinite) ||
            typeof p.name !== "string" ||
            p.name.length > 24 ||
            !p.appearance ||
            ![
              "classic",
              "sailor",
              "picnic",
              "moonlight",
              "berry",
              "blossom",
            ].includes(p.appearance.outfit) ||
            !p.gesture ||
            ![
              "wave",
              "dance",
              "softHappy",
              "bow",
              "sip",
              "handoff",
              "present",
            ].includes(p.gesture.kind),
        )
      )
        return;
      const previous = useVisitsStore.getState();
      const wasReady = previous.picnic.every(Boolean);
      const picnic = [0, 1, 2].map((i) => m.picnic?.[i] === true);
      const garden = [0, 1, 2].map((i) => m.garden?.[i] === true);
      const hideDash = typeof m.hideDash?.available === "boolean"
        ? { ...restoreHideDash(m.hideDash), available: m.hideDash.available, night: m.hideDash.night === true }
        : null;
      const sameRoom = m.roomId === previous.roomId;
      const postcardWalk = m.postcardWalk
        ? sameRoom && previous.postcardWalk?.revision === m.postcardWalk.revision
          ? previous.postcardWalk
          : normalizePostcardWalk(m.postcardWalk)
        : null;
      const lanternEvening = m.lanternEvening
        ? sameRoom && previous.lanternEvening?.revision === m.lanternEvening.revision
          ? previous.lanternEvening
          : normalizeLanternEvening(m.lanternEvening)
        : null;
      const clueTrail = Number.isSafeInteger(m.clueTrail?.revision) &&
        Number.isSafeInteger(m.clueTrail.round) &&
        (m.clueTrail.clue === null || typeof m.clueTrail.clue === "string") &&
        (m.clueTrail.partnerClue === null || typeof m.clueTrail.partnerClue === "string")
        ? sameRoom && previous.clueTrail?.revision === m.clueTrail.revision
          ? previous.clueTrail
          : m.clueTrail
        : null;
      const petalMatch = Number.isSafeInteger(m.petalMatch?.revision) &&
        Number.isSafeInteger(m.petalMatch.round) && Number.isSafeInteger(m.petalMatch.matches)
        ? sameRoom && previous.petalMatch?.revision === m.petalMatch.revision
          ? previous.petalMatch
          : m.petalMatch
        : null;
      const benchTea = Number.isSafeInteger(m.benchTea?.revision)
        ? sameRoom && previous.benchTea?.revision === m.benchTea.revision
          ? previous.benchTea
          : restoreBenchTea(m.benchTea)
        : null;
      const villageMarket = Number.isSafeInteger(m.villageMarket?.revision) && Array.isArray(m.villageMarket.choices)
        ? sameRoom && previous.villageMarket?.revision === m.villageMarket.revision
          ? previous.villageMarket
          : m.villageMarket
        : null;
      const together: TogetherMoment | null = m.together &&
        Number.isSafeInteger(m.together.id) && Number.isFinite(m.together.at) ? m.together : null;
      if ((together?.action === "stir" || together?.action === "present") && typeof m.roomId === "string")
        useCafeWorkshop.getState().syncHandoff(m.roomId, together.action, together.at);
      const bakeCarry: BakeCarryView | null = typeof m.bakeCarry?.available === "boolean" && Number.isSafeInteger(m.bakeCarry.round)
        ? m.bakeCarry : null;
      const outing: OutingView | null = typeof m.outing?.id === "string" &&
        ["plan", "setup", "photo", "saved"].includes(m.outing.phase) && Array.isArray(m.outing.photos)
        ? m.outing : null;
      const meetup: Meetup | null = m.meetup && Number.isFinite(m.meetup.at) &&
        ["host", "guest"].includes(m.meetup.from) && villageWalkable(m.meetup.x, m.meetup.z) ? m.meetup : null;
      const activityBreak: RoomBreak | null = m.activityBreak && Number.isFinite(m.activityBreak.at) &&
        ["host", "guest"].includes(m.activityBreak.by) ? m.activityBreak : null;
      if (activityBreak && previous.activityBreak?.at !== activityBreak.at) {
        useVillageMotion.getState().stop();
        useHomeMotion.getState().stop();
      }
      useVisitsStore.setState({
        together,
        outing,
        activityBreak,
        activityBreakAvailable: m.activityBreakAvailable === true,
        meetup,
        outingsAvailable: m.outingsAvailable === true,
        ...(outing?.id !== previous.outing?.id ? { outingImages: {} } : {}),
        cafeOven: (m.cafeOven?.stage === "warming" || m.cafeOven?.stage === "out") && Number.isFinite(m.cafeOven.at)
          ? { stage: m.cafeOven.stage, at: m.cafeOven.at } : null,
        photoReady: m.photoReady && typeof m.photoReady === "object"
          ? { host: visitPhotoId(m.photoReady.host) ?? null, guest: visitPhotoId(m.photoReady.guest) ?? null }
          : null,
        hideDash,
        bakeCarry,
        keepsakeBox: typeof m.keepsakeBox?.available === "boolean" && Number.isSafeInteger(m.keepsakeBox.round)
          ? m.keepsakeBox : null,
        togetherAvailable: m.togetherAvailable === true,
        clockOffset: clock.sample(m.serverNow, visitTime()),
        players: m.players,
        chat: Array.isArray(m.chat)
          ? m.chat
              .slice(-20)
              .filter(
                (line: ChatLine) =>
                  line &&
                  typeof line.name === "string" &&
                  typeof line.text === "string" &&
                  typeof line.id === "string",
              )
              .map((line: ChatLine) => ({
                ...line,
                name: line.name.slice(0, 24),
                text: line.text.slice(0, 240),
              }))
          : [],
        picnic,
        picnicPourAt: Number.isFinite(m.picnicPourAt) ? m.picnicPourAt : 0,
        picnicWork: m.picnicWork ?? {},
        picnicTasted: { host: m.picnicTasted?.host === true, guest: m.picnicTasted?.guest === true },
        garden,
        postcardWalk,
        lanternEvening,
        clueTrail,
        petalMatch,
        benchTea,
        villageMarket,
      });
      if (outingToRestore) {
        const game = useGameStore.getState();
        if (game.mode === "village" && !game.panel) {
          if (outing?.id === outingToRestore && !isBakeActive(bakeCarry) && !hideDash?.endAt)
            useOutingUI.setState({ open: true });
          else game.openPanel("visits");
        }
        outingToRestore = null;
      }
      if (isBakeActive(bakeCarry) && !isBakeActive(previous.bakeCarry)) {
        useVillageMotion.getState().stop();
        useVillageMotion.setState({ picnic: null, baking: null });
      }
      if (bakeCarry?.dropped && !previous.bakeCarry?.dropped) useVillageMotion.getState().stop();
      if (bakeCarry?.phase === "carry" && previous.bakeCarry?.walkAt && !bakeCarry.walkAt &&
          bakeCarry.leg === previous.bakeCarry.leg) useVillageMotion.getState().stop();
      if (hideDashHeld(hideDash, previous.role) && !hideDashHeld(previous.hideDash, previous.role)) {
        useVillageMotion.getState().stop();
        useHomeMotion.getState().stop();
        const player = (m.players as VisitPlayer[]).find((p) => p.id === previous.role);
        const game = useGameStore.getState();
        if (player?.area === "home") {
          const pose = unpackHousePose(player);
          if (pose) {
            useHomeVisit.setState({ arrival: pose });
            useHomeMotion.setState({ relocate: pose });
            if (game.mode !== "room") game.setMode("room");
          }
        } else if (player?.area === "village") {
          useVillageMotion.setState({ relocate: { x: player.x, z: player.z, yaw: player.yaw } });
          if (game.mode !== "village") {
            game.saveVillagePosition(player.x, player.z, player.yaw);
            game.enterVillage();
          }
        }
      }
      if (useVisitsStore.getState().role === "host") {
        const game = useGameStore.getState(),
          v = game.cozy.village,
          flowers = v.flowers.map((value, i) => value || garden[i]);
        if (flowers.some((value, i) => value !== v.flowers[i]))
          useGameStore.setState({
            cozy: { ...game.cozy, village: { ...v, flowers } },
          });
      }
      if (!wasReady && picnic.every(Boolean))
        useGameStore.getState().react("softHappy");
      const priorTrail = previous.clueTrail;
      if (clueTrail && priorTrail && priorTrail.round === clueTrail.round &&
          clueTrail.ownSearched && clueTrail.partnerSearched &&
          !(priorTrail.ownSearched && priorTrail.partnerSearched)) {
        useGameStore.getState().react("softHappy", "You found both ribbons together. ♡");
      }
    } else if (m.type === "outing-thumbnail") {
      const s = useVisitsStore.getState();
      if (s.outing && s.outing.id === m.id && s.outing.photos.includes(m.at) && validOutingPhoto(m.image)) {
        useVisitsStore.setState({ outingImages: { ...s.outingImages, [m.at]: m.image } });
      }
    } else if (m.type === "village-projects-changed") {
      useVisitsStore.setState((s) => ({ projectsChange: s.projectsChange + 1 }));
    } else if (m.type === "outing-journal-changed") {
      useVisitsStore.setState((s) => ({ journalChange: s.journalChange + 1 }));
    } else if (m.type === "correction" && villageWalkable(m.x, m.z)) {
      if (useGameStore.getState().mode === "room" && useHomeVisit.getState().arrival) {
        const pose = unpackHousePose(m);
        if (pose) {
          const home = useHomeMotion.getState(), destination = home.path.at(-1);
          const path = destination ? homePath(pose, destination) : [];
          useHomeMotion.setState({ relocate: pose, path, pending: path.length ? home.pending : null });
        }
        return;
      }
      // A server correction settles the position, but a tapped destination
      // should still be reached. Replan from the accepted position instead of
      // silently cancelling the walk when packets straddle an obstacle corner.
      const motion = useVillageMotion.getState();
      const route = useVillageProjects.getState().route;
      // A correction can arrive just after the local path consumed its last waypoint.
      const finishing = route?.walkedAt !== undefined && performance.now() - route.walkedAt < 20000 &&
        !motion.input.x && !motion.input.z && Math.hypot(motion.position.x - route.x, motion.position.z - route.z) < 0.34;
      const target = motion.path.at(-1) ?? (finishing ? route : null);
      const path = target ? villagePath({ x: m.x, z: m.z }, target, deliveryWalkable) : [];
      useVillageMotion.setState({
        relocate: { x: m.x, z: m.z, yaw: m.yaw },
        input: { x: 0, z: 0 },
        path,
        pending: path.length ? motion.pending : null,
      });
    } else if (m.type === "error")
      useVisitsStore.setState({ error: String(m.message).slice(0, 250) });
    else if (m.type === "ended") {
      stopTransport();
      rememberTicket(null);
      finishHomeVisit();
      restorePersonalSave();
      useVillageMotion.setState({ guestVisit: false, picnic: null, baking: null });
      useVisitsStore.setState({
        status: "ended",
        outing: null,
        meetup: null,
        outingsAvailable: false,
        outingImages: {},
        players: [],
        link: "",
        invitation: null,
        role: null,
        hideDash: null,
        keepsakeBox: null,
        bakeCarry: null,
        activityBreak: null,
        roomId: null,
        error: "This visit has ended. Your own home and memories are safe.",
      });
      useGameStore
        .getState()
        .react(
          "wave",
          "This private visit has ended. Your own home and memories are safe. ♡",
        );
    }
  };
  ws.onerror = () => {};
  ws.onclose = (event) => {
    if (
      epoch === generation &&
      ["Sign-in ended", "Sign-in required", "Sign-in expired"].includes(
        event.reason,
      )
    ) {
      useAccounts.getState().expire();
      useVisitsStore.setState({
        error: "Your sign-in ended. Sign in again to meet together.",
      });
    }
    clearTimeout(handshake);
    if (epoch !== generation) return;
    pauseVoiceCall();
    clearInterval(movement);
    if (ticket && ![1000, 1008].includes(event.code) && retries < 7) {
      useVisitsStore.setState({ status: "reconnecting" });
      const current = ticket;
      timer = setTimeout(
        () => {
          retries++;
          connect(current.server, {
            type: "hello",
            roomId: current.roomId,
            token: current.token,
          });
        },
        Math.min(10000, 700 * 2 ** retries),
      );
    } else {
      rememberTicket(null);
      finishHomeVisit();
      restorePersonalSave();
      useVillageMotion.setState({ guestVisit: false, picnic: null, baking: null });
      useVisitsStore.setState({
        status: "ended",
        players: [],
        invitation: null,
        role: null,
        hideDash: null,
        keepsakeBox: null,
        bakeCarry: null,
        activityBreak: null,
        roomId: null,
        link: "",
        error:
          useVisitsStore.getState().error ||
          "This visit is closed. You can keep enjoying your village or open a fresh invitation.",
      });
    }
  };
}
export const useVisitsStore = create<Visits>((set, get) => ({
  status: "idle",
  together: null,
  togetherAvailable: false,
  outingsAvailable: false,
  outing: null,
  meetup: null,
  outingImages: {},
  journalChange: 0,
  projectsChange: 0,
  outingAction(action, value, extra) {
    const s = get();
    return s.status === "online" && (s.outingsAvailable || action === "thumbnail" || action === "pause")
      && transmit({ type: "outing", id: s.outing?.id, action, value, ...extra });
  },
  placeMeetup(point) {
    const s = get();
    if (s.status !== "online" || !s.outingsAvailable || s.hideDash?.endAt || !villageWalkable(point.x, point.z)) return false;
    transmit({ type: "meetup", action: "place", x: point.x, z: point.z });
    return true;
  },
  replyMeetup(value) {
    const { status, meetup } = get();
    if (status === "online" && meetup) transmit({ type: "meetup", action: "reply", at: meetup.at, value });
  },
  photoReady: null,
  cafeOven: null,
  voiceAvailable: false,
  hideDash: null,
  keepsakeBox: null,
  bakeCarry: null,
  activityBreak: null,
  activityBreakAvailable: false,
  activityBreakAction(round, action) {
    const { activityBreak, status } = get();
    if (status === "online") transmit({ type: "activity-break", ...round, action, at: activityBreak?.at });
  },
  bakeCarryAction(action, value, tea, lead) {
    const { status, bakeCarry } = get();
    if (status === "online" && bakeCarry)
      transmit({ type: "bake-carry", action, value, tea, lead, round: bakeCarry.round });
  },
  keepsakeBoxAction(action, mark) {
    const { status, keepsakeBox } = get();
    if (status === "online" && keepsakeBox)
      transmit({ type: "keepsake-box", action, mark, round: keepsakeBox.round });
  },
  hideDashAction(action) {
    const { status, hideDash } = get();
    if (status === "online" && hideDash)
      transmit({ type: "hide-dash", action, round: hideDash.round });
  },
  clockOffset: 0,
  server: savedServer(),
  role: null,
  roomId: null,
  invitation: null,
  link: "",
  players: [],
  chat: [],
  picnic: [false, false, false],
  picnicPourAt: 0,
  picnicWork: {},
  showResume: false,
  picnicTasted: {},
  garden: [false, false, false],
  postcardWalk: null,
  lanternEvening: null,
  clueTrail: null,
  petalMatch: null,
  benchTea: null,
  villageMarket: null,
  error: "",
  configure(input) {
    const server = visitServerUrl(input);
    if (!server) {
      set({
        error:
          "Use your HTTPS village service address, for example https://nancy-village-free.your-name.workers.dev.",
      });
      return false;
    }
    try {
      localStorage.setItem("kitty-visits-server-v1", server);
    } catch {}
    set({ server, error: "" });
    return true;
  },
  showCafeOven(stage) {
    if (get().status === "online") transmit({ type: "cafe-oven", stage });
  },
  checkPhoto(action, shot, pose) {
    const { status, photoReady, together } = get();
    if (status === "online" && (photoReady || action === "cancel"))
      transmit({ type: "photo-check", action, shot, pose, revision: together?.id ?? 0 });
  },
  togetherAction(action, pose) {
    const s = get();
    if (s.status === "online" && s.togetherAvailable)
      transmit({
        type: "together",
        action,
        pose,
        revision: s.together?.id || 0,
      });
  },
  async meet() {
    const s = get(),
      session = accountSession(s.server);
    if (!session || s.status === "connecting") return;
    if (session.profile.id === "nancy") return s.host("Nancy");
    stopTransport();
    const epoch = generation;
    set({ status: "connecting", error: "" });
    try {
      const response = await fetch(s.server + "/meeting", {
        headers: { Authorization: "Bearer " + session.token },
        signal: AbortSignal.timeout(25000),
      });
      const data = await response.json();
      if (epoch !== generation) return;
      if (!response.ok)
        throw Error(
          response.status === 404
            ? "The village service needs the latest update. You can still use Nancy’s invitation below."
            : data.error || "Please try again.",
        );
      const invitation = {
        server: s.server,
        roomId: data.roomId,
        invite: data.invite,
      };
      if (!parseVisitLink("#visit=" + btoa(JSON.stringify(invitation))))
        throw Error("The invitation could not be verified.");
      set({ invitation });
      get().join("My Melody");
    } catch (error) {
      if (epoch === generation)
        set({
          status: "error",
          error: error instanceof Error ? error.message : "Please try again.",
        });
    }
  },
  async host(name) {
    const server = get().server;
    if (!server) {
      set({ error: "The private visit service needs to be connected first." });
      return;
    }
    stopTransport();
    rememberTicket(null);
    retries = 0;
    set({
      status: "connecting",
      error: "",
      link: "",
      players: [],
      chat: [],
      together: null,
      togetherAvailable: false,
      postcardWalk: null,
      lanternEvening: null,
      clueTrail: null,
      hideDash: null,
      keepsakeBox: null,
      bakeCarry: null,
        activityBreak: null,
      petalMatch: null,
      benchTea: null,
      villageMarket: null,
      roomId: null,
      invitation: null,
    });
    const epoch = generation;
    const state = useGameStore.getState(),
      position = useVillageMotion.getState().position;
    const request = new AbortController(),
      deadline = setTimeout(() => request.abort(), 90000);
    try {
      const response = await fetch(server + "/rooms", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accountSession(server)
            ? { Authorization: "Bearer " + accountSession(server)!.token }
            : {}),
        },
        body: JSON.stringify({
          name: name.trim().slice(0, 24) || "Nancy",
          appearance: state.equipment,
          garden: state.cozy.village.flowers,
          position:
            state.mode === "village"
              ? { ...position, yaw: useVillageMotion.getState().yaw }
              : state.cozy.village,
        }),
        signal: request.signal,
      });
      const data = await response.json();
      if (epoch !== generation) return;
      if (!response.ok)
        throw Error(data.error || "The village could not be opened.");
      rememberTicket({
        server,
        roomId: data.roomId,
        token: data.token,
        role: "host",
      });
      connect(server, {
        type: "hello",
        roomId: data.roomId,
        token: data.token,
      });
    } catch (e) {
      if (epoch === generation)
        set({
          status: "error",
          error:
            e instanceof Error
              ? e.message
              : "The village could not connect. Please try again.",
        });
    } finally {
      clearTimeout(deadline);
    }
  },
  join(name, link) {
    const invite = link ? parseVisitLink(link) : get().invitation;
    if (!invite) {
      set({ error: "Paste the complete private invitation link." });
      return;
    }
    stopTransport();
    rememberTicket(null);
    retries = 0;
    set({
      status: "connecting",
      error: "",
      players: [],
      chat: [],
      postcardWalk: null,
      lanternEvening: null,
      clueTrail: null,
      hideDash: null,
      keepsakeBox: null,
      bakeCarry: null,
        activityBreak: null,
      petalMatch: null,
      benchTea: null,
      villageMarket: null,
      link: "",
      server: invite.server,
    });
    connect(invite.server, {
      type: "join",
      roomId: invite.roomId,
      invite: invite.invite,
      name: name.trim().slice(0, 24) || "Your friend",
      appearance: useGameStore.getState().equipment,
    });
  },
  leave() {
    finishHomeVisit();
    restorePersonalSave();
    useVillageMotion.setState({ guestVisit: false, picnic: null, baking: null });
    transmit({ type: get().role === "host" ? "end" : "leave" });
    stopTransport();
    rememberTicket(null);
    set({
      status: "idle",
      role: null,
      outing: null,
      meetup: null,
      outingsAvailable: false,
      outingImages: {},
      hideDash: null,
      keepsakeBox: null,
      bakeCarry: null,
        activityBreak: null,
      roomId: null,
      players: [],
      chat: [],
      link: "",
      invitation: null,
      error: "",
    });
  },
  sendChat(line) {
    const value = line.trim();
    if (value && get().status === "online")
      transmit({ type: "chat", text: value.slice(0, 240) });
  },
  gesture(kind) {
    if (get().status === "online") useGameStore.getState().react(kind);
  },
  tastePicnicCookie() {
    if (get().status === "online") transmit({ type: "picnic-taste" });
  },
  placePicnic(slot) {
    if (get().status === "online") transmit({ type: "picnic", slot });
  },
  lanternAction(action, color) {
    const { status, lanternEvening } = get();
    if (status === "online" && lanternEvening)
      transmit({ type: "lantern-evening", action, color, revision: lanternEvening.revision });
  },
  postcardWalkAction(action, stop) {
    const { status, postcardWalk } = get();
    if (status === "online" && postcardWalk)
      transmit({ type: "postcard-walk", action, stop, revision: postcardWalk.revision });
  },
  clueTrailAction(action, stop) {
    const { status, clueTrail } = get();
    if (status === "online" && clueTrail)
      transmit({ type: "clue-trail", action, stop, round: clueTrail.round });
  },
  petalMatchAction(action, choice) {
    const { status, petalMatch } = get();
    if (status === "online" && petalMatch)
      transmit({ type: "petal-match", action, choice, round: petalMatch.round });
  },
  benchTeaAction(action) {
    const { status, benchTea } = get();
    if (status === "online" && benchTea)
      transmit({ type: "bench-tea", action, toastAt: benchTea.toastAt });
  },
  marketAction(action, item) {
    const { status, villageMarket } = get();
    if (status !== "online" || !villageMarket) return;
    const { shift, served, attempt } = villageMarket;
    transmit({ type: "village-market", action, shift, served, attempt, item });
  },
}));
export function nightDashInVillage() {
  return activeNightDash(useVisitsStore.getState().hideDash);
}

export function hideDashMovementHeld() {
  const { hideDash, role, activityBreak } = useVisitsStore.getState();
  return !!activityBreak || hideDashHeld(hideDash, role);
}

export function useVisitLifecycle() {
  const started = useRef(false);
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      const preset = new URL(location.href).searchParams.get("visits");
      if (preset && visitServerUrl(preset))
        useVisitsStore.getState().configure(preset);
      if (location.hash.startsWith("#account=")) {
        const accountInvite = parseAccountLink(location.href);
        if (accountInvite) {
          useVisitsStore.getState().configure(accountInvite.server);
          useAccounts.setState({ pendingInvite: accountInvite.invite });
          if (accountInvite.visit)
            useVisitsStore.setState({
              invitation: {
                server: accountInvite.server,
                ...accountInvite.visit,
              },
            });
          useGameStore.getState().enterVillage();
          useGameStore.getState().openPanel("visits");
        }
      }
      const invite = location.hash.startsWith("#visit=")
        ? parseVisitLink(location.href)
        : null;
      if (invite) {
        useVisitsStore.setState({ invitation: invite });
        useGameStore.getState().enterVillage();
        useGameStore.getState().openPanel("visits");
      } else if (!location.hash.startsWith("#account=")) {
        try {
          const saved = JSON.parse(
            sessionStorage.getItem("kitty-private-visit-v1") || "null",
          );
          if (
            saved &&
            visitServerUrl(saved.server) &&
            /^[0-9a-f]{16}$/.test(saved.roomId) &&
            /^[A-Za-z0-9_-]{43}$/.test(saved.token)
          ) {
            rememberTicket(saved);
            useVisitsStore.setState({
              status: "reconnecting",
              server: saved.server,
            });
            connect(saved.server, {
              type: "hello",
              roomId: saved.roomId,
              token: saved.token,
            });
          }
        } catch {}
      }
    }
    const off = useGameStore.subscribe((s, prev) => {
      if (useVisitsStore.getState().status !== "online") return;
      if (s.equipment !== prev.equipment)
        transmit({ type: "appearance", appearance: s.equipment });
      if (
        s.mode === "village" &&
        s.effect?.id !== prev.effect?.id &&
        s.effect?.kind === "water"
      )
        transmit({
          type: "water",
          index: Math.round((s.effect.at[0] - 4) / 2),
        });
      if (
        (s.mode === "village" || (s.mode === "room" && useHomeVisit.getState().arrival)) &&
        s.gesture.id !== prev.gesture.id &&
        [
          "wave",
          "dance",
          "softHappy",
          "bow",
          "sip",
          "handoff",
          "present",
        ].includes(s.gesture.kind)
      )
        transmit({ type: "gesture", kind: s.gesture.kind });
    });
    addEventListener("pagehide", stopVoiceCall);
    let hiddenAt: number | null = null;
    function showReturnStep() {
      if (document.visibilityState === "hidden") {
        hiddenAt = visitTime();
        return;
      }
      const visit = useVisitsStore.getState();
      if (hiddenAt !== null && visitTime() - hiddenAt >= 5000 && visit.status === "online" && hasResumeStep(visit))
        useVisitsStore.setState({ showResume: true });
      hiddenAt = null;
    }
    document.addEventListener("visibilitychange", showReturnStep);
    const offPresence = useVisitsStore.subscribe((state, previous) => {
      if (state.role && previous.players.some((p) => p.id !== state.role && p.connected) &&
        !state.players.some((p) => p.id !== state.role && p.connected)) pauseVoiceCall();
    });
    return () => {
      off();
      offPresence();
      removeEventListener("pagehide", stopVoiceCall);
      document.removeEventListener("visibilitychange", showReturnStep);
    };
  }, []);
}

export function accountInvitationLink(
  server: string,
  invite: string,
  visit?: Invitation | null,
  base = location.href,
) {
  const url = new URL(import.meta.env.BASE_URL + "adventure.html", base);
  url.search = "";
  url.hash =
    "account=" +
    btoa(
      JSON.stringify({
        server,
        invite,
        ...(visit
          ? { visit: { roomId: visit.roomId, invite: visit.invite } }
          : {}),
      }),
    )
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  return url.href;
}
export function parseAccountLink(
  input: string,
  origin = location.origin,
): {
  server: string;
  invite: string;
  visit?: Omit<Invitation, "server">;
} | null {
  try {
    const part = new URL(input, origin).hash;
    if (!part.startsWith("#account=") || part.length > 2200) return null;
    const value = JSON.parse(
      atob(part.slice(9).replace(/-/g, "+").replace(/_/g, "/")),
    );
    const server = visitServerUrl(value.server, origin);
    if (!server || !/^[A-Za-z0-9_-]{43}$/.test(value.invite)) return null;
    if (
      value.visit &&
      (!/^[0-9a-f]{16}$/.test(value.visit.roomId) ||
        !/^[A-Za-z0-9_-]{43}$/.test(value.visit.invite))
    )
      return null;
    return {
      server,
      invite: value.invite,
      ...(value.visit
        ? { visit: { roomId: value.visit.roomId, invite: value.visit.invite } }
        : {}),
    };
  } catch {
    return null;
  }
}
