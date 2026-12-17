import { PIP_REPLY_SPOT } from "../../shared/village-scrapbook.mjs";
import { markVillageLandmark } from "../game/picnic-outing";
import { visitTime } from "../game/visit-clock";
import { useVisitsStore } from "../game/visits";
import { Suspense, useEffect, useMemo, useState } from "react";
import { RoundedBox, useTexture } from "@react-three/drei";
import { CanvasTexture, SRGBColorSpace } from "three";
import {
  CORNER_SITES, PROJECT_DOORS, otherPlayer, projectStand,
} from "../../shared/village-projects.mjs";
import { useAccounts } from "../game/accounts";
import { useVillageProjects, type Pastry, type Placement, type WindowDisplay, type Wrap } from "../game/village-projects";
import { useVillageMotion, canTapVillage } from "../game/village-motion";
import { useOutingUI } from "../game/picnic-outing";
import { SceneHtml } from "./SceneHtml";

const tones: Record<string, string> = {
  rose: "#d58ba2", mint: "#8ebba4", honey: "#ce9e71", amber: "#ffc971",
  lavender: "#a78adb", daisies: "#fff8e8", tulips: "#db829d",
};
const lightTones: Record<string, string> = { honey: "#ffd49b", rose: "#fdaed1", mint: "#acf2c7" };
const wrapTones = { rose: "#eba3bc", gingham: "#a9c9e2", lavender: "#c4ace6" };
const slotOffsets: Record<Placement, number> = { left: -1, middle: 0, right: 1 };

export function Label({ children, at }: { children: string; at: [number, number, number] }) {
  return <SceneHtml center position={at} zIndexRange={[3, 0]}>
    <span className="village-landmark">{children}</span>
  </SceneHtml>;
}

function Bench({ color }: { color: string }) {
  return <>
    <RoundedBox args={[1.16, 0.11, 0.43]} position={[0, 0.36, 0]} radius={0.05}>
      <meshStandardMaterial color={color} />
    </RoundedBox>
    {[0.53, 0.67].map((y) => <RoundedBox key={y} args={[1.16, 0.12, 0.11]} position={[0, y, -0.19]} radius={0.035}>
      <meshStandardMaterial color={color} />
    </RoundedBox>)}
    {[-0.47, 0.47].map((x) => <group key={x} position={[x, 0, 0]}>
      <mesh position={[0, 0.36, -0.19]}>
        <boxGeometry args={[0.083, 0.72, 0.085]} />
        <meshStandardMaterial color="#956b5b" />
      </mesh>
      <mesh position={[0, 0.16, 0.15]}>
        <boxGeometry args={[0.083, 0.32, 0.085]} />
        <meshStandardMaterial color="#956b5b" />
      </mesh>
    </group>)}
  </>;
}

function FlowerPot({ color, variety }: { color: string; variety: string }) {
  return <>
    <mesh position={[0, 0.13, 0]}>
      <cylinderGeometry args={[0.22, 0.16, 0.26, 14]} />
      <meshStandardMaterial color="#dcab93" />
    </mesh>
    {[-0.13, 0, 0.13].map((x, i) => {
      const y = variety === "lavender" ? [0.54, 0.68, 0.58][i] : [0.45, 0.59, 0.49][i];
      return <group key={x} position={[x, y, (i - 1) * 0.055]}>
        <mesh position={[0, (0.22 - y) / 2, 0]}>
          <cylinderGeometry args={[0.013, 0.02, y - 0.22, 6]} />
          <meshStandardMaterial color="#72964f" />
        </mesh>
        <mesh scale={variety === "lavender" ? [0.061, 0.13, 0.065] : [0.105, 0.09, 0.095]}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
        {variety === "daisies" && <mesh position={[0, 0.02, 0.084]}>
          <sphereGeometry args={[0.041, 8, 8]} />
          <meshStandardMaterial color="#e7b75c" />
        </mesh>}
      </group>;
    })}
  </>;
}

export function Lantern({ color, glowing = true, castsLight = false }: { color: string; glowing?: boolean; castsLight?: boolean }) {
  return <>
    <mesh position={[0, 0.45, 0]}>
      <cylinderGeometry args={[0.044, 0.07, 0.9, 8]} />
      <meshStandardMaterial color="#927361" />
    </mesh>
    <RoundedBox args={[0.24, 0.36, 0.24]} position={[0, 1.02, 0]} radius={0.055}>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={glowing ? 1.15 : 0} />
    </RoundedBox>
    {glowing && castsLight && <>
      <pointLight color={color} position={[0, 0.95, 0.12]} intensity={2.1} distance={3.15} decay={2} />
      <mesh position={[0, 0.008, 0.04]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.84, 28]} />
        <meshBasicMaterial color={color} transparent opacity={0.09} depthWrite={false} />
      </mesh>
    </>}
    <mesh position={[0, 1.25, 0]} rotation={[0, Math.PI / 4, 0]}>
      <coneGeometry args={[0.2, 0.16, 4]} />
      <meshStandardMaterial color="#90665c" />
    </mesh>
  </>;
}

