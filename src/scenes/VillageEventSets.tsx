import { useRef } from "react";
import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import {
  CROPS, EVENT_PLACES, FESTIVALS, festivalPhotoPlace, gardenRecipeName, PLANTING_BEDS, routeObstacle,
} from "../../shared/village-events.mjs";
import { useVillageProjects, type Seat } from "../game/village-projects";
import { useVisitsStore } from "../game/visits";
import { visitTime } from "../game/visit-clock";
import { DisplayPastry, HandwrittenSign, Label, Lantern, MarketGuest } from "./VillageProjectSets";
import { useReducedMotion } from "./Kitty";

const lampColors = { honey: "#ffd49b", rose: "#fdaed1", mint: "#acf2c7" };

export function VillageEventLandmarks() {
  const f = useVillageProjects((s) => s.view?.festival);
  const garden = useVillageProjects((s) => s.view?.harvest);
  const route = useVillageProjects((s) => s.view?.route);
  const puddle = routeObstacle(route);
  const theme = f && FESTIVALS[f.theme];
  const cornerPhoto = f?.photoSite && f.stage === "photo" ? festivalPhotoPlace(f) : null;
  const guest = f?.stage === "order" && theme ? theme.guests[f.served] : null;
  return <>
    {f && theme && f.decor && <group position={[EVENT_PLACES.lights.x, 0, EVENT_PLACES.lights.z - 0.82]}>
      {[-1.18, 1.18].map((x) => <group key={x} position={[x, 0, 0]}><Lantern color={lampColors[f.decor!.light]} /></group>)}
      <mesh position={[0, 0.42, 0.22]}><boxGeometry args={[0.076, 0.84, 0.08]} /><meshStandardMaterial color="#9b715c" /></mesh>
      <RoundedBox args={[2.24, 0.52, 0.08]} radius={0.06} position={[0, 0.91, 0.25]}>
        <meshStandardMaterial color={f.decor.style === "ribbon" ? theme.color : "#655769"} />
      </RoundedBox>
      <HandwrittenSign small={false} message={f.decor.sign} />
      {f.decor.style === "ribbon" && [-0.8, 0.8].map(x => <mesh key={x} position={[x, 1.23, 0.27]} rotation={[0, 0, x * 0.35]}>
        <boxGeometry args={[0.19, 0.23, 0.035]} /><meshStandardMaterial color={theme.color} />
      </mesh>)}
    </group>}
    {cornerPhoto && f?.decor && <group position={[cornerPhoto.x, 0, cornerPhoto.z - 1.43]}>
      {[-1.19, 1.19].map(x => <group key={x} position={[x, 0, 0]}><Lantern color={lampColors[f.decor!.light]} /></group>)}
      <group position={[0, 0.19, 0.03]}><HandwrittenSign message={f.decor.sign} small={false} /></group>
    </group>}
    {f && theme && (f.menu || f.decor) && f.stage !== "done" && <group position={[EVENT_PLACES.stall.x, 0, EVENT_PLACES.stall.z - 0.83]}>
      <RoundedBox args={[1.93, 0.18, 0.62]} radius={0.06} position={[0, 0.68, 0]}>
        <meshStandardMaterial color="#f5dfbd" />
      </RoundedBox>
      <RoundedBox args={[1.66, 0.58, 0.51]} radius={0.055} position={[0, 0.33, 0]}>
        <meshStandardMaterial color={theme.color} />
      </RoundedBox>
      {f.menu && <group position={[-0.49, 0.79, -0.03]}>
        <FestivalPastry pastry={f.menu.food} scale={0.74} />
        <mesh position={[0.55, 0.09, 0]}><cylinderGeometry args={[0.083, 0.067, 0.18, 16]} />
          <meshStandardMaterial color={f.menu.drink === "tea" ? "#aac883" : f.menu.drink === "cocoa" ? "#bb9076" : "#f5d981"} /></mesh>
      </group>}
      {guest && <MarketGuest guest={guest.name} position={[0.89, 0, 0.19]} />}
      <Label at={[0, 1.35, 0]}>{guest ? `${guest.name} is at the festival stall` : "Festival stall"}</Label>
    </group>}
    {garden?.plan && (["shade", "sun"] as const).map((bed, i) => <group key={bed} position={[i ? 7.08 : 4.94, 0, 4.68]}>
      {!i && <mesh position={[0, 0.74, -0.1]} rotation={[0.23, 0, 0]}>
        <boxGeometry args={[0.99, 0.035, 0.61]} /><meshStandardMaterial color="#b3c4a6" />
      </mesh>}
      <Label at={[0, i ? 0.62 : 0.92, 0.15]}>{PLANTING_BEDS[bed]}</Label>
    </group>)}
    {garden?.crops.berries && <CropBed kind="berries" choice={garden.crops.berries} />}
    {garden?.crops.herbs && <CropBed kind="herbs" choice={garden.crops.herbs} />}
    {puddle && <group position={[puddle.x, 0.008, puddle.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[puddle.w * 0.56, puddle.d * 0.53, 1]}>
        <circleGeometry args={[1, 32]} /><meshStandardMaterial color="#98bdd1" roughness={0.36} />
      </mesh>
      {[-0.61, 0.61].map((x) => <mesh key={x} position={[x, 0.19, 0.48]}>
        <cylinderGeometry args={[0.055, 0.075, 0.38, 10]} /><meshStandardMaterial color="#ac8a79" />
      </mesh>)}
      <mesh position={[0, 0.32, 0.48]}><boxGeometry args={[1.42, 0.105, 0.065]} /><meshStandardMaterial color="#daa9a1" /></mesh>
      <Label at={[0, 0.58, 0.48]}>Puddle · lane closed</Label>
    </group>}
  </>;
}

function FestivalPastry({ pastry, scale }: { pastry: string; scale: number }) {
  if (pastry !== "blossom") return <DisplayPastry pastry={pastry as "tart" | "cookie" | "bun"} scale={scale} />;
  return <group scale={scale}>
    {Array.from({ length: 6 }, (_, i) => <mesh key={i}
      position={[Math.cos(i * Math.PI / 3) * 0.105, 0.052, Math.sin(i * Math.PI / 3) * 0.105]} scale={[1, 0.4, 1]}>
      <sphereGeometry args={[0.085, 12, 8]} /><meshStandardMaterial color="#e6b97e" />
    </mesh>)}
    <mesh position={[0, 0.077, 0]}><cylinderGeometry args={[0.081, 0.081, 0.025, 18]} />
      <meshStandardMaterial color="#f5d86e" /></mesh>
  </group>;
}

function CropBed({ kind, choice }: { kind: "berries" | "herbs"; choice: string }) {
  const harvest = useVillageProjects((s) => s.view?.harvest);
  const fruit = useRef<Group>(null);
  const clockOffset = useVisitsStore((s) => s.clockOffset);
  const reader = harvest?.plan?.reader;
  const role = reader ? reader === "host" ? "guest" : "host"
    : kind === "berries" ? harvest?.berriesBy : harvest?.berriesBy === "host" ? "guest" : "host";
  const ripeAt = role && harvest?.ripeAt[role];
  useFrame(() => {
    if (fruit.current) fruit.current.visible = !!ripeAt && visitTime() + clockOffset >= ripeAt;
  });
  if (!harvest || !role) return null;
  const produce = choice === "blueberry" ? "#847ab4" : choice === "strawberry" ? "#e48095" : choice === "chamomile" ? "#f4de89" : "#91b967";
  const x = harvest.plan ? harvest.plan.bed === "shade" ? 4.94 : 7.08 : kind === "berries" ? 4.94 : 7.08;
  const label = (CROPS[kind] as Record<string, string>)[choice];
  return <group position={[x, 0, 4.68]}>
    <RoundedBox args={[0.93, 0.22, 0.52]} radius={0.09} position={[0, 0.12, 0]}>
      <meshStandardMaterial color={harvest.watered[role] ? "#937d69" : "#bc997e"} />
    </RoundedBox>
    {[-0.27, 0, 0.27].map((px, i) => <group key={px} position={[px, 0.25 + i % 2 * 0.045, 0]}>
      <mesh rotation={[0, 0, px]} scale={[0.065, 0.13, 0.065]}>
        <sphereGeometry args={[1, 10, 7]} /><meshStandardMaterial color="#759c68" />
      </mesh>
    </group>)}
    {!harvest.harvested[role] && <group ref={fruit} visible={false}>
      {[-0.27, 0, 0.27].map((px, i) => <mesh key={px} position={[px + 0.04, 0.37 + i % 2 * 0.045, 0.021]}>
        <sphereGeometry args={[0.066, 9, 7]} /><meshStandardMaterial color={produce} />
      </mesh>)}
    </group>}
    {(!harvest.plan || harvest.watered[role]) && <Label at={[0, 0.46, 0.28]}>{harvest.harvested[role] ? `${label} picked` : label}</Label>}
  </group>;
}

export function HarvestPicnicFood() {
  const h = useVillageProjects((s) => s.view?.harvest);
  if (!h || (!h.served.host && !h.served.guest)) return null;
  const herbsBy = h.berriesBy === "host" ? "guest" : "host";
  const berries = h.crops.berries === "blueberry" ? "#7973b1" : "#df758f";
  const herb = h.crops.herbs === "chamomile" ? "#edc87a" : h.crops.herbs === "mint" ? "#9fb875" : "#c99161";
  const cake = h.recipes.berries === "shortcake" || h.recipes.berries === "topping";
  const cold = h.recipes.herbs === "iced";
  return <group position={[0, 0.635, -0.34]}>
    {h.served[h.berriesBy] && <group position={[-0.63, 0, 0]}>
      <mesh position={[0, 0.027, 0]}><cylinderGeometry args={[0.28, 0.28, 0.05, 24]} /><meshStandardMaterial color="#fff4e1" /></mesh>
      {[0.082, 0.135, 0.188].slice(0, cake ? 3 : h.crops.berries ? 2 : 1).map((y, i) =>
        <mesh key={y} position={[0, y, 0]}><cylinderGeometry args={[0.21, 0.21, 0.053, 24]} /><meshStandardMaterial color={i === 1 ? berries : i === 2 ? "#fff4dc" : "#dfac75"} /></mesh>)}
      {h.crops.berries && [-0.098, 0.098].map(x => <mesh key={x} position={[x, cake ? 0.23 : 0.177, 0.03]}><sphereGeometry args={[0.042, 12, 8]} /><meshStandardMaterial color={berries} /></mesh>)}
      <Label at={[0, 0.42, 0]}>{gardenRecipeName(h, "berries")}</Label>
    </group>}
    {h.served[herbsBy] && <group position={[0.56, 0, 0]}>
      {[-0.17, 0.17].map(x => <group key={x} position={[x, 0, 0]}>
        <mesh position={[0, cold ? 0.12 : 0.082, 0]}><cylinderGeometry args={[0.092, 0.068, cold ? 0.24 : 0.16, 18]} /><meshStandardMaterial color={cold ? herb : "#e8adbb"} /></mesh>
        <mesh position={[0, cold ? 0.241 : 0.163, 0]}><cylinderGeometry args={[0.075, 0.075, 0.007, 18]} /><meshStandardMaterial color={herb} /></mesh>
        {cold && <RoundedBox args={[0.066, 0.05, 0.058]} radius={0.012} position={[0.024, 0.246, -0.015]}><meshStandardMaterial color="#dcecf1" /></RoundedBox>}
      </group>)}
      <Label at={[0, 0.42, 0]}>{gardenRecipeName(h, "herbs")}</Label>
    </group>}
  </group>;
}

export function FestivalPicnicTray() {
  const festival = useVillageProjects((s) => s.view?.festival);
  if (!festival?.menu || (festival.stage !== "toast" && festival.stage !== "photo")) return null;
  const color = festival.menu.drink === "tea" ? "#a7bb71" : festival.menu.drink === "cocoa" ? "#af7a61" : "#efd57d";
  return <group position={[0, 0.635, 0.2]}>
    <group position={[0, 0, -0.23]}><FestivalPastry pastry={festival.menu.food} scale={0.8} /></group>
    {[-0.55, 0.55].map(x => <group key={x} position={[x, 0.105, 0]}>
      <mesh><cylinderGeometry args={[0.093, 0.068, 0.19, 18]} /><meshStandardMaterial color="#eed5df" /></mesh>
      <mesh position={[0, 0.095, 0]}><cylinderGeometry args={[0.08, 0.08, 0.008, 16]} /><meshStandardMaterial color={color} /></mesh>
    </group>)}
  </group>;
}

export function VillageEventProp({ role }: { role: Seat }) {
  const event = useVillageProjects((s) => s.view?.eventWork?.[role]);
  const carrier = useVillageProjects((s) => {
    const route = s.view?.route;
    return !!route && role !== route.guide && (route.stage === "carry" || (route.stage === "unpack" && !route.unpacked[role]));
  });
  const reduced = useReducedMotion();
  const prop = useRef<Group>(null);
  const kind = carrier ? "basket" : event?.kind;
  useFrame(() => {
    if (!prop.current) return;
    const now = visitTime() + useVisitsStore.getState().clockOffset;
    const age = event ? now - event.at : Infinity;
    prop.current.visible = carrier || (age >= 0 && age < 8500);
    const lifted = kind === "cup" && !reduced ? Math.sin(Math.min(1, Math.max(0, age / 1800)) * Math.PI) * 0.21 : 0;
    prop.current.position.y = 0.72 + lifted + (reduced ? 0 : Math.sin(now / 170) * 0.022);
  });
  if (!kind) return null;
  return <group ref={prop} position={[0, 0.72, 0.47]} visible={false}>
    {kind === "lantern" ? <RoundedBox args={[0.22, 0.28, 0.22]} radius={0.04}>
      <meshStandardMaterial color="#ffd29d" emissive="#f5a54e" emissiveIntensity={0.55} />
    </RoundedBox> : kind === "water" ? <>
      <mesh><cylinderGeometry args={[0.13, 0.11, 0.19, 14]} /><meshStandardMaterial color="#8bc8c5" /></mesh>
      <mesh position={[0.15, 0.07, 0]} rotation={[0, 0, -0.9]}><cylinderGeometry args={[0.033, 0.043, 0.22, 10]} /><meshStandardMaterial color="#8bc8c5" /></mesh>
    </> : kind === "cup" ? <>
      <mesh position={[0, 0.086, 0]}><cylinderGeometry args={[0.094, 0.069, 0.17, 18]} /><meshStandardMaterial color="#f0cada" /></mesh>
      <mesh position={[0, 0.172, 0]}><cylinderGeometry args={[0.079, 0.079, 0.008, 16]} /><meshStandardMaterial color="#bdd18c" /></mesh>
    </> : kind === "basket" ? <>
      <RoundedBox args={[0.37, 0.17, 0.28]} radius={0.045}><meshStandardMaterial color="#bd8a68" /></RoundedBox>
      <mesh position={[0, 0.1, 0.009]}><torusGeometry args={[0.128, 0.027, 8, 18, Math.PI]} /><meshStandardMaterial color="#a47b65" /></mesh>
    </> : <>
      <RoundedBox args={[0.49, 0.055, 0.31]} radius={0.023}><meshStandardMaterial color="#ac758b" /></RoundedBox>
      {[-0.125, 0.125].map(x => <group key={x} position={[x, 0.028, 0]}><DisplayPastry pastry="tart" scale={0.44} /></group>)}
    </>}
  </group>;
}
