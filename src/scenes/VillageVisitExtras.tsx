import { useEffect, useRef } from "react";
import { RoundedBox } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import {
  RAIN_BLANKETS, RAIN_DRINKS, RAIN_SEAT, RHYTHMS, sameExtraVisit,
  TUNE_BEAT_MS, TUNE_DURATION, TUNE_INSTRUMENTS,
} from "../../shared/village-visit-extras.mjs";
import { canTapVillage, useVillageMotion } from "../game/village-motion";
import { useVillageProjects, type Project, type Seat } from "../game/village-projects";
import { useVisitRainSeat } from "../game/village-visit-extras";
import { visitTime } from "../game/visit-clock";
import { useVisitsStore } from "../game/visits";
import { useReducedMotion } from "./Kitty";
import { SceneHtml } from "./SceneHtml";

const closeTo = (s: ReturnType<typeof useVillageMotion.getState>, x: number, z: number) =>
  Math.hypot(s.position.x - x, s.position.z - z) < 2.2;

function ActivityLabel({ at, project, text }: { at: [number, number, number]; project: Project; text: string }) {
  const visible = useVillageMotion((s) => closeTo(s, at[0], at[2]));
  const active = useVillageProjects((s) => s.active);
  return visible && !active ? <SceneHtml center position={at} zIndexRange={[3, 1]}>
    <button className="visit-extra-landmark" onClick={() => {
      if (canTapVillage()) useVillageProjects.getState().open(project);
    }}>{text}</button>
  </SceneHtml> : null;
}

function Instrument({ role }: { role: Seat }) {
  const { x, z } = TUNE_INSTRUMENTS[role];
  const localRole = useVisitsStore((s) => s.role);
  const playAt = useVillageProjects((s) => s.view?.extras?.tune?.playAt);
  const swing = useRef<Group>(null);
  const reduced = useReducedMotion();
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => { if (playAt) invalidate(); }, [playAt, invalidate]);
  useFrame(() => {
    if (!swing.current) return;
    const visit = useVisitsStore.getState();
    const tune = useVillageProjects.getState().view?.extras?.tune;
    const elapsed = tune?.playAt ? visitTime() + visit.clockOffset - tune.playAt : Infinity;
    const rhythm = tune?.rhythms[role];
    if (!rhythm || !sameExtraVisit(tune, visit.roomId) || elapsed > TUNE_DURATION || elapsed < 0 || reduced) {
      swing.current.rotation.z = 0;
      if (elapsed < 0 && !reduced) invalidate();
      return;
    }
    const beat = RHYTHMS[rhythm].beats.reduce((last, beat) => beat * TUNE_BEAT_MS <= elapsed ? beat : last, 0);
    const since = elapsed - beat * TUNE_BEAT_MS;
    swing.current.rotation.z = Math.sin(since / 46) * Math.max(0, 1 - since / 350) * 0.26;
    invalidate();
  });
  return <>
    <group position={[x, 0, z - 0.46]}>
      <RoundedBox args={[0.54, 0.11, 0.46]} radius={0.045} position={[0, 0.055, 0]}>
        <meshStandardMaterial color="#d7b499" />
      </RoundedBox>
      {[-0.21, 0.21].map((side) => <mesh key={side} position={[side, 0.64, 0]}>
        <boxGeometry args={[0.062, 1.26, 0.072]} /><meshStandardMaterial color="#b7866c" />
      </mesh>)}
      <RoundedBox args={[0.65, 0.11, 0.35]} radius={0.034} position={[0, 1.27, 0]}>
        <meshStandardMaterial color={role === "host" ? "#dea4b4" : "#a8c7ac"} />
      </RoundedBox>
      <group ref={swing} position={[0, 1.23, 0.015]}>
        {role === "host" ? <>
          <mesh position={[0, -0.2, 0]}><cylinderGeometry args={[0.075, 0.145, 0.23, 18]} />
            <meshStandardMaterial color="#d9a554" metalness={0.3} roughness={0.38} />
          </mesh>
          <mesh position={[0, -0.325, 0]}><cylinderGeometry args={[0.145, 0.155, 0.035, 18]} />
            <meshStandardMaterial color="#e7bd70" metalness={0.27} />
          </mesh>
          <mesh position={[0, -0.35, 0]}><sphereGeometry args={[0.036, 10, 8]} />
            <meshStandardMaterial color="#825d43" />
          </mesh>
        </> : [-0.128, 0, 0.128].map((side, i) => <mesh key={side} position={[side, -0.17 - i * 0.055, 0]}>
          <cylinderGeometry args={[0.036, 0.036, 0.22 + i * 0.1, 12]} />
          <meshStandardMaterial color={["#e1b66c", "#cab4dc", "#b1cec3"][i]} metalness={0.32} />
        </mesh>)}
      </group>
    </group>
    {localRole === role && <ActivityLabel at={[x, 1.6, z - 0.37]} project="tune"
      text={role === "host" ? "Plaza bell" : "Café porch chimes"} />}
  </>;
}