function PicnicPrint({ image }: { image: string }) {
  const map = useTexture(image);
  useEffect(() => {
    map.colorSpace = SRGBColorSpace;
    map.needsUpdate = true;
  }, [map]);
  return <mesh position={[0, 0, 0.052]}>
    <planeGeometry args={[0.73, 0.52]} />
    <meshBasicMaterial map={map} toneMapped={false} />
  </mesh>;
}

export function TogetherCornerSet({ dusk }: { dusk: boolean }) {
  const corner = useVillageProjects((s) => s.view?.corner);
  const memory = useVillageProjects((s) => s.view?.pinnedMemory);
  if (!corner?.site) return null;
  const { x, z } = CORNER_SITES[corner.site];
  const { bench, flowers, lantern } = corner.items;
  return <group position={[x, 0, z]} onClick={(event) => {
    if (markVillageLandmark({ x, z: z + 1 }, event.delta)) { event.stopPropagation(); return; }
    if (!canTapVillage(event.delta) || useOutingUI.getState().placing) return;
    const ui = useVillageProjects.getState();
    if (ui.active && ui.active !== "corner") return;
    const role = useAccounts.getState().session?.profile.role ?? "host";
    if (!useVillageMotion.getState().walkTo(projectStand({ x, z: z + 1 }, role))) return;
    event.stopPropagation();
    ui.open("corner");
  }}>
    <mesh position={[0, -0.005, 0.16]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.56, 0.89, 1]}>
      <circleGeometry args={[1, 32]} />
      <meshStandardMaterial color="#e9d5c1" />
    </mesh>
    {bench && <group position={[slotOffsets[bench.position] * 0.81, 0, 0]}>
      <Bench color={tones[bench.value]} />
      <BenchVisitor />
    </group>}
    {flowers && <group position={[slotOffsets[flowers.position] * 1.16, 0, 0.48]}><FlowerPot color={tones[flowers.value]} variety={flowers.value} /></group>}
    {lantern && <group position={[slotOffsets[lantern.position] * 1.12, 0, -0.23]}><Lantern color={tones[lantern.value]} glowing={dusk} castsLight /></group>}
    {corner.image && <group position={[slotOffsets[corner.photoPosition ?? "middle"] * 0.96, 1.34, 0.23]}
      rotation={[0.08, -slotOffsets[corner.photoPosition ?? "middle"] * 0.19, 0]}>
      <group scale={1.22}>
        <mesh position={[0, -0.43, -0.04]}>
          <boxGeometry args={[0.08, 1.45, 0.08]} />
          <meshStandardMaterial color="#a8765a" />
        </mesh>
        <RoundedBox args={[0.87, 0.65, 0.095]} radius={0.035}>
          <meshStandardMaterial color="#fff0d5" />
        </RoundedBox>
        <Suspense fallback={null}><PicnicPrint image={corner.image} /></Suspense>
      </group>
    </group>}
    {memory && <group position={[corner.image ? 0.99 : 0, 0, -0.69]}>
      <RoundedBox args={[0.87, 0.79, 0.1]} radius={0.045} position={[0, 1.26, 0]}>
        <meshStandardMaterial color="#f0ca97" />
      </RoundedBox>
      <mesh position={[0, 0.43, -0.035]}><boxGeometry args={[0.075, 0.86, 0.075]} /><meshStandardMaterial color="#a8765a" /></mesh>
      {memory.image && <group position={[0, 1.29, 0.008]}>
        <Suspense fallback={null}><PicnicPrint image={memory.image} /></Suspense>
      </group>}
      <group position={[0, memory.image ? 0.31 : 0.77, 0.035]} scale={0.42}>
        <HandwrittenSign message={memory.title} small={false} />
      </group>
      <Label at={[0, 1.72, 0.12]}>Pinned memory</Label>
    </group>}
    <Label at={[0, 1.93, 0]}>Together Corner</Label>
  </group>;
}

