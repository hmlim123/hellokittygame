import type { Object3D } from "three";
import type { VisitPlayer } from "../game/visits";

type Role = VisitPlayer["id"];
type Paws = [Object3D, Object3D];
const grips = new WeakMap<HTMLCanvasElement, Partial<Record<Role, Paws>>>();

export function registerSharedTrayGrip(canvas: HTMLCanvasElement, role: Role, paws: Paws) {
  const current = grips.get(canvas) ?? {};
  grips.set(canvas, current);
  current[role] = paws;
  return () => {
    if (current[role] === paws) delete current[role];
  };
}

export function sharedTrayGrips(canvas: HTMLCanvasElement) {
  return grips.get(canvas);
}
