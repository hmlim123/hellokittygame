import { VILLAGE_HOME_DOOR } from "./village-world.mjs";
import { EVENT_PLACES } from "./village-events.mjs";
import { serviceCounter } from "./bake-carry.mjs";

export const VISIT_DESTINATIONS = {
  home: { ...VILLAGE_HOME_DOOR, label: "Kitty’s house" },
  plaza: { ...EVENT_PLACES.lights, label: "the plaza" },
  cafe: { ...serviceCounter("host"), label: "the café" },
  garden: { ...EVENT_PLACES.garden, label: "Pip’s garden" },
  stall: { ...EVENT_PLACES.stall, label: "the festival stall" },
  picnic: { ...EVENT_PLACES.picnic, label: "the picnic table" },
};

/** @param {{x: number, z: number}} point */
export function visitDestination(point) {
  let nearest = null;
  let distance = 2;
  for (const [id, place] of Object.entries(VISIT_DESTINATIONS)) {
    const next = Math.hypot(place.x - point.x, place.z - point.z);
    if (next < distance) {
      nearest = id;
      distance = next;
    }
  }
  return nearest;
}

/** @param {unknown} id */
export function validVisitDestination(id) {
  return typeof id === "string" && Object.hasOwn(VISIT_DESTINATIONS, id);
}