export function PipGardenReply() {
  const nearby = useVillageMotion((s) => Math.hypot(s.position.x - PIP_REPLY_SPOT.x, s.position.z - PIP_REPLY_SPOT.z) < 2.3);
  const [reading, setReading] = useState(false);
  useEffect(() => { if (!nearby) setReading(false); }, [nearby]);
  return <group position={[PIP_REPLY_SPOT.x + 0.22, 0, PIP_REPLY_SPOT.z + 0.58]} rotation={[0, -0.14, 0]}>
    <Bench color="#b8c59c" />
    <RoundedBox args={[0.32, 0.028, 0.23]} position={[-0.17, 0.435, 0.044]} radius={0.013} rotation={[0, 0.16, 0]}>
      <meshStandardMaterial color="#fff2d7" />
    </RoundedBox>
    {[0, 1, 2].map((line) => <mesh key={line} position={[-0.17, 0.454, 0.022 + line * 0.032]}>
      <boxGeometry args={[line === 2 ? 0.097 : 0.17, 0.003, 0.007]} />
      <meshStandardMaterial color="#b18787" />
    </mesh>)}
    <group position={[0.47, 0, 0.24]} scale={0.69}>
      <FlowerPot color="#f0c279" variety="daisies" />
    </group>
    {nearby && <SceneHtml center position={[0, 1.14, 0.15]} zIndexRange={[5, 1]}>
      <div className="pip-garden-note">
        <button type="button" aria-expanded={reading} onClick={() => setReading(!reading)}>
          {reading ? "Close Pip’s note" : "Read Pip’s note"}
        </button>
        {reading && <p>Thank you for leaving me a picnic treat. I grew you a flower for your next visit. ♡ Pip</p>}
      </div>
    </SceneHtml>}
  </group>;
}

function ParcelBox({ wrap }: { wrap: Wrap }) {
  return <>
    <RoundedBox args={[0.43, 0.23, 0.34]} position={[0, 0.12, 0]} radius={0.04}>
      <meshStandardMaterial color={wrapTones[wrap]} />
    </RoundedBox>
    <mesh position={[0, 0.123, 0]}>
      <boxGeometry args={[0.075, 0.24, 0.35]} />
      <meshStandardMaterial color="#fff1d8" />
    </mesh>
    {[-0.075, 0.075].map((x) => <mesh key={x} position={[x, 0.265, 0]} rotation={[0, 0, x > 0 ? 0.36 : -0.36]}>
      <torusGeometry args={[0.065, 0.017, 6, 12]} />
      <meshStandardMaterial color="#fff1d8" />
    </mesh>)}
  </>;
}

export function DoorstepParcels() {
  const role = useAccounts((s) => s.session?.profile.role);
  const mailbox = useVillageProjects((s) => s.view?.mailbox);
  if (!role || !mailbox) return null;
  return <>
    <group position={[PROJECT_DOORS.guest.x - 1.55, 0, PROJECT_DOORS.guest.z - 0.47]}>
      <RoundedBox args={[1.18, 0.94, 0.72]} position={[0, 0.47, 0]} radius={0.13}>
        <meshStandardMaterial color="#f1dbec" />
      </RoundedBox>
      <mesh position={[0, 1.12, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.97, 0.64, 4]} />
        <meshStandardMaterial color="#c985a9" />
      </mesh>
      <RoundedBox args={[0.49, 0.61, 0.05]} position={[0, 0.31, 0.38]} radius={0.07}>
        <meshStandardMaterial color="#bb93c7" />
      </RoundedBox>
      <Label at={[0, 1.58, 0]}>Melody’s doorstep</Label>
    </group>
    {[role, otherPlayer(role)].map((seat) => {
      const own = seat === role;
      const parcel = own && mailbox.inbox;
      if (!parcel && (own || mailbox.outgoing !== "delivered")) return null;
      const point = PROJECT_DOORS[seat];
      return <group key={seat} position={[point.x - 0.24, 0, point.z - 0.31]} onClick={(event) => {
        if (!own || !canTapVillage(event.delta) || useOutingUI.getState().placing) return;
        if (!useVillageMotion.getState().walkTo(point)) return;
        event.stopPropagation();
        useVillageProjects.getState().open("mail");
      }}>
        <ParcelBox wrap={(parcel && parcel.wrap) || mailbox.outgoingWrap || "rose"} />
        {own && <Label at={[0, 0.57, 0]}>Parcel for you</Label>}
      </group>;
    })}
  </>;
}

