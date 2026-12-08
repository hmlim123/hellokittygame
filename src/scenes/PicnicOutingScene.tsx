import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { PicnicBouquet } from "./VillageWorkProps";
import { useReducedMotion } from "./use-reduced-motion";
import { WORK_HANDOFF_MS } from "../game/village-work";
import { visitTime } from "../game/visit-clock";
import { RoundedBox } from "@react-three/drei";
import { OUTING_SPOTS, outingSeat } from "../../shared/picnic-outing.mjs";
import { useOutingUI, walkToOuting } from "../game/picnic-outing";
import { useVisitsStore } from "../game/visits";
import { useMeetupMarker } from "../ui/PicnicOuting";
import { CafeCookies } from "./CafeWorktop";
import { Toy } from "./GameToys";
import { SceneHtml as Html } from "./SceneHtml";
import { canTapVillage, useVillageMotion } from "../game/village-motion";


export function MeetupMarker() {
  const marker = useMeetupMarker();
  if (!marker) return null;
  return <group position={[marker.x, 0.02, marker.z]}>
    <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <ringGeometry args={[0.39, 0.49, 30]} />
      <meshBasicMaterial color="#9b457f" />
    </mesh>
    <mesh position={[0, 0.34, 0]} raycast={() => null}>
      <cylinderGeometry args={[0.029, 0.043, 0.65, 8]} />
      <meshStandardMaterial color="#975477" />
    </mesh>
    <mesh position={[0, 0.75, 0]} raycast={() => null}>
      <sphereGeometry args={[0.14, 12, 8]} />
      <meshStandardMaterial color="#f2ade0" emissive="#ab3977" emissiveIntensity={0.28} />
    </mesh>
    <Html center position={[0, 1.03, 0]} zIndexRange={[5, 2]}>
      <button type="button" className="village-route-marker outing-world-target"
        onClick={() => useVillageMotion.getState().walkTo(marker)}>Meet here</button>
    </Html>
  </group>;
}

export function PicnicOutingScene() {
  const outing = useVisitsStore((s) => s.role ? s.outing : null);
  const role = useVisitsStore((s) => s.role);
  const attending = useOutingUI((s) => s.open);
  const bouquet = useRef<Group>(null);
  const reduced = useReducedMotion();
  useFrame(() => {
    if (!bouquet.current) return;
    const placed = outing?.work?.guest?.at;
    const progress = placed ? (visitTime() + useVisitsStore.getState().clockOffset - placed - WORK_HANDOFF_MS) / 380 : 1;
    bouquet.current.visible = reduced || progress >= 0;
    bouquet.current.scale.setScalar(reduced ? 1 : Math.min(1, Math.max(0.6, 0.6 + progress * 0.4)));
  });
  if (!outing?.spot || !role || outing.phase === "plan" || (outing.saved && !attending)) return null;
  const spot = OUTING_SPOTS[outing.spot];
  const seat = outingSeat(spot, role);
  const low = outing.spot === "garden";
  const surface = low ? 0.20 : 0.65;
  return <>
    {attending && outing.phase !== "saved" && <mesh position={[seat.x, 0.04, seat.z]} rotation={[-Math.PI / 2, 0, 0]}
      onClick={(event) => { if (canTapVillage(event.delta)) { event.stopPropagation(); walkToOuting(); } }}>
      <ringGeometry args={[0.28, 0.39, 30]} />
      <meshBasicMaterial color="#993877" />
    </mesh>}
    <group position={[spot.x, 0, spot.z]}>
      {low ? <>
        <RoundedBox position={[0, 0.035, -0.05]} args={[2.65, 0.07, 1.41]} radius={0.06}>
          <meshStandardMaterial color="#f1cdc7" />
        </RoundedBox>
        <RoundedBox position={[0, 0.10, 0.16]} args={[1.74, 0.15, 0.76]} radius={0.05}>
          <meshStandardMaterial color="#d49a81" />
        </RoundedBox>
        {[-0.92, 0.92].map((x) => <RoundedBox key={x}
          position={[x, 0.11, spot.seatZ - spot.z]} args={[0.63, 0.16, 0.47]} radius={0.07}>
          <meshStandardMaterial color={x < 0 ? "#e6a8b7" : "#cbb8df"} />
        </RoundedBox>)}
      </> : <RoundedBox position={[0, 0.625, 0.06]} args={[2.59, 0.04, 1.36]} radius={0.04}>
        <meshStandardMaterial color="#f5e0bf" />
      </RoundedBox>}
      {outing.served && <group position={[-0.40, surface + 0.03, 0.11]}>
        <mesh>
          <cylinderGeometry args={[0.46, 0.41, 0.037, 24]} />
          <meshStandardMaterial color="#fff6e6" />
        </mesh>
        {outing.food === "cookies" ? <group position={[0, 0.035, 0]} scale={0.64}><CafeCookies /></group>
          : [-0.2, 0, 0.2].map((x, i) => <group key={x} position={[x, 0.035, i === 1 ? 0.15 : -0.06]}>
            <mesh position-y={0.055}>
              {outing.food === "tart" ? <cylinderGeometry args={[0.102, 0.081, 0.096, 14]} />
                : <cylinderGeometry args={[0.125, 0.125, 0.071, 3]} />}
              <meshStandardMaterial color={outing.food === "tart" ? "#d9a363" : "#ddad78"} />
            </mesh>
            <mesh position-y={0.105}>
              <sphereGeometry args={[0.073, 10, 7]} />
              <meshStandardMaterial color={outing.food === "tart" ? "#f9d874" : "#ad527d"} />
            </mesh>
          </group>)}
      </group>}
      {outing.flowers && <group ref={bouquet} position={[0.57, surface + 0.16, 0.17]}>
        <PicnicBouquet flowers={outing.flowers} />
      </group>}
      {outing.phase === "photo" || outing.saved ? <>
        <Toy name="Cup" position={[-0.79, surface + 0.03, -0.18]} scale={0.6} />
        <Toy name="Cup" position={[0.79, surface + 0.03, -0.18]} scale={0.6} />
      </> : null}
    </group>
  </>;
}
