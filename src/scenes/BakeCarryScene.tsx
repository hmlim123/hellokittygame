import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useShallow } from "zustand/react/shallow";
import { Group, MathUtils, Shape, Vector3 } from "three";
import { CAFE_MENU_RECIPES } from "../../shared/cafe-menu.mjs";
import { banquetAtTable, CAFE_AWNING, isBakeActive, ovenBaker, ovenHeat, routeStop, trayDecorator } from "../../shared/bake-carry.mjs";
import { atVillageBakingSpot, useVillageMotion, walkToCafeOven, walkToPicnicChair } from "../game/village-motion";
import { useVisitsStore } from "../game/visits";
import { ICING_COLORS, WORK_HANDOFF_MS } from "../game/village-work";
import { visitTime } from "../game/visit-clock";
import { SceneHtml as Html } from "./SceneHtml";
import { CookieCrumbs, PicnicTea } from "./PicnicTea";
import { sharedTrayGrips } from "./shared-tray-grips";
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

function Cookie({ kind = "Heart", at = [0, 0, 0], icing, cocoa, iced = true, icingAt = 0 }: {
  kind?: CookieKind; at?: [number, number, number]; icing?: string; cocoa?: boolean; iced?: boolean; icingAt?: number;
}) {
  const glaze = useRef<Group>(null);
  const reduced = useReducedMotion();
  useFrame(() => {
    if (!glaze.current || !icingAt) return;
    const elapsed = visitTime() + useVisitsStore.getState().clockOffset - icingAt;
    const progress = reduced ? 1 : MathUtils.smoothstep(elapsed, 100, 850);
    glaze.current.scale.setScalar(Math.max(0.01, progress));
  });
  return <group position={at}>
    <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <extrudeGeometry args={[cookieShapes[kind], pastryDepth]} />
      <meshStandardMaterial color={cocoa ? "#8f563d" : "#bf8152"} roughness={0.83} />
    </mesh>
    {iced && <group ref={glaze} position={[0, 0.050, 0]}>
    <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[0.85, 0.85, 1]}>
      <extrudeGeometry args={[cookieShapes[kind], icingDepth]} />
      <meshStandardMaterial color={icing || cookieColors[kind]} roughness={0.64} />
    </mesh>
    <mesh position={[0.028, 0.007, -0.023]}>
      <sphereGeometry args={[0.014, 8, 6]} />
      <meshStandardMaterial color="#fff2d3" />
    </mesh>
    </group>}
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

type Dessert = {
  shape?: CookieKind; icing?: string; cocoa?: boolean; sundae?: boolean;
  crumbled?: boolean; iced?: boolean; icingAt?: number; garnishAt?: number;
};

function BatchCrumbs({ icing, cocoa }: Dessert) {
  const dough = cocoa ? "#8f563d" : "#bf8152";
  return <CookieCrumbs icing={icing ?? dough} dough={dough} />;
}

function Sundae({ eaten, garnishAt = 0, ...dessert }: Dessert & { eaten?: boolean }) {
  const topping = useRef<Group>(null);
  const reduced = useReducedMotion();
  useFrame(() => {
    if (!topping.current) return;
    const elapsed = garnishAt ? visitTime() + useVisitsStore.getState().clockOffset - garnishAt : Infinity;
    const progress = reduced ? 1 : MathUtils.smoothstep(elapsed, 120, 870);
    topping.current.position.y = 0.28 + (1 - progress) * 0.51;
    topping.current.rotation.y = (1 - progress) * 1.3;
    topping.current.scale.setScalar(0.72 * (0.4 + 0.6 * progress));
  });
  return <group scale={0.78}>
    <mesh position={[0, 0.10, 0]}>
      <cylinderGeometry args={[0.13, 0.075, 0.18, 22]} />
      <meshStandardMaterial color="#bda2d0" roughness={0.35} />
    </mesh>
    {eaten ? <group position={[0, 0.168, 0]} scale={0.64}><BatchCrumbs {...dessert} /></group> : <>
      <mesh position={[0, 0.21, 0]}>
        <sphereGeometry args={[0.115, 16, 12]} />
        <meshStandardMaterial color="#fff0d3" />
      </mesh>
      <group ref={topping} position={[0, 0.28, 0]} scale={0.72}><BatchCrumbs {...dessert} /></group>
      <mesh position={[0.027, 0.325, -0.02]}>
        <sphereGeometry args={[0.032, 10, 8]} />
        <meshStandardMaterial color="#ca6382" />
      </mesh>
    </>}
  </group>;
}

