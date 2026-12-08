import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, MathUtils, Shape } from "three";
import { isBakeActive, ovenBaker, ovenHeat, routeStop } from "../../shared/bake-carry.mjs";
import { atVillageBakingSpot, useVillageMotion, walkToCafeOven, walkToPicnicChair } from "../game/village-motion";
import { useVisitsStore } from "../game/visits";
import { ICING_COLORS, WORK_HANDOFF_MS } from "../game/village-work";
import { visitTime } from "../game/visit-clock";
import { SceneHtml as Html } from "./SceneHtml";
import { useReducedMotion } from "./use-reduced-motion";

const cookieColors = { Heart: "#ebad8f", Star: "#f3cf84", Flower: "#d6a9ca" };
const teaColors: Record<string, string> = { "Mint tea": "#a7c89b", "Berry tea": "#cc768f", "Honey tea": "#dd9b55" };
type CookieKind = keyof typeof cookieColors;
const cookieKinds: CookieKind[] = ["Heart", "Star", "Flower"];

function radialCookie(points: number, radius: (angle: number, index: number) => number) {
  const shape = new Shape();
  for (let i = 0; i < points; i++) {
    const angle = i * 2 * Math.PI / points + Math.PI / 2;
    const distance = radius(angle, i);
    const x = distance * Math.cos(angle), y = distance * Math.sin(angle);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

const heart = new Shape();
heart.moveTo(0, -0.117);
heart.bezierCurveTo(-0.17, -0.01, -0.133, 0.075, -0.077, 0.084);
heart.bezierCurveTo(-0.04, 0.092, -0.02, 0.077, 0, 0.052);
heart.bezierCurveTo(0.02, 0.077, 0.04, 0.092, 0.077, 0.084);
heart.bezierCurveTo(0.133, 0.075, 0.17, -0.01, 0, -0.117);
heart.closePath();
const cookieShapes = {
  Heart: heart,
  Star: radialCookie(10, (_, i) => i % 2 === 0 ? 0.131 : 0.074),
  Flower: radialCookie(40, (a) => 0.102 + 0.022 * Math.cos(a * 5)),
};
const pastryDepth = { depth: 0.032, bevelThickness: 0.006, bevelSize: 0.007, bevelSegments: 2 };
const icingDepth = { depth: 0.004, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 1 };

function Cookie({ kind = "Heart", at = [0, 0, 0], icing }: {
  kind?: CookieKind; at?: [number, number, number]; icing?: string;
}) {
  return <group position={at}>
    <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <extrudeGeometry args={[cookieShapes[kind], pastryDepth]} />
      <meshStandardMaterial color="#bf8152" roughness={0.83} />
    </mesh>
    <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.85, 0.85, 1]}>
      <extrudeGeometry args={[cookieShapes[kind], icingDepth]} />
      <meshStandardMaterial color={icing || cookieColors[kind]} roughness={0.64} />
    </mesh>
    <mesh position={[0.028, 0.057, -0.023]}>
      <sphereGeometry args={[0.014, 8, 6]} />
      <meshStandardMaterial color="#fff2d3" />
    </mesh>
  </group>;
}

function MixingBowl({ step }: { step: number }) {
  const spoon = useRef<Group>(null);
  const stirring = useRef({ step, time: 1 });
  const reduced = useReducedMotion();
  useFrame(({ invalidate }, dt) => {
    const motion = stirring.current;
    if (!spoon.current || reduced) return;
    if (motion.step !== step) {
      motion.step = step;
      motion.time = 0;
    }
    if (motion.time >= 0.8) return;
    motion.time += dt;
    spoon.current.rotation.y = MathUtils.smoothstep(motion.time, 0, 0.8) * Math.PI * 2;
    invalidate();
  });
  return <group position={[7, 0.68, -2.23]}>
    <mesh position={[0, 0.09, 0]}>
      <cylinderGeometry args={[0.30, 0.17, 0.18, 24]} />
      <meshStandardMaterial color="#ab789d" roughness={0.45} />
    </mesh>
    <mesh position={[0, 0.167, 0]}>
      <cylinderGeometry args={[0.265, 0.265, 0.031, 24]} />
      <meshStandardMaterial color={step >= 3 ? "#ebb88b" : "#fff0ce"} />
    </mesh>
    {Array.from({ length: step }, (_, i) => <mesh key={i} position={[
      Math.cos(i * Math.PI / 3) * 0.16, 0.19, Math.sin(i * Math.PI / 3) * 0.16,
    ]}>
      <sphereGeometry args={[0.029, 8, 6]} />
      <meshStandardMaterial color={cookieColors[cookieKinds[i % 3]]} />
    </mesh>)}
    <group position={[0, 0.19, 0]} ref={spoon}>
      <mesh position={[0.104, 0.114, 0]} rotation={[0, 0, -0.62]}>
        <cylinderGeometry args={[0.026, 0.017, 0.32, 9]} />
        <meshStandardMaterial color="#bf8d63" roughness={0.8} />
      </mesh>
    </group>
  </group>;
}