export function DisplayPastry({ pastry, scale = 1 }: { pastry: Pastry; scale?: number }) {
  return <group scale={scale}>
    <mesh position={[0, 0.034, 0]}>
      <cylinderGeometry args={[0.24, 0.2, 0.068, 20]} />
      <meshStandardMaterial color="#f5d9b2" />
    </mesh>
    <mesh position={[0, 0.115, 0]}>
      <cylinderGeometry args={[0.18, 0.205, pastry === "bun" ? 0.14 : 0.083, 24]} />
      <meshStandardMaterial color={pastry === "tart" ? "#ffe393" : pastry === "cookie" ? "#c4845e" : "#d99c58"} />
    </mesh>
    {[-0.09, 0, 0.09].map((x, i) => <mesh key={x} position={[x, pastry === "bun" ? 0.189 : 0.157, i === 1 ? 0.055 : -0.035]}>
      <sphereGeometry args={[0.027, 8, 8]} />
      <meshStandardMaterial color={pastry === "cookie" ? "#ad527c" : "#fff0c8"} />
    </mesh>)}
  </group>;
}

export function HandwrittenSign({ message, small }: { message: string; small: boolean }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 448;
    canvas.height = 112;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "#fff1ce";
    context.fillRect(0, 0, 448, 112);
    context.strokeStyle = "#be8974";
    context.lineWidth = 6;
    context.strokeRect(6, 6, 436, 100);
    context.fillStyle = "#704438";
    context.font = "italic bold 52px Georgia";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(message, 224, 57, 405);
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, [message]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture && <mesh position={[0, small ? 0.73 : 0.91, 0.29]}>
    <planeGeometry args={[small ? 2.24 : 2.04, small ? 0.46 : 0.45]} />
    <meshBasicMaterial map={texture} toneMapped={false} />
  </mesh>;
}

function DisplayContents({ display, small = false }: { display: WindowDisplay; small?: boolean }) {
  const color = lightTones[display.light ?? "honey"];
  return <group scale={small ? 0.58 : 1}>
    <RoundedBox args={[2.54, 0.125, 0.66]} radius={0.025}>
      <meshStandardMaterial color="#dea38e" />
    </RoundedBox>
    {display.pastries.map((pastry, i) => <group key={i} position={[(i - 1) * 0.78, 0.063, 0.035]}>
      <mesh position={[0, 0.055, 0]}>
        <cylinderGeometry args={[0.27, 0.19, 0.11, 14]} />
        <meshStandardMaterial color="#fff5e2" />
      </mesh>
      {pastry && <group position={[0, 0.11, 0]}><DisplayPastry pastry={pastry} /></group>}
    </group>)}
    {[-1.13, -0.57, 0, 0.57, 1.13].map((x) => <mesh key={x} position={[x, small ? 1.04 : 0.68, -0.12]}>
      <sphereGeometry args={[0.062, 8, 8]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={display.light ? 0.8 : 0.04} />
    </mesh>)}
    {display.sign && <HandwrittenSign message={display.sign} small={small} />}
  </group>;
}

export function GlowingCafeWindow() {
  const display = useVillageProjects((s) => s.view?.window.display);
  if (!display) return null;
  const color = lightTones[display.light ?? "honey"];
  return <group position={[1.04, 1.49, 1.74]}>
    <RoundedBox args={[1.94, 1.14, 0.18]} radius={0.09}>
      <meshStandardMaterial color="#fff0cf" />
    </RoundedBox>
    <RoundedBox args={[1.79, 1.01, 0.17]} position={[0, 0, 0.075]} radius={0.05}>
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.34} />
    </RoundedBox>
    <group position={[0, -0.43, 0.2]}><DisplayContents display={display} small /></group>
    <mesh position={[0, 0, 0.46]}>
      <planeGeometry args={[1.7, 0.94]} />
      <meshBasicMaterial color="#fff9ed" transparent opacity={0.11} depthWrite={false} />
    </mesh>
  </group>;
}

