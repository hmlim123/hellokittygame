import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { homeFloorHeight } from "../game/home-world";
import { unpackHousePose, useHomeVisit } from "../game/home-visit";
import { useVisitsStore, type VisitPlayer } from "../game/visits";
import { Kitty, useReducedMotion } from "./Kitty";
import { Melody } from "./Melody";
import { SceneHtml as Html } from "./SceneHtml";
import { GroundShadow } from "./GroundShadow";
import { VillageSpeech } from "./VillageSpeech";
import { turnToward } from "./walk-animation";

export function HomeGuest() {
  const visiting = useHomeVisit((s) => !!s.arrival);
  const partner = useVisitsStore((s) => s.players.find((p) => p.id !== s.role && p.area === "home" && p.connected));
  return visiting && partner && unpackHousePose(partner) ? <HomeAvatar actor={partner} /> : null;
}

function HomeAvatar({ actor }: { actor: VisitPlayer }) {
  const pose = unpackHousePose(actor)!;
  const first = useRef(pose);
  const model = useRef<Group>(null);
  const locomotion = useRef({ speed: 0 });
  const reduced = useReducedMotion();
  const melody = actor.character === "melody";
  const { id, kind } = actor.gesture;
  const performance = useMemo(() => ({ id, kind }), [id, kind]);

  useFrame(({ gl }, dt) => {
    const group = model.current;
    if (!group) return;
    const blend = reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 12);
    const dx = (pose.x - group.position.x) * blend, dz = (pose.z - group.position.z) * blend;
    group.position.x += dx;
    group.position.z += dz;
    group.position.y = homeFloorHeight(group.position);
    group.rotation.y = turnToward(group.rotation.y, pose.yaw, dt, reduced);
    locomotion.current.speed = Math.min(3, Math.hypot(dx, dz) / Math.max(dt, 0.005));
    gl.domElement.dataset.homePartnerX = String(group.position.x);
    gl.domElement.dataset.homePartnerZ = String(group.position.z);
  });

  return <group ref={model} position={[first.current.x, homeFloorHeight(first.current), first.current.z]}>
    <GroundShadow size={[1.25, 0.85]} />
    {melody
      ? <Melody remote performance={performance} locomotion={locomotion} />
      : <Kitty animate scale={0.9} equipment={{ ...actor.appearance, version: 1, plush: actor.appearance.plush ?? undefined, item: actor.appearance.item ?? "none" }} performance={performance} locomotion={locomotion} />}
    <Html center position={[0, 1.9, 0]} zIndexRange={[5, 0]}>
      <VillageSpeech role={actor.id} name={actor.name} />
    </Html>
  </group>;
}