function TeaSetting({ tea }: { tea: string }) {
  return <group position={[0.34, 0, 0.13]}>
    <mesh position={[0, 0.018, 0]}>
      <cylinderGeometry args={[0.128, 0.11, 0.023, 18]} />
      <meshStandardMaterial color="#eecfbc" />
    </mesh>
    <mesh position={[0, 0.075, 0]}>
      <cylinderGeometry args={[0.089, 0.065, 0.10, 18]} />
      <meshStandardMaterial color="#fff8eb" />
    </mesh>
    <mesh position={[0, 0.127, 0]}>
      <cylinderGeometry args={[0.068, 0.068, 0.009, 18]} />
      <meshStandardMaterial color={teaColors[tea]} />
    </mesh>
    <mesh position={[0.088, 0.08, 0]}>
      <torusGeometry args={[0.037, 0.012, 8, 15]} />
      <meshStandardMaterial color="#fff8eb" />
    </mesh>
  </group>;
}

function Tray({ lifted, cooling = false, icing }: { lifted: boolean; cooling?: boolean; icing?: string }) {
  const tray = useRef<Group>(null);
  const reduced = useReducedMotion();
  useFrame(({ clock }, dt) => {
    const state = useVisitsStore.getState();
    const round = state.bakeCarry;
    if (!tray.current || !round) return;
    const pull = round.work?.[ovenBaker(round)];
    tray.current.visible = reduced || round.phase !== "lift" || pull?.kind !== "pull" ||
      visitTime() + state.clockOffset - pull.at >= WORK_HANDOFF_MS;
    if (!lifted) return;
    const host = state.players.find((player) => player.id === "host");
    const guest = state.players.find((player) => player.id === "guest");
    if (!host || !guest) return;
    const own = useVillageMotion.getState().position;
    const a = state.role === "host" ? own : host;
    const b = state.role === "guest" ? own : guest;
    const blend = reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 13);
    const desired = Math.atan2(-(b.z - a.z), b.x - a.x);
    const delta = desired - tray.current.rotation.y;
    tray.current.position.x = MathUtils.lerp(tray.current.position.x, (a.x + b.x) / 2, blend);
    tray.current.position.z = MathUtils.lerp(tray.current.position.z, (a.z + b.z) / 2, blend);
    tray.current.position.y = 0.86 + (reduced ? 0 : Math.sin(clock.elapsedTime * 4) * 0.015 * (round.strain / 100));
    tray.current.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * blend;
    tray.current.rotation.z = -round.strain * 0.005;
    tray.current.scale.x = MathUtils.damp(tray.current.scale.x, MathUtils.clamp(Math.hypot(b.x - a.x, b.z - a.z) / 1.67, 0.58, 1.55), 11, dt);
  });
  return <group ref={tray} position={lifted ? [7, 0.86, -3.04] : [7, 0.673, -2.17]}>
    <mesh>
      <boxGeometry args={[1.16, 0.072, 0.49]} />
      <meshStandardMaterial color="#b97c88" roughness={0.67} />
    </mesh>
    <mesh position={[0, 0.041, 0]}>
      <boxGeometry args={[1.025, 0.033, 0.38]} />
      <meshStandardMaterial color="#fff0d5" />
    </mesh>
    {[-1, 1].map((sign) => <mesh key={sign} position={[sign * 0.68, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.092, 0.024, 9, 20]} />
      <meshStandardMaterial color="#e8bb79" metalness={0.3} roughness={0.38} />
    </mesh>)}
    {!cooling && [-0.33, 0, 0.33].map((x, index) => <Cookie key={x} at={[x, 0.05, 0]} kind={cookieKinds[index]} icing={icing} />)}
    {cooling && icing && <mesh position={[0.2, 0.115, -0.03]} rotation={[0, 0, 0.8]}>
      <coneGeometry args={[0.09, 0.25, 14]} />
      <meshStandardMaterial color={icing} />
    </mesh>}
  </group>;
}

