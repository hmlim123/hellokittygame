import { create } from "zustand";
import { homeWalkable, type HomePoint } from "./home-world";
import type { VisitPlayer } from "./visits";
import { HOUSE_EXIT, packHousePoint, unpackHousePoint } from "../../shared/home-geometry.mjs";
export { VILLAGE_HOME_DOOR } from "../../shared/home-geometry.mjs";
export type HousePose = HomePoint & { yaw: number };

// The visit service already supports a home area. This keeps the room's whole
// floor within walkable space by the village door, including the exit packet.
export function packHousePose(pose: HousePose): HousePose {
  return { ...packHousePoint(pose), yaw: pose.yaw };
}

export function unpackHousePose(pose: HousePose): HousePose | null {
  const { x, z } = unpackHousePoint(pose);
  return homeWalkable(x, z) && Number.isFinite(pose.yaw) ? { x, z, yaw: pose.yaw } : null;
}

export function houseArrival(role: VisitPlayer["id"]): HousePose {
  return { x: HOUSE_EXIT.x + (role === "guest" ? 0.72 : -0.78), z: HOUSE_EXIT.z, yaw: 0 };
}

export const useHomeVisit = create<{ arrival: HousePose | null }>(() => ({ arrival: null }));
