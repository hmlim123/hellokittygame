import { deliveryWalkableFor } from "./village-projects";
import { villagePath } from "../../shared/village-world.mjs";
import { create } from "zustand";
import { OUTING_SPOTS, outingSeat } from "../../shared/picnic-outing.mjs";
import { useGameStore } from "./store";
import { useVillageAlbum } from "./village-album";
import { canTapVillage, useVillageMotion, type VillagePoint } from "./village-motion";
import { useVisitsStore } from "./visits";

export type OutingPose = keyof typeof import("../../shared/picnic-outing.mjs").OUTING_POSES;
export type OutingFrame = keyof typeof import("../../shared/picnic-outing.mjs").OUTING_FRAMES;
type OutingRole = "host" | "guest";

export type OutingView = {
  id: string;
  started: number;
  picnicHost?: OutingRole;
  food: keyof typeof import("../../shared/picnic-outing.mjs").OUTING_FOOD | null;
  spot: keyof typeof OUTING_SPOTS | null;
  flowers: keyof typeof import("../../shared/picnic-outing.mjs").OUTING_FLOWERS | null;
  music: keyof typeof import("../../shared/picnic-outing.mjs").OUTING_MUSIC | null;
  served: boolean;
  photos: number[];
  pose: OutingPose;
  expressions?: Record<OutingRole, OutingPose>;
  framing?: OutingFrame;
  retake?: { at: number; by: OutingRole } | null;
  work?: Partial<Record<OutingRole, { at: number; kind: "flowers" | "food" }>> | null;
  favorite: number | null;
  pending: number;
  ready: { host: boolean; guest: boolean };
  saved: boolean;
  phase: "plan" | "setup" | "photo" | "saved";
};

export type Meetup = VillagePoint & {
  at: number;
  from: "host" | "guest";
  reply: keyof typeof import("../../shared/picnic-outing.mjs").MEETUP_REPLIES | null;
};

export const useOutingUI = create<{ open: boolean; placing: boolean; invalidMarker: boolean; wideCafe: boolean; wideVillage: boolean }>(() => ({
  open: false,
  placing: false,
  invalidMarker: false,
  wideCafe: false,
  wideVillage: false,
}));

export function openPicnicOuting(walk = false) {
  const visit = useVisitsStore.getState();
  if ((!visit.outing || visit.outing.saved) && (!visit.outingsAvailable || visit.status !== "online")) return;
  const motion = useVillageMotion.getState();
  motion.stop();
  useVillageMotion.setState({ picnic: null, baking: null });
  useVillageAlbum.getState().close();
  useOutingUI.setState({ open: true, placing: false });
  if (!visit.outing || visit.outing.saved) visit.outingAction("start");
  else if (walk) walkToOuting();
}

export function walkToOuting() {
  const { outing, role } = useVisitsStore.getState();
  if (role && outing?.spot) useVillageMotion.getState().walkTo(outingSeat(OUTING_SPOTS[outing.spot], role));
}

export function villageGroundTap(point: VillagePoint) {
  if (!useOutingUI.getState().placing) return useVillageMotion.getState().walkTo(point);
  const game = useGameStore.getState();
  if (game.panel || game.dialogue || game.viewOnly || !game.sceneReady) return false;
  const visit = useVisitsStore.getState();
  const peer = visit.players.find((player) => player.id !== visit.role && player.connected && player.area === "village");
  const placed = !!peer && !!villagePath(peer, point, (x, z) => deliveryWalkableFor(peer.id, x, z)).length &&
    visit.placeMeetup(point);
  useOutingUI.setState({ placing: !placed, invalidMarker: !placed });
  return placed;
}

/** A landmark places its marker on its approach point, clear of the object. */
export function markVillageLandmark(point: VillagePoint, delta = 0) {
  if (!useOutingUI.getState().placing || !canTapVillage(delta)) return false;
  villageGroundTap(point);
  return true;
}
