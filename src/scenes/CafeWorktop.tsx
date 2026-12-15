import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { CAFE_COOKIES, CAFE_OVEN_MS, useCafeWorkshop } from "../game/cafe-workshop";
import { visitTime } from "../game/visit-clock";
import { togetherElapsed } from "../game/village-together";
import { useVisitsStore } from "../game/visits";
import { useVillageMotion } from "../game/village-motion";
import { useReducedMotion } from "./use-reduced-motion";

function cookieShape(index: number) {
  const shape = new THREE.Shape();
  if (index === 0) {
    shape.moveTo(0, -0.15);
    shape.bezierCurveTo(-0.09, -0.08, -0.19, 0, -0.16, 0.09);
    shape.bezierCurveTo(-0.14, 0.19, -0.03, 0.2, 0, 0.11);
    shape.bezierCurveTo(0.03, 0.2, 0.14, 0.19, 0.16, 0.09);
    shape.bezierCurveTo(0.19, 0, 0.09, -0.08, 0, -0.15);
  } else {
    const points = index === 1 ? 10 : 40;
    for (let i = 0; i < points; i++) {
      const angle = Math.PI / 2 + i * Math.PI * 2 / points;
      const radius = index === 1
        ? i % 2 ? 0.087 : 0.17
        : 0.13 + 0.035 * Math.cos(5 * angle);
      const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
  }
  shape.closePath();
  return shape;
}

export function CafeCookies({ count = 3, iced = 3, baked = true, icingColor, taken }: {
  count?: number; iced?: number; baked?: boolean; icingColor?: string; taken?: readonly boolean[];
}) {
  const shapes = useMemo(() => CAFE_COOKIES.map((_, i) => cookieShape(i)), []);
  return <group>
    {CAFE_COOKIES.slice(0, count).map((cookie, i) => taken?.[i] ? null : (
      <group key={cookie.name} position={[(i - 1) * 0.39, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh>
          <extrudeGeometry args={[shapes[i], { depth: 0.045, bevelEnabled: false }]} />
          <meshStandardMaterial color={baked ? "#ba804e" : "#e2bc86"} />
        </mesh>
        {i < iced && <mesh position={[0, 0, 0.047]} scale={0.78}>
          <shapeGeometry args={[shapes[i]]} />
          <meshStandardMaterial color={icingColor || cookie.color} />
        </mesh>}
      </group>
    ))}
  </group>;
}

export function CafeWorktop() {
  const mode = useVillageMotion((s) => s.baking);
  const visitRole = useVisitsStore((s) => s.role);
  const moment = useVisitsStore((s) => s.role ? s.together : null);
  const { draft, practicePhase, restartAt } = useCafeWorkshop();
  const reduced = useReducedMotion();
  const whisk = useRef<THREE.Group>(null);
  const oven = useRef<THREE.MeshStandardMaterial>(null);
  const tray = useRef<THREE.Group>(null);
  const sharedOven = useVisitsStore((s) => s.cafeOven);
  const practice = mode === "practice";
  const stage = practice ? practicePhase
    : moment?.action === "present" && restartAt !== moment.at ? "served" : moment?.baking ?? "mix";
  const working = !!mode && (practice || visitRole === "host");
  const ovenStage = stage !== "ready" ? null : working
    ? draft.trayOut ? "out" : draft.ovenAt !== null ? "warming" : draft.ovenHeat ? "pale" : null
    : sharedOven?.stage ?? null;
  const ingredients = working ? draft.ingredients : 0;
  const decorator = !!mode && (practice || visitRole === "guest");
  const cuts = stage === "decorate" ? decorator ? draft.cuts : 0 : 3;
  const iced = stage === "decorate" ? decorator ? draft.iced : 0 : 3;
  useFrame(() => {
    const visit = useVisitsStore.getState();
    const motion = useCafeWorkshop.getState().motion;
    const ovenAt = working ? ovenStage === "out" || ovenStage === "pale" ? motion?.at : draft.ovenAt
      : sharedOven ? sharedOven.at - visit.clockOffset : null;
    const age = ovenAt ? visitTime() - ovenAt : Infinity;
    if (oven.current) oven.current.emissiveIntensity = ovenStage === "warming"
      ? age + (working ? draft.ovenHeat : 0) < CAFE_OVEN_MS ? 1.7 : 2.1 : 0.15;
    if (tray.current) {
      const slide = reduced ? 1 : THREE.MathUtils.smoothstep(age, 0, 680);
      const progress = ovenStage === "warming" ? slide : ovenStage === "out" || ovenStage === "pale" ? 1 - slide : 0;
      tray.current.position.set(0.06 + progress * 1.12, 0.655 + progress * 0.1, 0.07 - progress * 0.08);
      tray.current.visible = ovenStage !== "warming" || slide < 1;
    }
    if (!whisk.current) return;
    const elapsed = motion?.action === "stir" ? (visitTime() - motion.at) / 1000 : 3;
    const sharedElapsed = !practice && visit.role && moment?.action === "stir"
      ? togetherElapsed(moment, visit.clockOffset) : Infinity;
    const stirring = !reduced && ((working && elapsed < 1) || (sharedElapsed >= 0.6 && sharedElapsed < 2.6));
    const beat = sharedElapsed < 2.6 && sharedElapsed >= 0 ? sharedElapsed : elapsed;
    whisk.current.rotation.z = stirring ? Math.sin(beat * 20) * 0.65 - 0.24 : -0.24;
    whisk.current.position.x = stirring ? Math.sin(beat * 14) * 0.11 : 0.08;
  });

  return <>
    <group position={[-0.77, 0.71, -0.01]}>
      <mesh>
        <cylinderGeometry args={[0.32, 0.19, 0.18, 24, 1, true]} />
        <meshStandardMaterial color="#ba6586" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -0.08, 0]}>
        <cylinderGeometry args={[0.21, 0.21, 0.018, 24]} />
        <meshStandardMaterial color="#8c4d6e" />
      </mesh>
      {(ingredients > 0 || stage !== "mix") && <mesh position={[0, 0.01, 0]} scale={[1, 0.38, 1]}>
        <sphereGeometry args={[0.24, 20, 10]} />
        <meshStandardMaterial color={ingredients === 1 ? "#fff2d9" : "#e9bc6f"} />
      </mesh>}
      <group ref={whisk} position={[0.08, 0.16, 0.03]} rotation={[0.2, 0, -0.24]}>
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[0.035, 0.024, 0.28, 10]} />
          <meshStandardMaterial color="#976047" />
        </mesh>
        <mesh position={[0, -0.09, 0]} scale={[0.6, 1.15, 0.65]}>
          <sphereGeometry args={[0.085, 10, 8]} />
          <meshStandardMaterial color="#f2d18f" />
        </mesh>
      </group>
    </group>
    <group ref={tray} position={[0.06, 0.655, 0.07]}>
      <RoundedBox args={[1.38, 0.055, 0.55]} radius={0.025}>
        <meshStandardMaterial color="#8a617a" />
      </RoundedBox>
      {stage === "decorate" && cuts === 0 && <mesh position={[0, 0.045, 0]}>
        <cylinderGeometry args={[0.22, 0.24, 0.06, 18]} />
        <meshStandardMaterial color="#e2bc86" />
      </mesh>}
      {stage !== "mix" && <group position={[0, 0.04, 0]}>
        <CafeCookies count={cuts} iced={iced} baked={stage === "served" || ovenStage === "out"} />
      </group>}
    </group>
    <group position={[1.19, 0.747, -0.13]}>
      <RoundedBox args={[0.53, 0.275, 0.49]} radius={0.04}>
        <meshStandardMaterial color="#a87f9d" />
      </RoundedBox>
      <RoundedBox args={[0.41, 0.17, 0.035]} radius={0.02} position={[0, -0.012, 0.251]}>
        <meshStandardMaterial ref={oven} color="#6f4c62" emissive="#dc773e" emissiveIntensity={0.15} />
      </RoundedBox>
      <mesh position={[0, 0.077, 0.275]}>
        <boxGeometry args={[0.29, 0.021, 0.036]} />
        <meshStandardMaterial color="#eac5d5" />
      </mesh>
    </group>
  </>;
}
