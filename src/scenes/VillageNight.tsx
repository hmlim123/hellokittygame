import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Group, MathUtils, MeshStandardMaterial, Object3D } from "three";
import { NIGHT_BEAM_ARC, NIGHT_BEAM_RANGE, nightBeamYaw, nightDecoy } from "../../shared/hide-dash.mjs";
import { useVisitsStore } from "../game/visits";
import { useVillageMotion } from "../game/village-motion";
import { useReducedMotion } from "./use-reduced-motion";

const LAMPS = [
  [-5.6, -3.6], [5.7, -3.45], [-2.6, 2.1], [6.8, 2.9], [-5.25, 3.15],
] as const;
const STONES = [
  [-5.65, -1.75], [-5.58, -1.43], [-5.72, -1.10], [-5.66, -0.76],
  [-3.72, 2.14], [-3.52, 2.38], [-3.29, 2.61], [6.7, 3.05], [7.02, 3.05],
] as const;

function VillageLamp({ at, lit, index }: { at: readonly [number, number]; lit: boolean; index: number }) {
  const glass = useRef<MeshStandardMaterial>(null);
  const reduced = useReducedMotion();
  useFrame(({ clock }) => {
    if (glass.current && lit && !reduced)
      glass.current.emissiveIntensity = 0.93 + Math.sin(clock.elapsedTime * 1.5 + index * 1.3) * 0.16;
  });
  return (
    <group position={[at[0], 0, at[1]]}>
      <mesh position={[0, 0.055, 0]}>
        <cylinderGeometry args={[0.22, 0.28, 0.11, 12]} />
        <meshStandardMaterial color="#bcaeaa" roughness={0.89} />
      </mesh>
      <mesh position={[0, 0.56, 0]}>
        <cylinderGeometry args={[0.043, 0.063, 1.03, 8]} />
        <meshStandardMaterial color="#796980" />
      </mesh>
      <mesh position={[0, 1.21, 0]}>
        <cylinderGeometry args={[0.13, 0.19, 0.31, 6]} />
        <meshStandardMaterial ref={glass} color={lit ? "#ffd398" : "#fff0cf"} emissive="#fdb76b" emissiveIntensity={lit ? 0.93 : 0} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.41, 0]}>
        <coneGeometry args={[0.22, 0.2, 6]} />
        <meshStandardMaterial color="#9b7285" />
      </mesh>
      {lit && <>
        <pointLight color="#ffbf8a" intensity={4.5} distance={4} decay={2} position={[0, 1.07, 0]} />
        {[0.75, 1.11, 1.5].map((radius, layer) => (
          <mesh key={radius} position={[0, 0.013 + layer * 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[radius, 28]} />
            <meshBasicMaterial color="#ffbb78" transparent opacity={0.041 - layer * 0.009}
              blending={AdditiveBlending} depthWrite={false} />
          </mesh>
        ))}
      </>}
    </group>
  );
}

export function VillagePathDetails({ night }: { night: boolean }) {
  return <>
    {LAMPS.map((at, index) => <VillageLamp key={at[0] + ":" + at[1]} at={at} lit={night} index={index} />)}
    {STONES.map(([x, z], i) => (
      <mesh key={i} position={[x, 0.014, z]} rotation={[0, i * 0.93, 0]} scale={[1, 0.28, 0.7]}>
        <dodecahedronGeometry args={[0.15 + (i % 3) * 0.023, 0]} />
        <meshStandardMaterial color={i % 2 ? "#d5c2af" : "#e4d5c0"} roughness={1} />
      </mesh>
    ))}
  </>;
}

function Flashlight() {
  const beam = useRef<Group>(null);
  const target = useMemo(() => new Object3D(), []);
  const reduced = useReducedMotion();
  const local = useVisitsStore((s) => s.role !== s.hideDash?.hider);
  useFrame((_, dt) => {
    const state = useVisitsStore.getState();
    const group = beam.current;
    const round = state.hideDash;
    const seeker = state.players.find((p) => p.id !== round?.hider && p.area === "village" && p.connected);
    if (!group || !seeker || !round) {
      if (group) group.visible = false;
      return;
    }
    group.visible = true;
    const motion = useVillageMotion.getState();
    const pose = local ? { ...motion.position, yaw: motion.yaw } : seeker;
    const yaw = nightBeamYaw(pose.yaw, round.beamTurn);
    const blend = reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 16);
    group.position.x = MathUtils.lerp(group.position.x, pose.x, blend);
    group.position.z = MathUtils.lerp(group.position.z, pose.z, blend);
    const delta = yaw - group.rotation.y;
    group.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * blend;
  });
  return <group ref={beam}>
    {[NIGHT_BEAM_RANGE, NIGHT_BEAM_RANGE * 0.78, NIGHT_BEAM_RANGE * 0.5].map((radius, index) => (
      <mesh key={radius} position={[0, 0.047 + index * 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius, 32, -Math.PI / 2 - NIGHT_BEAM_ARC / 2, NIGHT_BEAM_ARC]} />
        <meshBasicMaterial color="#ffe2af" transparent opacity={0.16 - index * 0.025}
          depthWrite={false} />
      </mesh>
    ))}
    <primitive object={target} position={[0, 0.12, NIGHT_BEAM_RANGE]} />
    <spotLight position={[0, 1.2, 0.1]} target={target} color="#fff1cd" intensity={8.2}
      angle={NIGHT_BEAM_ARC / 2} penumbra={0.5} distance={NIGHT_BEAM_RANGE + 0.45} />
  </group>;
}

function Trail({ round }: { round: number }) {
  const spot = nightDecoy(round);
  if (!spot) return null;
  return <group position={[spot.x, 0.045, spot.z]} rotation={[0, spot.yaw, 0]}>
    {[0, 1, 2, 3, 4, 5, 6].map((step) => (
      <group key={step} position={[(step % 2 ? 1 : -1) * 0.18, 0, step * 0.39 - 1.1]}
        rotation={[-Math.PI / 2, 0, step % 2 ? -0.17 : 0.17]}>
        {[[0, 0, 0.105], [-0.075, 0.105, 0.043], [0, 0.14, 0.045], [0.075, 0.105, 0.043]].map(([x, y, r], i) => (
          <mesh key={i} position={[x, y, 0]}>
            <circleGeometry args={[r, 12]} />
            <meshBasicMaterial color="#edcde7" transparent opacity={0.53 - step * 0.035} depthWrite={false} />
          </mesh>
        ))}
      </group>
    ))}
  </group>;
}

export function VillageNightDetails() {
  const round = useVisitsStore((s) => s.hideDash);
  return <>
    {round?.phase === "seeking" && <Flashlight />}
    {round?.decoy && ["hiding", "seeking"].includes(round.phase) && <Trail round={round.round} />}
  </>;
}