function Oven() {
  const glow = useRef<Group>(null);
  useFrame(({ clock }) => {
    const visit = useVisitsStore.getState();
    const round = visit.bakeCarry;
    if (glow.current && round) {
      const warmth = Math.min(1, ovenHeat(round, visitTime() + visit.clockOffset) / 7800);
      glow.current.scale.setScalar(0.86 + warmth * 0.17 + Math.sin(clock.elapsedTime * 2.4) * 0.015);
    }
  });
  const warming = useVisitsStore((s) => !!s.bakeCarry?.ovenAt);
  const lead = useVisitsStore((s) => s.bakeCarry && ovenBaker(s.bakeCarry));
  const atCounter = useVisitsStore((s) => s.players.some((p) => p.id === s.role && atVillageBakingSpot(p)));
  return <group position={[lead === "guest" ? 6.26 : 7.74, 0.73, -2.13]} onClick={(event) => {
    if (event.delta >= 8) return;
    event.stopPropagation();
    if (!atCounter) walkToCafeOven();
  }}>
    {!atCounter && <Html center position={[0, 0.65, 0]} zIndexRange={[6, 2]}>
      <button type="button" className="banquet-world-label activity-object-target" onClick={walkToCafeOven}>Oven</button>
    </Html>}
    <mesh position={[0, 0.19, 0]}>
      <boxGeometry args={[0.66, 0.42, 0.51]} />
      <meshStandardMaterial color="#d99aab" roughness={0.52} />
    </mesh>
    <group ref={glow} position={[0, 0.186, -0.266]} rotation={[0, Math.PI, 0]}>
      <mesh>
        <planeGeometry args={[0.48, 0.251]} />
        <meshStandardMaterial color={warming ? "#d88649" : "#74495b"} emissive="#ffb05c" emissiveIntensity={warming ? 1.35 : 0} />
      </mesh>
      <mesh position={[0, 0.071, 0.012]}>
        <boxGeometry args={[0.27, 0.023, 0.019]} />
        <meshStandardMaterial color="#f2cd92" />
      </mesh>
    </group>
  </group>;
}

export function BakeCarryScene() {
  const round = useVisitsStore((s) => s.bakeCarry);
  if (!round || (!isBakeActive(round) && round.phase !== "done")) return null;
  const dropped = round.dropped;
  const icing = round.icing ? ICING_COLORS[round.icing as string] : undefined;
  const route = routeStop(round);
  return <>
    {round.phase === "recipe" && <MixingBowl step={round.step} />}
    {round.phase === "oven" && <Oven />}
    {round.phase === "oven" && round.trayReady && <Tray lifted={false} cooling icing={icing} />}
    {round.phase === "lift" && <Tray lifted={false} icing={icing} />}
    {round.phase === "carry" && !dropped && <Tray lifted icing={icing} />}
    {round.phase === "carry" && dropped && <group position={[dropped.x, 0.041, dropped.z]}>
      <Cookie icing={icing} />
      <Html center position={[0, 0.47, 0]} zIndexRange={[4, 1]}>
        <span className="banquet-world-label">Fallen cookie</span>
      </Html>
    </group>}
    {round.phase === "carry" && !dropped && <group position={[route.x, 0.04, route.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.07, 1.18, 28]} />
        <meshBasicMaterial color="#c58a9c" opacity={0.8} transparent depthWrite={false} />
      </mesh>
      <Html center position={[0, 0.62, 0]} zIndexRange={[4, 1]}>
        <span className="banquet-world-label">{route.name}</span>
      </Html>
    </group>}
    {["serve", "toast", "done"].includes(round.phase) && (
      <group position={[-5.5, 0.652, 5.8]} onClick={(event) => {
        if (event.delta >= 8 || round.phase === "done") return;
        event.stopPropagation();
        walkToPicnicChair();
      }}>
        <mesh>
          <boxGeometry args={[2.56, 0.036, 1.38]} />
          <meshStandardMaterial color={round.order === "garden" ? "#f8f1cc" : round.order === "berry" ? "#f6dce6" : "#e7d4c7"} />
        </mesh>
        {(["host", "guest"] as const).map((role, i) => <group key={role} position={[i ? 0.73 : -0.73, 0.03, -0.22]}>
          <mesh>
            <cylinderGeometry args={[0.29, 0.25, 0.04, 22]} />
            <meshStandardMaterial color={i ? "#e9d6ec" : "#f9dac8"} />
          </mesh>
          {round.servedSettings?.[role] && <>
            <Cookie kind={round.servedSettings[role].cookie as CookieKind} at={[0, 0.03, 0]} icing={icing} />
            {round.phase !== "done" && <TeaSetting tea={round.servedSettings[role].tea} />}
          </>}
        </group>)}
      </group>
    )}
  </>;
}
