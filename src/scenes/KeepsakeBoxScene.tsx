import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, MathUtils } from "three";
import { KEEPSAKE_BOX, KEEPSAKE_STATIONS } from "../../shared/keepsake-box.mjs";
import { homeFloorHeight } from "../game/home-world";
import { useVisitsStore } from "../game/visits";
import { visitTime } from "../game/visit-clock";
import { useReducedMotion } from "./use-reduced-motion";
import { SceneHtml as Html } from "./SceneHtml";

const SIDES = ["host", "guest"] as const;

export function KeepsakeBoxScene() {
  const state = useVisitsStore((s) => s.keepsakeBox);
  const role = useVisitsStore((s) => s.role);
  const reduced = useReducedMotion();
  const lid = useRef<Group>(null);
  const jewel = useRef<Group>(null);
  const cords = useRef<(Group | null)[]>([]);
  useFrame(({ clock }, dt) => {
    if (!lid.current || !jewel.current || !state) return;
    const elapsed = visitTime() + useVisitsStore.getState().clockOffset - (state.openAt - 1050);
    const isOpen = state.phase === "open" || state.phase === "opening";
    const opening = isOpen ? MathUtils.smoothstep(elapsed, 0, 900) : 0;
    const reveal = state.phase === "open" ? 1 : opening;
    lid.current.rotation.x = -reveal * 1.28;
    jewel.current.visible = reveal > 0.19;
    jewel.current.position.y = 0.3 + reveal * 0.31 + (reduced ? 0 : Math.sin(clock.elapsedTime * 2.4) * 0.032);
    jewel.current.rotation.y = reduced ? 0 : Math.sin(clock.elapsedTime * 0.95) * 0.29;
    cords.current.forEach((ref, i) => {
      if (!ref) return;
      const pull = state.pulled[SIDES[i]] || isOpen ? 1.15 : 1;
      ref.scale.x = reduced ? pull : MathUtils.damp(ref.scale.x, pull, 12, dt);
    });
  });
  if (!state || !role || ["idle", "invite"].includes(state.phase)) return null;
  const stations = KEEPSAKE_STATIONS[role];
  const next = state.phase === "locks" ? !state.read[role] ? stations.note : !state.solved[role] ? stations.lock : null
    : state.phase === "cords" ? stations.cord : null;
  return <>
    {next && <group position={[next.x, homeFloorHeight(next) + 0.01, next.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.28, 0.36, 32]} />
        <meshBasicMaterial color="#c882a0" transparent opacity={0.85} />
      </mesh>
      <Html center position={[0, 0.66, 0]} zIndexRange={[5, 1]}>
        <span className="keepsake-world-label">{next.label}</span>
      </Html>
    </group>}
    <group position={[KEEPSAKE_BOX.x, homeFloorHeight(KEEPSAKE_BOX) + 0.025, KEEPSAKE_BOX.z]}>
      <mesh position={[0, 0.13, 0]}>
        <boxGeometry args={[0.65, 0.25, 0.46]} />
        <meshStandardMaterial color="#9c5970" roughness={0.71} />
      </mesh>
      <mesh position={[0, 0.014, 0]}>
        <boxGeometry args={[0.73, 0.043, 0.52]} />
        <meshStandardMaterial color="#613e54" roughness={0.87} />
      </mesh>
      <group ref={lid} position={[0, 0.248, -0.22]}>
        <mesh position={[0, 0.033, 0.22]}>
          <boxGeometry args={[0.71, 0.066, 0.49]} />
          <meshStandardMaterial color="#c2889b" roughness={0.59} />
        </mesh>
        <mesh position={[0, 0.072, 0.22]}>
          <boxGeometry args={[0.57, 0.019, 0.34]} />
          <meshStandardMaterial color="#e6b6b7" roughness={0.61} />
        </mesh>
      </group>
      {SIDES.map((side, i) => (
        <group key={side} position={[(i ? 1 : -1) * 0.18, 0.184, 0.241]}>
          <mesh>
            <boxGeometry args={[0.106, 0.114, 0.03]} />
            <meshStandardMaterial color={state.solved[side] ? "#a8bb8f" : "#f2cb8b"} metalness={0.47} roughness={0.42}
              emissive={state.solved[side] ? "#53663d" : "#000000"} emissiveIntensity={0.36} />
          </mesh>
          <mesh position={[0, -0.008, 0.019]}>
            <circleGeometry args={[0.014, 12]} />
            <meshBasicMaterial color="#593c52" />
          </mesh>
        </group>
      ))}
      {["cords", "opening", "open"].includes(state.phase) && SIDES.map((side, i) => {
        const sign = i ? 1 : -1;
        return <group key={side} ref={(el) => { cords.current[i] = el; }} position={[sign * 0.29, 0.18, 0]}>
          <mesh position={[sign * 0.16, -0.03, 0]} rotation={[0, 0, Math.PI / 2 + sign * 0.17]}>
            <cylinderGeometry args={[0.016, 0.016, 0.33, 8]} />
            <meshStandardMaterial color={i ? "#a673b7" : "#db94a6"} roughness={0.88} />
          </mesh>
          <mesh position={[sign * 0.34, -0.06, 0]}>
            <torusGeometry args={[0.05, 0.016, 8, 18]} />
            <meshStandardMaterial color="#ecc88a" metalness={0.45} roughness={0.4} />
          </mesh>
        </group>;
      })}
      <group ref={jewel} visible={false}>
        <mesh rotation={[0, 0, 0.7]}>
          <torusGeometry args={[0.145, 0.046, 10, 35, 4.42]} />
          <meshStandardMaterial color="#ffdf95" emissive="#f5a54b" emissiveIntensity={0.48} metalness={0.35} roughness={0.35} />
        </mesh>
        <pointLight color="#ffd697" intensity={1.8} distance={2.2} />
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.22, side * 0.10, 0.02]} rotation={[0, 0, 0.5]}>
            <octahedronGeometry args={[0.04]} />
            <meshBasicMaterial color="#fff5c9" />
          </mesh>
        ))}
      </group>
    </group>
  </>;
}