export function CafeWindowWorkshop() {
  const window = useVillageProjects((s) => s.view?.window);
  const display = window?.draft ?? window?.display;
  return <group position={[7, 0, -6]}>
    <RoundedBox args={[4.2, 0.14, 3.15]} position={[0, 0, 0]} radius={0.05}>
      <meshStandardMaterial color="#eac8ab" />
    </RoundedBox>
    <RoundedBox args={[4.2, 2.54, 0.14]} position={[0, 1.29, -1.5]} radius={0.045}>
      <meshStandardMaterial color="#f8e2dd" />
    </RoundedBox>
    <RoundedBox args={[0.14, 2.54, 3.14]} position={[-2.03, 1.29, 0]} radius={0.045}>
      <meshStandardMaterial color="#f5d6d6" />
    </RoundedBox>
    <RoundedBox args={[3, 0.9, 0.74]} position={[0, 0.47, 0.1]} radius={0.08}>
      <meshStandardMaterial color="#c99881" />
    </RoundedBox>
    <RoundedBox args={[2.82, 1.36, 0.08]} position={[0, 1.45, -0.27]} radius={0.07}>
      <meshStandardMaterial color="#ffe1b0" emissive="#ffd398" emissiveIntensity={0.2} />
    </RoundedBox>
    <group position={[0, 0.97, 0.19]}>
      <DisplayContents display={display ?? { number: 0, baker: "host", pastries: [null, null, null], light: null, sign: "" }} />
    </group>
    <Label at={[0, 2.27, -0.55]}>Café window workshop</Label>
  </group>;
}

const visitorCoats: Record<string, string> = {
  Hazel: "#e7bfba", Clover: "#e6c7e5", Rue: "#d4bedf",
  Juniper: "#bfd6b1", Fern: "#d8bbab", Maple: "#efc39e",
};

export function MarketGuest({ guest, position = [1.65, 0, 0.17], seated = false }: { guest: string; position?: [number, number, number]; seated?: boolean }) {
  const coat = visitorCoats[guest] ?? "#e7bfba";
  return <group position={position} rotation={[0, -0.37, 0]} scale={seated ? [0.93, 0.81, 0.93] : 1}>
    <mesh position={[0, 0.31, 0]} scale={[0.24, 0.28, 0.22]}>
      <sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#f3e7cf" />
    </mesh>
    <mesh position={[0, 0.66, 0]} scale={[0.27, 0.25, 0.22]}>
      <sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color={coat} />
    </mesh>
    {[-0.13, 0.13].map((x) => <group key={x}>
      <mesh position={[x, 0.92, -0.04]} rotation={[0, 0, -x * 2]} scale={[0.085, guest === "Clover" ? 0.19 : 0.105, 0.08]}>
        <sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color={coat} />
      </mesh>
      <mesh position={[x * 0.6, 0.67, 0.203]}>
        <sphereGeometry args={[0.025, 10, 8]} /><meshStandardMaterial color="#674e58" />
      </mesh>
    </group>)}
    <mesh position={[0, 0.61, 0.219]}>
      <sphereGeometry args={[0.026, 8, 8]} /><meshStandardMaterial color="#c9828d" />
    </mesh>
  </group>;
}

export function MarketVisitorDisplay() {
  const order = useVillageProjects((s) => s.view?.market.order);
  if (!order) return null;
  return <>
    <MarketGuest guest={order.visitor} />
    <Label at={[0, 1.54, 0.15]}>{order.basket ? `${order.visitor}’s order is ready` : `${order.visitor} is ordering`}</Label>
    {order.basket && <group position={[0, 0.99, 0.12]}>
      <DisplayPastry pastry={order.basket.food} scale={0.8} />
      <mesh position={[0.3, 0.13, 0]}>
        <cylinderGeometry args={[0.085, 0.063, 0.23, 12]} />
        <meshStandardMaterial color={order.basket.drink === "tea" ? "#b1c69a" : order.basket.drink === "cocoa" ? "#b47b66" : "#ffd783"} />
      </mesh>
    </group>}
  </>;
}


function useVisitorMoment() {
  const offset = useVisitsStore((s) => s.clockOffset);
  const [time, setTime] = useState(visitTime);
  useEffect(() => {
    const timer = window.setInterval(() => setTime(visitTime()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return Math.floor((time + offset) / 7000) % 3;
}

function BenchVisitor() {
  const time = useVisitorMoment();
  if (time === 2) return null;
  return <>
    <MarketGuest guest="Fern" position={[time ? 0.27 : 0.84, time ? 0.41 : 0, time ? 0.03 : 0.53]} seated={time === 1} />
    <Label at={[0.37, 1.48, 0.3]}>{time ? "Fern is resting on your bench" : "Fern stops to admire your corner"}</Label>
  </>;
}

export function WindowVisitor() {
  const sign = useVillageProjects((s) => s.view?.window.display?.sign);
  const time = useVisitorMoment();
  if (!sign || time === 2) return null;
  return <group position={[8.46, 0, -3.44]}>
    <MarketGuest guest="Clover" position={[time ? 0 : 0.46, 0, time ? -0.08 : 0.42]} />
    <Label at={[0, 1.24, 0.23]}>{time ? `Clover reads “${sign}”` : "Clover stops at the café window"}</Label>
  </group>;
}
