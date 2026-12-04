import { walkToAlbumMark } from "../game/village-album-entry";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { togetherDuration, togetherElapsed } from "../game/village-together";
import { visitTime } from "../game/visit-clock";
import { RoundedBox } from "@react-three/drei";
import { albumComposition, albumMark, albumShoot, useVillageAlbum } from "../game/village-album";
import { useVisitsStore } from "../game/visits";
import { CafeCookies } from "./CafeWorktop";
import { Toy } from "./GameToys";

function Flowers({ x, color, tall }: { x: number; color: string; tall: boolean }) {
  return (
    <group position={[x, 0, 0]}>
      <RoundedBox args={[0.39, 0.32, 0.37]} radius={0.07} position={[0, 0.16, 0]}>
        <meshStandardMaterial color="#bd917d" />
      </RoundedBox>
      {[-1, 0, 1].map((stem, index) => {
        const h = (tall ? 0.78 : 0.53) + (index % 2) * 0.15;
        return <group key={stem} position={[stem * 0.11, 0, (index % 2) * 0.06]} rotation={[0, 0, -stem * 0.19]}>
          <mesh position={[0, h / 2, 0]}>
            <cylinderGeometry args={[0.023, 0.025, h, 7]} />
            <meshStandardMaterial color="#718961" />
          </mesh>
          {[0, 1, 2, 3, 4].map((petal) => {
            const angle = petal * Math.PI * 2 / 5;
            return <mesh key={petal} position={[Math.sin(angle) * 0.09, h + Math.cos(angle) * 0.09, 0]} scale={[0.82, 1, 0.7]}>
              <sphereGeometry args={[0.075, 8, 6]} />
              <meshStandardMaterial color={index % 2 ? "#f0c27e" : color} />
            </mesh>;
          })}
          <mesh position={[0, h, -0.055]}>
            <sphereGeometry args={[0.058, 10, 7]} />
            <meshStandardMaterial color="#fff1ab" />
          </mesh>
        </group>;
      })}
    </group>
  );
}

function HangingLanterns({ lavender }: { lavender: boolean }) {
  return <>
    <mesh position={[0, 0.005, 1.25]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[1.95, 40]} />
      <meshStandardMaterial color={lavender ? "#ded0e3" : "#e9c9c3"} />
    </mesh>
    {[-1.15, 1.15].map((x) => (
      <group key={x} position={[x, 0, 0]}>
        <mesh position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.035, 0.06, 1.8, 8]} />
          <meshStandardMaterial color="#9d6d61" />
        </mesh>
        <mesh position={[x * -0.18, 1.78, 0]}>
          <boxGeometry args={[0.43, 0.06, 0.07]} />
          <meshStandardMaterial color="#9d6d61" />
        </mesh>
        <group position={[x * -0.31, 1.49, 0]}>
          <RoundedBox args={[0.32, 0.37, 0.29]} radius={0.09}>
            <meshStandardMaterial color={lavender ? "#c8a5ec" : "#ef9aab"}
              emissive={lavender ? "#a975df" : "#ee9164"} emissiveIntensity={0.48} />
          </RoundedBox>
          {[-0.2, 0.2].map((y) => <mesh key={y} position={[0, y, 0]}>
            <cylinderGeometry args={[0.126, 0.126, 0.05, 16]} />
            <meshStandardMaterial color="#a9676a" />
          </mesh>)}
        </group>
      </group>
    ))}
  </>;
}

export function VillageAlbumSet() {
  const active = useVillageAlbum((s) => s.active);
  const players = useVisitsStore((s) => s.players);
  const role = useVisitsStore((s) => s.role);
  const marks = useRef<Group>(null);
  useFrame(() => {
    if (!marks.current || !active) return;
    const visit = useVisitsStore.getState();
    const elapsed = active.mode === "practice" && active.shutterAt !== null
      ? (visitTime() - active.shutterAt) / 1000
      : active.mode === "shared" && visit.together?.action === "photo"
        ? togetherElapsed(visit.together, visit.clockOffset) : Infinity;
    marks.current.visible = elapsed >= togetherDuration("photo");
  });
  if (!active) return null;
  const shot = albumShoot(active.scene);
  const practice = active.mode === "practice";
  const setup = practice ? active.practiceSetup : albumComposition(players, shot).setup;
  return (
    <>
      <group ref={marks}>{(practice ? [true, false] : [role === shot.dresser]).flatMap((dresser) =>
        ([0, 1] as const).map((option) => {
          const mark = albumMark(shot, dresser, option);
          return <group key={`${dresser}:${option}`} position={[mark.x, 0.027, mark.z]} onClick={(event) => {
            if (event.delta >= 8 || !marks.current?.visible) return;
            event.stopPropagation();
            walkToAlbumMark(dresser, option);
          }}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.39, 24]} />
              <meshBasicMaterial color={dresser ? "#e0a2c7" : "#a8cfdb"} transparent opacity={0.32} depthWrite={false} />
            </mesh>
            <mesh position-y={0.002} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.26, 0.34, 24]} />
              <meshBasicMaterial color={dresser ? "#9b4778" : "#42788b"} />
            </mesh>
          </group>;
        })
      )}</group>
      {setup !== null && <group position={[shot.x, 0, shot.z - shot.side * 1.24]}>
        {shot.id === "garden" && <>
          <Flowers x={-1.32} color={setup === 0 ? "#d983ae" : "#ab92d3"} tall={setup === 0} />
          <Flowers x={1.32} color={setup === 0 ? "#d983ae" : "#ab92d3"} tall={false} />
        </>}
        {shot.id === "cafe" && <group position={[0, 0, 1.93]}>
          <RoundedBox args={[1.44, 0.1, 0.58]} radius={0.04} position={[0, 0.44, 0]}>
            <meshStandardMaterial color="#f0c2cf" />
          </RoundedBox>
          {[-0.48, 0.48].map((x) => <mesh key={x} position={[x, 0.23, 0]}>
            <boxGeometry args={[0.1, 0.45, 0.36]} />
            <meshStandardMaterial color="#bd8f77" />
          </mesh>)}
          {setup === 0
            ? <group position={[0, 0.505, 0]}><CafeCookies /></group>
            : <>
              <Toy name="Cup" position={[-0.4, 0.49, 0]} scale={0.83} />
              <Toy name="Cup" position={[0.4, 0.49, 0]} scale={0.83} />
              <Toy name="Flowers" position={[0, 0.5, 0]} scale={0.48} />
            </>}
        </group>}
        {shot.id === "lanterns" && <HangingLanterns lavender={setup === 1} />}
      </group>}
    </>
  );
}