function PlatedDessert({ dessert, tasted, at }: { dessert: Dessert; tasted?: boolean; at?: number }) {
  const serving = useRef<Group>(null);
  const remains = useRef<Group>(null);
  const reduced = useReducedMotion();
  useFrame(() => {
    if (!serving.current || !remains.current) return;
    const elapsed = at ? visitTime() + useVisitsStore.getState().clockOffset - at : Infinity;
    const progress = !tasted ? 0 : reduced ? 1 : MathUtils.smoothstep(elapsed, 80, 570);
    serving.current.visible = progress < 1;
    serving.current.scale.setScalar(1 - progress * 0.6);
    serving.current.position.y = Math.sin(progress * Math.PI) * 0.11;
    remains.current.visible = progress >= 1;
  });
  return <>
    <group ref={serving} visible={!tasted}><BatchDessert {...dessert} /></group>
    <group ref={remains} visible={!!tasted}>
      {dessert.sundae ? <Sundae {...dessert} eaten /> : <BatchCrumbs {...dessert} />}
    </group>
  </>;
}

function BatchDessert({ shape, icing, cocoa, sundae, crumbled, iced, icingAt, garnishAt }: Dessert) {
  if (sundae) return <Sundae icing={icing} cocoa={cocoa} garnishAt={garnishAt} />;
  if (crumbled) return <BatchCrumbs icing={icing} cocoa={cocoa} />;
  return <Cookie kind={shape} icing={icing} cocoa={cocoa} iced={iced} icingAt={icingAt} />;
}

