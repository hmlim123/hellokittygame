import layout from "../dist/assets/studio-home.json" with { type: "json" };
import { VILLAGE_HOME_DOOR } from "./village-world.mjs";
export { VILLAGE_HOME_DOOR } from "./village-world.mjs";

export const HOME_RADIUS = layout.navigation.radius;
export const HOME_LIMIT = { minX: -5.65, maxX: 5.65, minZ: -4.85, maxZ: 4.85 };
// Footprints are exported alongside the furniture, with space for Kitty's body.
export const HOME_OBSTACLES = layout.navigation.obstacles;
export function homeWalkable(x, z, r = HOME_RADIUS) {
  return (
    Number.isFinite(x) &&
    Number.isFinite(z) &&
    x >= HOME_LIMIT.minX + r &&
    x <= HOME_LIMIT.maxX - r &&
    z >= HOME_LIMIT.minZ + r &&
    z <= HOME_LIMIT.maxZ - r &&
    !HOME_OBSTACLES.some(
      (o) => Math.abs(x - o.x) < o.w / 2 + r && Math.abs(z - o.z) < o.d / 2 + r,
    )
  );
}
export function straightHomePath(a, b) {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.08));
  for (let i = 0; i <= n; i++)
    if (!homeWalkable(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n))
      return false;
  return true;
}

export const HOUSE_VISIT_SCALE = 0.135;
export const HOUSE_EXIT = {
  x: layout.anchors.approach_exit.position[0],
  z: layout.anchors.approach_exit.position[2],
};

export function packHousePoint({ x, z }) {
  return {
    x: VILLAGE_HOME_DOOR.x + (x - HOUSE_EXIT.x) * HOUSE_VISIT_SCALE,
    z: VILLAGE_HOME_DOOR.z + (HOUSE_EXIT.z - z) * HOUSE_VISIT_SCALE,
  };
}
export function unpackHousePoint({ x, z }) {
  return {
    x: HOUSE_EXIT.x + (x - VILLAGE_HOME_DOOR.x) / HOUSE_VISIT_SCALE,
    z: HOUSE_EXIT.z - (z - VILLAGE_HOME_DOOR.z) / HOUSE_VISIT_SCALE,
  };
}
