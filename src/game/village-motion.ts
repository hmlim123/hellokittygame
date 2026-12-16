import { deliveryPaused, deliveryWalkable, useVillageProjects, type ProjectAction } from "./village-projects";
import { banquetSeat, isBakeActive, serviceCounter, serviceSeat } from "../../shared/bake-carry.mjs";
import { EVENT_PLACES, gardenWaterTurn } from "../../shared/village-events.mjs";
import { create } from "zustand";
import { useEffect } from "react";
import { useGameStore } from "./store";
import { houseArrival, useHomeVisit, VILLAGE_HOME_DOOR } from "./home-visit";
import { rememberTogetherActivity } from "./together-checkpoint";
import { useCafeWorkshop } from "./cafe-workshop";
import { hideDashMovementHeld, nightDashInVillage, useVisitsStore, type VisitPlayer } from "./visits";
import {
  VILLAGE_ACTIONS,
  VILLAGE_PICNIC,
  VILLAGE_SPAWN,
  villagePath,
  villageApproach,
  villageWalkable,
} from "./village";
export interface VillagePoint {
  x: number;
  z: number;
}
interface VillageMotion {
  position: VillagePoint;
  yaw: number;
  speed: number;
  input: VillagePoint;
  path: VillagePoint[];
  pending: string | null;
  picnic: "visit" | "practice" | null;
  baking: "shared" | "practice" | null;
  givingUntil: number;
  guestName: string;
  guestVisit: boolean;
  relocate: { x: number; z: number; yaw: number } | null;
  setInput(x: number, z: number): void;
  stop(): void;
  walkTo(p: VillagePoint, action?: string): boolean;
}
export const villageRender = { x: VILLAGE_SPAWN.x, z: VILLAGE_SPAWN.z };
export function villagePicnicSeat(guest: boolean) {
  return serviceSeat(guest ? "guest" : "host");
}

export const VILLAGE_BAKING = { x: 7, z: -1.94 };

export function villageBakingSpot(role: VisitPlayer["id"]) {
  return serviceCounter(role);
}

export function atVillageBakingSpot(player: VisitPlayer) {
  const spot = villageBakingSpot(player.id);
  return player.connected && (!player.area || player.area === "village") &&
    Math.hypot(player.x - spot.x, player.z - spot.z) <= 0.58;
}

export function atVillagePicnicSeat(player: VisitPlayer) {
  const seat = villagePicnicSeat(player.id === "guest");
  return player.connected && (!player.area || player.area === "village") && player.holding === "cup" &&
    Math.hypot(player.x - seat.x, player.z - seat.z) <= 0.36;
}

let thumbHeld = false;
let thumbReleasedAt = -Infinity;

export function setVillageThumbHeld(held: boolean) {
  thumbHeld = held;
  if (!held) thumbReleasedAt = performance.now();
}

export function canTapVillage(delta = 0) {
  const { input } = useVillageMotion.getState();
  return !guidedCarryWalking() && delta < 8 && !thumbHeld && performance.now() - thumbReleasedAt >= 140
    && input.x === 0 && input.z === 0;
}

export const useVillageMotion = create<VillageMotion>((set, get) => ({
  position: { ...VILLAGE_SPAWN },
  yaw: 0,
  speed: 0,
  input: { x: 0, z: 0 },
  path: [],
  pending: null,
  picnic: null,
  baking: null,
  relocate: null,
  givingUntil: 0,
  guestName: "Your friend",
  guestVisit: false,
  setInput(x, z) {
    if (hideDashMovementHeld() || deliveryPaused() || guidedCarryWalking()) return;
    const length = Math.hypot(x, z);
    set({
      input: length > 1 ? { x: x / length, z: z / length } : { x, z },
      path: [],
      pending: null,
      baking: null,
    });
  },
  stop() {
    set({ input: { x: 0, z: 0 }, path: [], pending: null, speed: 0 });
  },
  walkTo(p, action) {
    if (hideDashMovementHeld() || deliveryPaused() || (action === "home" && nightDashInVillage()) ||
        (action && isBakeActive(useVisitsStore.getState().bakeCarry))) return false;
    const s = useGameStore.getState();
    if (
      s.mode !== "village" ||
      !s.sceneReady ||
      s.panel ||
      s.dialogue ||
      s.viewOnly
    )
      return false;
    const destination =
      action === "momo" || action === "pip"
        ? villageApproach({ ...p, id: action })
        : (action === "picnic" || action === "practice-picnic")
          ? villagePicnicSeat(get().guestVisit)
          : p;
    const path = villagePath(get().position, destination, deliveryWalkable);
    if (!path.length) return false;
    set({ input: { x: 0, z: 0 }, path, pending: action || null, picnic: null, baking: null });
    if (action === "picnic") rememberTogetherActivity(useVisitsStore.getState(), "picnic");
    return true;
  },
}));