function Tray({ lifted, cooling = false, ...dessert }: Dessert & { lifted: boolean; cooling?: boolean }) {
  const tray = useRef<Group>(null);
  const points = useMemo(() => ({ left: new Vector3(), right: new Vector3(), other: new Vector3() }), []);
  const reduced = useReducedMotion();
  useFrame(({ clock, gl }, dt) => {
    const state = useVisitsStore.getState();
    const round = state.bakeCarry;
    if (!tray.current || !round) return;
    const pull = round.work?.[ovenBaker(round)];
    tray.current.visible = reduced || !["lift", "finish-tray"].includes(round.phase) || pull?.kind !== "pull" ||
      visitTime() + state.clockOffset - pull.at >= WORK_HANDOFF_MS;
    if (!lifted) return;
    const grips = sharedTrayGrips(gl.domElement);
    const { left, right, other } = points;
    if (grips?.host && grips.guest) {
      grips.host[0].getWorldPosition(left).add(grips.host[1].getWorldPosition(other)).multiplyScalar(0.5);
      grips.guest[0].getWorldPosition(right).add(grips.guest[1].getWorldPosition(other)).multiplyScalar(0.5);
      const width = Math.hypot(right.x - left.x, right.z - left.z);
      tray.current.position.copy(left).lerp(right, 0.5);
      tray.current.position.y -= 0.024;
      tray.current.rotation.y = Math.atan2(left.z - right.z, right.x - left.x);
      tray.current.rotation.z = Math.atan2(right.y - left.y, width) - (reduced ? 0 : round.strain * 0.0014);
      tray.current.scale.x = MathUtils.clamp(width / 1.36, 0.54, 2.05);
      gl.domElement.dataset.sharedTrayGrip = "paws";
      return;
    }
    gl.domElement.dataset.sharedTrayGrip = "actors";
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
    {!cooling && [-0.33, 0, 0.33].map((x, index) =>
      <group key={x} position={[x, 0.05, 0]}>
        <BatchDessert {...dessert} shape={dessert.shape ?? cookieKinds[index]} garnishAt={dessert.garnishAt ? dessert.garnishAt + index * 110 : 0} />
      </group>)}
    {cooling && dessert.icing && <mesh position={[0.2, 0.115, -0.03]} rotation={[0, 0, 0.8]}>
      <coneGeometry args={[0.09, 0.25, 14]} />
      <meshStandardMaterial color={dessert.icing} />
    </mesh>}
  </group>;
}

function Oven() {
  const glow = useRef<Group>(null);
  useFrame(({ clock }) => {
    const visit = useVisitsStore.getState();
    const round = visit.bakeCarry;
    if (glow.current && round) {
      const warmth = Math.min(1, ovenHeat(round, visit.activityBreak?.kind === "bake-carry" ? visit.activityBreak.at : visitTime() + visit.clockOffset) / 7800);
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

function DessertSlide({ at, side, children }: { at?: number; side: number; children: React.ReactNode }) {
  const group = useRef<Group>(null);
  const reduced = useReducedMotion();
  useFrame(() => {
    if (!group.current) return;
    const elapsed = at ? visitTime() + useVisitsStore.getState().clockOffset - at : Infinity;
    const progress = reduced ? 1 : MathUtils.smoothstep(elapsed, 0, 760);
    const remaining = 1 - progress;
    group.current.position.set(-side * remaining * 0.40,
      0.03 + remaining * 0.035 + Math.sin(progress * Math.PI) * 0.25, remaining * 0.51);
  });
  return <group ref={group} position={[0, 0.03, 0]}>{children}</group>;
}

export function PipPicnicPlate({ recipe, sundae, glaze }: { recipe: keyof typeof CAFE_MENU_RECIPES; sundae: boolean; glaze?: string }) {
  const batch = CAFE_MENU_RECIPES[recipe];
  return <group position={[2.7, 0.40, 3.95]}>
    <mesh position={[0, -0.16, 0]}>
      <cylinderGeometry args={[0.23, 0.27, 0.31, 14]} />
      <meshStandardMaterial color="#bc977e" />
    </mesh>
    <mesh>
      <cylinderGeometry args={[0.22, 0.19, 0.045, 24]} />
      <meshStandardMaterial color="#f5daa8" />
    </mesh>
    <BatchDessert shape={batch.shape as CookieKind} icing={sundae ? undefined : ICING_COLORS[glaze ?? batch.icing]} cocoa={recipe === "stars"} sundae={sundae} />
    <Html center position={[0, 0.55, 0]} zIndexRange={[3, 1]}>
      <span className="banquet-world-label">Pip’s picnic plate</span>
    </Html>
  </group>;
}

export function BakeCarryScene() {
  const round = useVisitsStore((s) => s.bakeCarry);
  const offset = useVisitsStore((s) => s.clockOffset);
  if (!round || (!isBakeActive(round) && round.phase !== "done")) return null;
  const dropped = round.dropped;
  const icing = round.icing ? ICING_COLORS[round.icing as string] : undefined;
  const recipe = round.menu?.recipe as keyof typeof CAFE_MENU_RECIPES | undefined;
  const shape = recipe ? CAFE_MENU_RECIPES[recipe]?.shape as CookieKind : undefined;
  const cocoa = recipe === "stars";
  const sundae = round.menu?.batch === "sundae";
  const glaze = round.work?.[ovenBaker(round) === "host" ? "guest" : "host"];
  const icingAt = round.guided && recipe === "lemon" && round.phase === "lift" && glaze?.kind === "icing" ? glaze.at : 0;
  const rescue = round.work?.[ovenBaker(round)];
  const garnishAt = sundae && ["lift", "carry"].includes(round.phase) && rescue?.kind === "tray" ? rescue.at : 0;
  const dessert = {
    shape, icing, cocoa, sundae, icingAt, garnishAt, crumbled: round.menu?.batch === "crumble",
    iced: !round.menu || !!icing,
  };
  const route = routeStop(round);
  const shade = !!(round.shelter?.packed.host && round.shelter?.packed.guest);
  const covered = round.shelter?.underCover;
  const cupsAway = !!round.shelter?.packed[trayDecorator(round)] && !covered;
  const trayAway = !!round.shelter?.packed[ovenBaker(round)] && !covered;
  return <>
    {round.shelter && <group position={[CAFE_AWNING.x, 0, CAFE_AWNING.z]}>
      {Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[-1.5 + i * 0.5, 2.02, -0.64]} rotation={[-0.1, 0, 0]}>
        <boxGeometry args={[0.51, 0.1, 2.55]} /><meshStandardMaterial color={i % 2 ? "#faf0e4" : "#ce8ea5"} />
      </mesh>)}
      {[-1.57, 1.57].map((x) => <mesh key={x} position={[x, 0.95, 0.56]}>
        <cylinderGeometry args={[0.057, 0.072, 1.9, 10]} /><meshStandardMaterial color="#a37a65" />
      </mesh>)}
      {shade && <>
        {[-0.89, 0.89].map((x, i) => <group key={x}>
          <mesh position={[x, 0.26, 0]}><boxGeometry args={[0.14, 0.53, 0.8]} /><meshStandardMaterial color="#c5a58c" /></mesh>
          <mesh position={[x, 0.075, -1.16]}><boxGeometry args={[0.72, 0.15, 0.64]} /><meshStandardMaterial color={i ? "#c8add6" : "#eab5c1"} /></mesh>
        </group>)}
        <Html center position={[0, 1.55, 0]} zIndexRange={[4, 1]}><span className="banquet-world-label">Café awning</span></Html>
      </>}
    </group>}
    {round.phase === "recipe" && <MixingBowl step={round.step} />}
    {round.phase === "oven" && <Oven />}
    {round.phase === "oven" && round.trayReady && <Tray lifted={false} cooling icing={icing} />}
    {["lift", "finish-tray"].includes(round.phase) && <Tray lifted={false} {...dessert} />}
    {round.phase === "carry" && !dropped && <Tray lifted {...dessert} />}
    {round.phase === "carry" && dropped && <group position={[dropped.x, 0.041, dropped.z]}>
      <BatchDessert {...dessert} />
      <Html center position={[0, 0.47, 0]} zIndexRange={[4, 1]}>
        <span className="banquet-world-label">{sundae ? "Dropped sundae" : "Fallen cookie"}</span>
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
    {banquetAtTable(round) && (
      <group position={shade ? [CAFE_AWNING.x, 0.652, CAFE_AWNING.z] : [-5.5, 0.652, 5.8]} onClick={(event) => {
        if (event.delta >= 8 || round.phase === "done") return;
        event.stopPropagation();
        walkToPicnicChair();
      }}>
        <mesh>
          <boxGeometry args={[2.56, 0.036, 1.38]} />
          <meshStandardMaterial color={round.order === "garden" ? "#f8f1cc" : round.order === "berry" ? "#f6dce6" : "#e7d4c7"} />
        </mesh>
        {round.menu && !trayAway && <group position={[0, 0.066, 0.29]}>
          <mesh>
            <boxGeometry args={[1.12, 0.045, 0.42]} />
            <meshStandardMaterial color="#cb9d7b" />
          </mesh>
          {!round.menu.packed ? <>
            {(["host", "guest"] as const).map((role, i) => !round.served[role] &&
              <group key={role} position={[i ? 0.33 : -0.33, 0.026, 0]}><BatchDessert {...dessert} /></group>)}
            <group position={[0, 0.026, 0]}><BatchDessert {...dessert} /></group>
          </> : <group position={[0, 0.10, 0]}>
              <mesh><boxGeometry args={[0.45, 0.15, 0.34]} /><meshStandardMaterial color="#ebc799" /></mesh>
              <mesh position={[0, 0.081, 0]}><boxGeometry args={[0.075, 0.015, 0.355]} /><meshStandardMaterial color="#b57497" /></mesh>
            </group>}
        </group>}
        {(["host", "guest"] as const).map((role, i) => <group key={role} position={[i ? 0.73 : -0.73, 0.03, -0.22]}>
          <mesh>
            <cylinderGeometry args={[0.29, 0.25, 0.04, 22]} />
            <meshStandardMaterial color={i ? "#e9d6ec" : "#f9dac8"} />
          </mesh>
          {round.servedSettings?.[role] && <>
            {!trayAway && <DessertSlide at={round.pours?.[role]} side={i ? 1 : -1}>
              <PlatedDessert dessert={{ ...dessert, shape: round.servedSettings[role].cookie as CookieKind }}
                tasted={round.tasted?.[role]} at={round.tastedAt?.[role]} />
            </DessertSlide>}
            {!cupsAway && <PicnicTea at={round.pours?.[role]} offset={offset} liftAt={round.toastAt} position={[0.34, 0, 0.13]}
              color={teaColors[round.servedSettings[role].tea]} />}
          </>}
        </group>)}
      </group>
    )}
  </>;
}

export function ShelteredPicnicCarry({ role }: { role: "host" | "guest" }) {
  const load = useVisitsStore(useShallow(({ bakeCarry: round }) =>
    round?.shelter?.packed[role] && !round.shelter.underCover ? {
      cups: role === trayDecorator(round), icing: round.icing as string | null,
      shape: round.setting.cookie as CookieKind, tea: round.setting.tea as string,
      filled: round.served[role], cocoa: round.menu?.recipe === "stars", sundae: round.menu?.batch === "sundae",
    } : null));
  if (!load) return null;
  return <group position={[0, 0.73, 0.49]} scale={0.82}>
    <mesh><boxGeometry args={[0.59, 0.06, 0.33]} /><meshStandardMaterial color="#b98976" /></mesh>
    {[-0.14, 0.14].map((x) => <group key={x} position={[x, 0.036, 0]}>
      {load.cups ? <group position={[0, 0.068, 0]}>
        <mesh><cylinderGeometry args={[0.081, 0.063, 0.129, 18]} /><meshStandardMaterial color="#e9bfce" /></mesh>
        {load.filled && <mesh position={[0, 0.067, 0]}><cylinderGeometry args={[0.066, 0.066, 0.008, 16]} />
          <meshStandardMaterial color={teaColors[load.tea]} /></mesh>}
      </group> : <BatchDessert shape={load.shape} icing={load.icing ? ICING_COLORS[load.icing] : undefined} cocoa={load.cocoa} sundae={load.sundae} />}
    </group>)}
  </group>;
}
