import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, MathUtils } from "three";
import { isBakeActive, ovenHeat, routeStop } from "../../shared/bake-carry.mjs";
import { useVillageMotion } from "../game/village-motion";
import { useVisitsStore } from "../game/visits";
import { visitTime } from "../game/visit-clock";
import { SceneHtml as Html } from "./SceneHtml";
import { useReducedMotion } from "./use-reduced-motion";

const cookieColors = ["#ebad8f", "#f3cf84", "#d6a9ca"];

function Cookie({ index = 0, at = [0, 0, 0] }: {
  index?: number; at?: [number, number, number];
}) {
  return <group position={at}>
    <mesh position={[0, 0.029, 0]}>
      <cylinderGeometry args={[0.123, 0.115, 0.048, index === 1 ? 6 : 12]} />
      <meshStandardMaterial color="#bf8152" roughness={0.83} />
    </mesh>
    <mesh position={[0, 0.058, 0]}>
      <cylinderGeometry args={[0.102, 0.106, 0.017, index === 1 ? 6 : 12]} />
      <meshStandardMaterial color={cookieColors[index]} roughness={0.64} />
    </mesh>
    <mesh position={[0.028, 0.074, -0.023]}>
      <sphereGeometry args={[0.018, 8, 6]} />
      <meshStandardMaterial color="#fff2d3" />
    </mesh>
  </group>;
}

function Tray({ lifted }: { lifted: boolean }) {
  const tray = useRef<Group>(null);
  const reduced = useReducedMotion();
  useFrame(({ clock }, dt) => {
    const state = useVisitsStore.getState();
    const round = state.bakeCarry;
    if (!tray.current || !round || !lifted) return;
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
    {[-0.33, 0, 0.33].map((x, index) => <Cookie key={x} at={[x, 0.05, 0]} index={index} />)}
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
  return <group position={[7.74, 0.73, -2.13]}>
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
  const route = routeStop(round);
  return <>
    {round.phase === "oven" && <Oven />}
    {round.phase === "lift" && <Tray lifted={false} />}
    {round.phase === "carry" && !dropped && <Tray lifted />}
    {round.phase === "carry" && dropped && <group position={[dropped.x, 0.041, dropped.z]}>
      <Cookie />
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
      <group position={[-5.5, 0.652, 5.8]}>
        <mesh>
          <boxGeometry args={[2.56, 0.036, 1.38]} />
          <meshStandardMaterial color={round.order === "garden" ? "#f8f1cc" : round.order === "berry" ? "#f6dce6" : "#e7d4c7"} />
        </mesh>
        {(["host", "guest"] as const).map((role, i) => <group key={role} position={[i ? 0.73 : -0.73, 0.03, -0.22]}>
          <mesh>
            <cylinderGeometry args={[0.29, 0.25, 0.04, 22]} />
            <meshStandardMaterial color={i ? "#e9d6ec" : "#f9dac8"} />
          </mesh>
          {round.served[role] && <Cookie index={i} at={[0, 0.03, 0]} />}
        </group>)}
      </group>
    )}
  </>;
}