export function openVillageBaking(mode: "shared" | "practice" = "shared", withMomo = false) {
  const visit = useVisitsStore.getState();
  if (visit.benchTea?.seated.host || visit.benchTea?.seated.guest) return;
  if (mode === "shared" && (visit.status !== "online" || !visit.role || !visit.togetherAvailable)) return;
  if (useVillageMotion.getState().walkTo(villageBakingSpot(visit.role ?? "host"))) {
    useCafeWorkshop.getState().begin(mode === "practice" ? withMomo ? "practice:momo" : mode : `visit:${visit.roomId}`);
    useVillageMotion.setState({ baking: mode });
    if (mode === "shared") rememberTogetherActivity(visit, "cafe");
  }
}

export function walkToCafeOven() {
  const visit = useVisitsStore.getState();
  if (visit.status !== "online" || !visit.role || visit.bakeCarry?.phase !== "oven") return;
  useVillageMotion.getState().walkTo(villageBakingSpot(visit.role));
}

export function walkToPicnicChair(preferPractice = false) {
  const visit = useVisitsStore.getState();
  const motion = useVillageMotion.getState();
  if (visit.role && ["serve", "toast", "close-picnic"].includes(visit.bakeCarry?.phase ?? "")) {
    motion.walkTo(banquetSeat(visit.bakeCarry, visit.role));
  } else if (!motion.picnic) {
    motion.walkTo(VILLAGE_PICNIC, preferPractice || !visit.role ? "practice-picnic" : "picnic");
  }
}

export function walkToVillageCompanion({ x, z }: VillagePoint) {
  const target = [
    { x: x + 1.5, z },
    { x: x - 1.5, z },
    { x, z: z + 1.5 },
    { x, z: z - 1.5 },
  ].find((p) => villageWalkable(p.x, p.z));
  return !!target && useVillageMotion.getState().walkTo(target);
}

export function walkToKittyHouse() {
  return useVillageMotion.getState().walkTo(VILLAGE_HOME_DOOR, "home");
}

export function nearbyVillageAction(position: VillagePoint) {
  return VILLAGE_ACTIONS.map((o) => ({
    ...o,
    distance: Math.hypot(o.x - position.x, o.z - position.z),
  }))
    .filter((o) => o.distance < 1.9)
    .sort((a, b) => a.distance - b.distance)[0];
}

export function nearbyProjectAction(
  position: VillagePoint,
  visit: Pick<ReturnType<typeof useVisitsStore.getState>, "role" | "status" | "players">,
  view: ReturnType<typeof useVillageProjects.getState>["view"],
): { label: string; input: ProjectAction } | null {
  const { role, status, players } = visit;
  if (!role || status !== "online" || !view) return null;
  const own = players.find((player) => player.id === role && player.area === "village" && player.connected);
  const near = (place: VillagePoint) => own &&
    Math.hypot(position.x - place.x, position.z - place.z) <= 1.43 &&
    Math.hypot(own.x - place.x, own.z - place.z) <= 1.55;
  const { harvest, festival } = view;
  if (harvest && gardenWaterTurn(harvest, role) && near(EVENT_PLACES.garden)) {
    return { label: "Water together", input: { action: "harvest-water", number: harvest.number } };
  }
  if (festival?.stage === "order" && festival.cook !== role && festival.packed && near(EVENT_PLACES.stall)) {
    return { label: "Serve the guest", input: { action: "festival-serve", number: festival.number, order: festival.served } };
  }
  return null;
}
function guidedCarryWalking() {
  const round = useVisitsStore.getState().bakeCarry;
  return round?.phase === "carry" && round.guided && !!round.walkAt;
}

