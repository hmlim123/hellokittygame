import { create } from "zustand";
import { HOME_ACTIONS, homeWalkable, type HomePoint } from "./home-world";
import { VILLAGE_ACTIONS } from "./village";
import type { VisitPlayer } from "./visits";

export const VILLAGE_HOME_DOOR = VILLAGE_ACTIONS.find((action) => action.id === "home")!;
const roomDoor = HOME_ACTIONS.find((action) => action.id === "exit")!;
const scale = 0.135;
export type HousePose = HomePoint & { yaw: number };

// The visit service already supports a home area. This keeps the room's whole
// floor within walkable space by the village door, including the exit packet.
export function packHousePose(pose: HousePose): HousePose {
  return {
    x: VILLAGE_HOME_DOOR.x + (pose.x - roomDoor.x) * scale,
    z: VILLAGE_HOME_DOOR.z + (roomDoor.z - pose.z) * scale,
    yaw: pose.yaw,
  };
}

export function unpackHousePose(pose: HousePose): HousePose | null {
  const x = roomDoor.x + (pose.x - VILLAGE_HOME_DOOR.x) / scale;
  const z = roomDoor.z - (pose.z - VILLAGE_HOME_DOOR.z) / scale;
  return homeWalkable(x, z) && Number.isFinite(pose.yaw) ? { x, z, yaw: pose.yaw } : null;
}

export function houseArrival(role: VisitPlayer["id"]): HousePose {
  return { x: roomDoor.x + (role === "guest" ? 0.72 : -0.78), z: roomDoor.z, yaw: 0 };
}

export const useHomeVisit = create<{ arrival: HousePose | null }>(() => ({ arrival: null }));