function WindowBench() {
  const seat = useVisitRainSeat();
  const blanket = RAIN_BLANKETS[seat?.blanket ?? "rose"];
  return <>
    <group position={[RAIN_SEAT.x, 0, RAIN_SEAT.z - 0.13]}>
      <RoundedBox args={[2.78, 0.66, 0.13]} radius={0.06} position={[0, 0.73, -0.32]}>
        <meshStandardMaterial color="#e2b995" />
      </RoundedBox>
      <RoundedBox args={[2.78, 0.39, 0.63]} radius={0.05} position={[0, 0.21, 0]}>
        <meshStandardMaterial color="#c39778" />
      </RoundedBox>
      <RoundedBox args={[2.69, 0.12, 0.58]} radius={0.046} position={[0, 0.46, 0.01]}>
        <meshStandardMaterial color={blanket.color} />
      </RoundedBox>
      {[-0.99, -0.49, 0, 0.49, 0.99].map((x) => <mesh key={x} position={[x, 0.524, 0.01]}>
        <boxGeometry args={[0.044, 0.01, 0.5]} /><meshStandardMaterial color={blanket.trim} />
      </mesh>)}
      {(["host", "guest"] as const).map((role, i) => {
        const drink = seat?.drinks[role];
        return drink && !seat?.seated[role] && <group key={role} position={[(i ? 1 : -1) * 1.05, 0.57, 0.05]}>
          <mesh><cylinderGeometry args={[0.082, 0.067, 0.14, 16]} /><meshStandardMaterial color={i ? "#ceb9dc" : "#f1d0d5"} /></mesh>
          <mesh position={[0, 0.074, 0]}><cylinderGeometry args={[0.067, 0.067, 0.009, 16]} />
            <meshStandardMaterial color={RAIN_DRINKS[drink].color} /></mesh>
        </group>;
      })}
      {[-1.44, 1.44].map((x) => <mesh key={x} position={[x, 1.12, -0.49]}>
        <boxGeometry args={[0.069, 2.23, 0.069]} /><meshStandardMaterial color="#bf9f8d" />
      </mesh>)}
      <RoundedBox args={[3.04, 0.105, 0.83]} radius={0.045} position={[0, 2.23, -0.24]} rotation={[0.13, 0, 0]}>
        <meshStandardMaterial color="#c7adca" />
      </RoundedBox>
    </group>
    <ActivityLabel at={[RAIN_SEAT.x, 1.43, RAIN_SEAT.z - 0.04]} project="rain-seat" text="Café window seat" />
  </>;
}

export function VillageVisitExtrasSet() {
  const online = useVisitsStore((s) => s.status === "online" || s.status === "reconnecting");
  const available = useVillageProjects((s) => !!s.view?.extras);
  return online && available ? <><Instrument role="host" /><Instrument role="guest" /><WindowBench /></> : null;
}