export function cafePicnicPrompt(visit: ReturnType<typeof useVisitsStore.getState>) {
  const round = visit.bakeCarry;
  if (!visit.role || visit.status !== "online" || !round?.guideAvailable || !round.available ||
      !visit.players.every((player) => player.area === "village") ||
      visit.hideDash?.endAt || visit.benchTea?.seated.host || visit.benchTea?.seated.guest ||
      (visit.keepsakeBox && !["idle", "open"].includes(visit.keepsakeBox.phase))) return null;
  if (round.phase === "invite" && round.guided) return round.inviter === visit.role ? "waiting" : "accept";
  return ["idle", "done"].includes(round.phase) ? "plan-menu" : null;
}

export function actInVillage(id?: string) {
  if (hideDashMovementHeld() || deliveryPaused() || isBakeActive(useVisitsStore.getState().bakeCarry)) return;
  const s = useGameStore.getState(),
    motion = useVillageMotion.getState();
  if (
    s.mode !== "village" ||
    s.panel ||
    s.dialogue ||
    !s.sceneReady ||
    s.viewOnly
  )
    return;
  if (!id) {
    const projects = useVillageProjects.getState();
    const project = nearbyProjectAction(motion.position, useVisitsStore.getState(), projects.view);
    if (project) {
      if (!projects.sending) {
        motion.stop();
        void projects.save(project.input);
      }
      return;
    }
  }
  const near = nearbyVillageAction(motion.position);
  const practicePicnic = id === "practice-picnic" || !useVisitsStore.getState().role;
  if (id === "practice-picnic") id = "picnic";
  if (
    !near ||
    (id &&
      near.id !== id &&
      Math.hypot(
        (VILLAGE_ACTIONS.find((o) => o.id === id)?.x ?? 99) - motion.position.x,
        (VILLAGE_ACTIONS.find((o) => o.id === id)?.z ?? 99) - motion.position.z,
      ) > 1.9)
  )
    return;
  const action = id || near.id;
  motion.stop();
  s.saveVillagePosition(motion.position.x, motion.position.z, motion.yaw);
  if (motion.guestVisit && (action === "momo" || action === "pip")) {
    const friend = VILLAGE_ACTIONS.find((o) => o.id === action)!;
    s.react("wave");
    useGameStore.setState({
      dialogue: {
        speaker: action === "momo" ? "Momo" : "Pip",
        source: {
          type: action === "momo" ? "VM" : "VP",
          x: friend.x,
          z: friend.z,
        },
        text: `Hello, ${motion.guestName}! It’s lovely to see you with Nancy. ${action === "momo" ? "There’s room for two at the picnic table." : "You can help Nancy’s garden bloom. A little drink makes the flowers happy."}`,
      },
    });
    return;
  }
  if (motion.guestVisit && action.startsWith("flowers")) {
    const bed = VILLAGE_ACTIONS.find((o) => o.id === action)!;
    s.react("bow", "A little drink for Nancy’s flowers. ♡");
    useGameStore.setState({
      effect: {
        id: Date.now(),
        kind: "water",
        map: s.adventure.map,
        at: [bed.x, bed.z],
        startedAt: performance.now(),
        duration: 2.4,
      },
    });
    return;
  }
  if (action === "home") {
    if (nightDashInVillage()) return;
    const visit = useVisitsStore.getState();
    if (visit.role && (visit.status === "online" || visit.status === "reconnecting")) {
      useHomeVisit.setState({ arrival: houseArrival(visit.role) });
      s.setMode("room");
      return;
    }
    s.setMode("room");
    const v = s.cozy.village;
    if (Object.values(v.placed).length === 0 && v.greeted.length)
      s.openPanel("village");
  } else if (action === "cafe") {
    const visit = useVisitsStore.getState();
    const picnicPrompt = cafePicnicPrompt(visit);
    if (picnicPrompt) {
      if (picnicPrompt !== "waiting") visit.bakeCarryAction(picnicPrompt);
      return;
    }
    if (visit.role && visit.togetherAvailable) {
      openVillageBaking();
      return;
    }
    if (s.cozy.cookie.stage === "served" && !s.cozy.cookie.packed)
      s.newCookie();
    s.openPanel("baking");
  } else if (action === "momo" || action === "pip")
    s.villageHello(action, motion.guestVisit ? motion.guestName : undefined);
  else if (action.startsWith("flowers"))
    s.villageWater(Number(action.slice(-1)));
  else if (action === "picnic") {
    const seat = villagePicnicSeat(motion.guestVisit);
    if (Math.hypot(motion.position.x - seat.x, motion.position.z - seat.z) > 0.2) {
      motion.walkTo(VILLAGE_PICNIC, practicePicnic ? "practice-picnic" : "picnic");
      return;
    }
    if (practicePicnic && useCafeWorkshop.getState().key !== "practice:momo") useCafeWorkshop.getState().begin("practice");
    else rememberTogetherActivity(useVisitsStore.getState(), "picnic");
    useVillageMotion.setState({ picnic: practicePicnic ? "practice" : "visit" });
    s.react("softHappy");
  }
}
export function giveVillageGift(friend: "momo" | "pip") {
  const s = useGameStore.getState(),
    before = s.cozy.cookiesGiven;
  s.villageGift(friend);
  if (useGameStore.getState().cozy.cookiesGiven > before)
    useVillageMotion.setState({ givingUntil: performance.now() + 3300 });
}
export function useVillageInput() {
  useEffect(() => {
    const pressed = new Set<string>(),
      keys: Record<string, [number, number]> = {
        arrowup: [0, -1],
        w: [0, -1],
        arrowdown: [0, 1],
        s: [0, 1],
        arrowleft: [-1, 0],
        a: [-1, 0],
        arrowright: [1, 0],
        d: [1, 0],
      };
    const available = () => {
      const s = useGameStore.getState();
      return (
        s.mode === "village" &&
        s.sceneReady &&
        !s.viewOnly &&
        !s.panel &&
        !s.dialogue &&
        !useVillageMotion.getState().picnic &&
        !useVillageMotion.getState().baking
      );
    };
    const clear = () => {
      pressed.clear();
      const m = useVillageMotion.getState();
      useGameStore
        .getState()
        .saveVillagePosition(m.position.x, m.position.z, m.yaw);
      m.stop();
    };
    const update = () => {
      let x = 0,
        z = 0;
      for (const k of pressed) {
        x += keys[k][0];
        z += keys[k][1];
      }
      useVillageMotion.getState().setInput(x, z);
    };
    const down = (e: KeyboardEvent) => {
      if (
        !available() ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        (e.target instanceof HTMLElement &&
          e.target.closest("dialog[open], input, textarea, select"))
      )
        return;
      const k = e.key.toLowerCase();
      if (keys[k]) {
        e.preventDefault();
        pressed.add(k);
        update();
      } else if (k === "e" && !e.repeat) {
        e.preventDefault();
        actInVillage();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (pressed.delete(e.key.toLowerCase())) {
        e.preventDefault();
        update();
      }
    };
    const releaseFocus = () => {
      const moving = useVillageMotion.getState().path.length > 0;
      const guided = useVillageProjects.getState().route;
      const target = useVillageMotion.getState().path.at(-1);
      const walkingToProject = guided && target && guided.x === target.x && guided.z === target.z;
      if (moving && (walkingToProject || isBakeActive(useVisitsStore.getState().bakeCarry))) {
        // A focus change releases held keys without discarding a shared walk.
        pressed.clear();
        return;
      }
      clear();
    };
    const hidden = () => {
      if (document.hidden) releaseFocus();
    };
    const un = useGameStore.subscribe((s, previous) => {
      if (
        previous.mode === "village" &&
        (s.mode !== "village" ||
          s.panel ||
          s.dialogue ||
          s.viewOnly ||
          !s.sceneReady)
      )
        clear();
    });
    const offMotion = useVillageMotion.subscribe((s, previous) => {
      if (s.picnic && !previous.picnic) clear();
    });
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("blur", releaseFocus);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      un();
      offMotion();
      clear();
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      removeEventListener("blur", releaseFocus);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);
}
