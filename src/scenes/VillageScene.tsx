import { pipLeftAReply } from "../../shared/village-scrapbook.mjs";
import { VillageVisitExtrasSet } from "./VillageVisitExtras";
import { atRainSeat, rainSeatFor, RAIN_SEAT } from "../../shared/village-visit-extras.mjs";
import { useVisitRainSeat, useWindowSeatRain } from "../game/village-visit-extras";
import { EVENT_PLACES, festivalPhotoPlace } from "../../shared/village-events.mjs";
import { FestivalPicnicTray, HarvestPicnicFood, VillageEventLandmarks, VillageEventProp } from "./VillageEventSets";
import { useShallow } from "zustand/react/shallow";
import { CafeWindowWorkshop, DoorstepParcels, GlowingCafeWindow, MarketVisitorDisplay, PipGardenReply, TogetherCornerSet, WindowVisitor } from "./VillageProjectSets";
import { deliveryWalkable, useVillageProjects } from "../game/village-projects";
import { CAFE_WINDOW_DOOR, CORNER_SITES, nearProject } from "../../shared/village-projects.mjs";
import { MeetupMarker, PicnicOutingScene } from "./PicnicOutingScene";
import { OUTING_SPOTS, atOutingSeat } from "../../shared/picnic-outing.mjs";
import { useOutingUI, markVillageLandmark, villageGroundTap, walkToOuting } from "../game/picnic-outing";
import { BakeCarryScene, PipPicnicPlate, ShelteredPicnicCarry } from "./BakeCarryScene";
import { banquetAtCounter, banquetAtTable, banquetSeat as settingSeat, CAFE_AWNING, carrierStop, ovenBaker, serviceSeated } from "../../shared/bake-carry.mjs";
import { VILLAGE_PATHS, VILLAGE_PAVING } from "../../shared/village-world.mjs";
import { activeNightDash } from "../../shared/hide-dash.mjs";
import { VillageNightDetails, VillagePathDetails } from "./VillageNight";
import { DashBell } from "./DashBell";
import { Melody } from "./Melody";
import { useEffect, useMemo, useRef, useState, Suspense, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrthographicCamera, RoundedBox } from "@react-three/drei";
import {
  RigidBody,
  CapsuleCollider,
  CuboidCollider,
  useBeforePhysicsStep,
  useAfterPhysicsStep,
  type RapierRigidBody,
} from "@react-three/rapier";
import * as THREE from "three";
import { SceneHtml as Html } from "./SceneHtml";
import { Kitty, useReducedMotion } from "./Kitty";
import { ToyFriend, Toy } from "./GameToys";
import { CozyLights } from "./CozyLights";
import { turnToward } from "./walk-animation";
import { useGameStore } from "../game/store";
import {
  VILLAGE_ACTIONS,
  VILLAGE_OBSTACLES,
  VILLAGE_PICNIC,
  villageApproach,
  moveVillage,
  villagePath,
} from "../game/village";
import {
  actInVillage,
  cafePicnicPrompt,
  canTapVillage,
  openVillageBaking,
  useVillageMotion,
  VILLAGE_BAKING,
  villageBakingSpot,
  villagePicnicSeat,
  walkToPicnicChair,
  villageRender,
} from "../game/village-motion";
import { VisitAvatars } from "./VisitAvatars";
import { useVisitsStore, villagePartner } from "../game/visits";
import { GroundShadow } from "./GroundShadow";
import { VillageSpeech } from "./VillageSpeech";
import { CookieCrumbs, PicnicTea } from "./PicnicTea";
import { CafeCookies, CafeWorktop } from "./CafeWorktop";
import { serviceCounter } from "../../shared/bake-carry.mjs";
import { albumComposition, albumShoot, markOption, useVillageAlbum } from "../game/village-album";
import { visitTime } from "../game/visit-clock";
import { VillageAlbumSet } from "./VillageAlbumSet";
import { useAccounts } from "../game/accounts";
import { useCafeWorkshop } from "../game/cafe-workshop";
import { VillageLanterns } from "./VillageLanterns";
import { VillageClueRibbons } from "./VillageClueRibbons";
import { TEA_BENCH, teaBenchSeat } from "../../shared/bench-tea.mjs";
import { MARKET_STALL, marketSpot } from "../../shared/village-market.mjs";
import { togetherDuration, togetherElapsed, villagePhoto } from "../game/village-together";

function Blob({
  at,
  scale,
  color,
}: {
  at: [number, number, number];
  scale: [number, number, number];
  color: string;
}) {
  return (
    <mesh position={at} scale={scale}>
      <sphereGeometry args={[1, 12, 8]} />
      <meshStandardMaterial color={color} roughness={0.96} />
    </mesh>
  );
}
function canTapLandmark(delta = 0) {
  return !useOutingUI.getState().placing && canTapVillage(delta);
}

function Label({ text, at }: { text: string; at: [number, number, number] }) {
  return (
    <Html center position={at} zIndexRange={[3, 0]}>
      <span className="village-landmark">{text}</span>
    </Html>
  );
}
function House({ cafe = false, night = false }: { cafe?: boolean; night?: boolean }) {
  const display = useVillageProjects((s) => cafe && !!s.view?.window.display);
  const x = cafe ? 7 : -7,
    id = cafe ? "cafe" : "home";
  return (
    <group
      position={[x, 0, -6]}
      onClick={(e) => {
        const target = VILLAGE_ACTIONS.find((action) => action.id === id)!;
        if (markVillageLandmark(target, e.delta)) { e.stopPropagation(); return; }
        if (canTapLandmark(e.delta)) {
          e.stopPropagation();
          const visit = useVisitsStore.getState();
          if (cafe && cafePicnicPrompt(visit)) {
            useVillageMotion.getState().walkTo(villageBakingSpot(visit.role ?? "host"));
            return;
          }
          if (cafe && visit.role && visit.togetherAvailable) {
            openVillageBaking();
            return;
          }
          useVillageMotion.getState().walkTo(target, id);
        }
      }}
    >
      <RoundedBox
        args={[4.3, 2.7, 3.3]}
        radius={0.22}
        smoothness={2}
        position={[0, 1.35, 0]}
      >
        <meshStandardMaterial
          color={cafe ? "#fff2d8" : "#fff0e8"}
          roughness={0.95}
        />
      </RoundedBox>
      <mesh
        position={[0, 3.12, 0]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[1, 1, 0.9]}
      >
        <coneGeometry args={[3.3, 1.5, 4]} />
        <meshStandardMaterial
          color={cafe ? "#d593a9" : "#e2a5bd"}
          roughness={0.94}
        />
      </mesh>
      <RoundedBox
        args={[0.9, 1.75, 0.11]}
        radius={0.15}
        position={[0, 0.88, 1.69]}
      >
        <meshStandardMaterial color={cafe ? "#b8d1b9" : "#d4b3d9"} />
      </RoundedBox>
      <Blob at={[0.26, 0.9, 1.78]} scale={[0.06, 0.06, 0.06]} color="#e6bf77" />
      {(display ? [-1.25] : [-1.25, 1.25]).map((side) => (
        <group key={side} position={[side, 1.55, 1.69]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.42, 0.42, 0.11, 20]} />
            <meshStandardMaterial color={night ? "#ffd198" : "#bcdce1"} emissive="#f3a165" emissiveIntensity={night ? 0.44 : 0} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.85, 0.07, 0.14]} />
            <meshStandardMaterial color="#fffaf0" />
          </mesh>
          <mesh>
            <boxGeometry args={[0.07, 0.85, 0.14]} />
            <meshStandardMaterial color="#fffaf0" />
          </mesh>
        </group>
      ))}
      {display && <GlowingCafeWindow />}
      {cafe &&
        Array.from({ length: 7 }, (_, i) => (
          <mesh
            key={i}
            position={[-1.5 + i * 0.5, display ? 2.24 : 2.02, 2]}
            rotation={[-0.18, 0, 0]}
          >
            <boxGeometry args={[0.5, 0.13, 0.95]} />
            <meshStandardMaterial color={i % 2 ? "#f5dce4" : "#c97c99"} />
          </mesh>
        ))}
      <Label
        text={cafe ? "MOMO’S CAFÉ ☕" : "NANCY’S HOME ♡"}
        at={[0, 3.8, 0]}
      />
    </group>
  );
}
function Trees() {
  const group = useMemo(() => {
    const g = new THREE.Group(),
      positions = [
        [-10, -8],
        [-3, -8],
        [2, -8],
        [10, -8],
        [-10, 0],
        [-10, 6],
        [-8, 8],
        [-2, 8],
        [1, 8],
        [10, 8],
        [10, 1],
        [-3, -5],
        [3, -5],
      ];
    const trunk = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.15, 0.2, 1.6, 8),
      new THREE.MeshStandardMaterial({ color: "#c4a789", roughness: 1 }),
      positions.length,
    );
    const crowns = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 12, 8),
      new THREE.MeshStandardMaterial({ color: "#a4c8ab", roughness: 1 }),
      positions.length,
    );
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion();
    positions.forEach(([x, z], i) => {
      m.compose(new THREE.Vector3(x, 0.8, z), q, new THREE.Vector3(1, 1, 1));
      trunk.setMatrixAt(i, m);
      m.compose(
        new THREE.Vector3(x, 2, z),
        q,
        new THREE.Vector3(0.95, 1.2, 0.95),
      );
      crowns.setMatrixAt(i, m);
    });
    g.add(trunk, crowns);
    return g;
  }, []);
  useEffect(
    () => () => {
      group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
    },
    [group],
  );
  return <primitive object={group} />;
}
function GardenBed({ index }: { index: number }) {
  const player = useVillageMotion((s) => s.position);
  const ownBloom = useGameStore((s) => s.cozy.village.flowers[index]),
    sharedBloom = useVisitsStore((s) =>
      s.status === "online" || s.status === "reconnecting"
        ? s.garden[index]
        : undefined,
    ),
    bloomed = sharedBloom ?? ownBloom,
    flowers = useRef<THREE.Group>(null),
    growth = useRef(bloomed ? 1 : 0.12),
    reduced = useReducedMotion();
  useFrame((_, dt) => {
    growth.current +=
      ((bloomed ? 1 : 0.12) - growth.current) *
      (reduced ? 1 : 1 - Math.exp(-dt * 2.8));
    if (flowers.current) flowers.current.scale.setScalar(growth.current);
  });
  const x = [4, 6, 8][index],
    color = ["#e7a0bb", "#c9b4dc", "#f4d181"][index];
  return (
    <group
      position={[x, 0, 5.7]}
      onClick={(e) => {
        if (markVillageLandmark({ x, z: 3.95 }, e.delta)) { e.stopPropagation(); return; }
        if (canTapLandmark(e.delta)) {
          e.stopPropagation();
          useVillageMotion.getState().walkTo({ x, z: 3.95 }, "flowers" + index);
        }
      }}
    >
      <RoundedBox args={[1.4, 0.3, 1.85]} radius={0.12} position={[0, 0.13, 0]}>
        <meshStandardMaterial color="#b99883" roughness={1} />
      </RoundedBox>
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[1.15, 0.03, 1.58]} />
        <meshStandardMaterial color="#a88879" />
      </mesh>
      <group ref={flowers} position={[0, 0.3, 0]}>
        {[-0.4, 0, 0.4].map((z, i) => (
          <group key={i} position={[(i % 2 ? 1 : -1) * 0.23, 0, z]}>
            <mesh position={[0, 0.36, 0]}>
              <cylinderGeometry args={[0.035, 0.035, 0.72, 6]} />
              <meshStandardMaterial color="#81a887" />
            </mesh>
            {Array.from({ length: 5 }, (_, p) => (
              <Blob
                key={p}
                at={[
                  Math.sin((p * Math.PI * 2) / 5) * 0.15,
                  0.78,
                  Math.cos((p * Math.PI * 2) / 5) * 0.15,
                ]}
                scale={[0.14, 0.08, 0.14]}
                color={color}
              />
            ))}
            <Blob at={[0, 0.82, 0]} scale={[0.1, 0.08, 0.1]} color="#f3d68a" />
          </group>
        ))}
      </group>
      {!bloomed && Math.hypot(player.x - x, player.z - 3.95) < 4 && (
        <Html center position={[0, 0.5, -1.05]} zIndexRange={[4, 0]}>
          <button
            className="village-garden-label"
            aria-label={"Water flower bed " + (index + 1)}
            onClick={() =>
              useVillageMotion
                .getState()
                .walkTo({ x, z: 3.95 }, "flowers" + index)
            }
          >
            Water ✿
          </button>
        </Html>
      )}
    </group>
  );
}
function Fountain() {
  return (
    <group position={[0, 0, -0.6]}>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[1.15, 1.25, 0.3, 24]} />
        <meshStandardMaterial color="#e3c6c5" />
      </mesh>
      <mesh position={[0, 0.32, 0]}>
        <cylinderGeometry args={[0.98, 0.98, 0.05, 24]} />
        <meshStandardMaterial color="#bcdde0" roughness={0.3} />
      </mesh>
      <Blob at={[0, 0.62, 0]} scale={[0.38, 0.38, 0.38]} color="#fff0dc" />
      <Blob at={[0, 1.04, 0]} scale={[0.17, 0.14, 0.17]} color="#ebafc7" />
    </group>
  );
}
function Neighbour({ id }: { id: "momo" | "pip" }) {
  const group = useRef<THREE.Group>(null),
    attention = useRef({ yaw: 0, nod: 0 }),
    [greetSignal, setGreetSignal] = useState(0),
    lastGreeting = useRef(-30),
    wasNear = useRef(false),
    reduced = useReducedMotion();
  const practice = useVillageMotion((s) => s.baking === "practice");
  const momoPractice = useCafeWorkshop((s) => id === "momo" && practice && s.key === "practice:momo");
  const decorate = useCafeWorkshop((s) => momoPractice && s.practicePhase === "decorate");
  const role = useVisitsStore((s) => s.role);
  const landmark = VILLAGE_ACTIONS.find((o) => o.id === id)!;
  const o = momoPractice ? { ...landmark, ...serviceCounter(role === "guest" ? "host" : "guest") } : landmark,
    p = useVillageMotion((s) => s.position),
    distance = Math.hypot(p.x - o.x, p.z - o.z),
    near = distance < 5;
  const plate = useVillageProjects((s) => id === "pip" ? s.view?.pipPlate : null);
  const account = useAccounts((s) => s.session?.profile.id);
  const canHear = useGameStore((s) => !s.panel && !s.dialogue && !s.viewOnly);
  const [thankYou, setThankYou] = useState("");
  const lastPlate = useRef("");
  const gift = plate && (plate.id ?? `earlier-${plate.recipe}-${plate.sundae}`);
  const inEarshot = distance < 2.6;
  useEffect(() => {
    if (decorate) setGreetSignal((signal) => signal + 1);
  }, [decorate]);
  useEffect(() => {
    if (!gift || !account || !canHear || !inEarshot) return;
    const key = `kitty-pip-thanks-v1:${account}`;
    if (lastPlate.current === gift) return;
    try {
      if (localStorage.getItem(key) === gift) return;
      localStorage.setItem(key, gift);
    } catch {}
    lastPlate.current = gift;
    setThankYou("Thank you for the picnic treat!");
    const timeout = window.setTimeout(() => setThankYou(""), 5400);
    return () => { window.clearTimeout(timeout); setThankYou(""); };
  }, [gift, account, canHear, inEarshot]);
  useFrame(({ clock, gl }, dt) => {
    const player = useVillageMotion.getState().position,
      distance = Math.hypot(player.x - o.x, player.z - o.z),
      close = distance < 3.4,
      t = clock.elapsedTime,
      checking =
        id === "momo" ? t % 24 > 13 && t % 24 < 18 : t % 21 > 9 && t % 21 < 15;
    const desired = close
      ? Math.atan2(player.x - o.x, player.z - o.z)
      : checking
        ? id === "momo"
          ? 2.3
          : 1.0
        : 0;
    if (group.current)
      group.current.rotation.y = turnToward(
        group.current.rotation.y,
        desired,
        Math.min(dt, 0.1) * 0.5,
        reduced,
      );
    attention.current.nod = close ? -0.025 : checking ? 0.1 : 0;
    attention.current.yaw = close
      ? Math.sin(t * 0.7) * 0.035
      : Math.sin(t * 0.4) * 0.045;
    if (close && !wasNear.current && t - lastGreeting.current > 18) {
      lastGreeting.current = t;
      setGreetSignal((n) => n + 1);
    }
    wasNear.current = close;
    gl.domElement.dataset[id + "Routine"] = close
      ? "greeting"
      : checking
        ? id === "momo"
          ? "cafe"
          : "garden"
        : "rest";
  });
  return (
    <group
      ref={group}
      position={[o.x, 0, o.z]}
      onClick={(e) => {
        if (momoPractice) return;
        if (markVillageLandmark(villageApproach(o), e.delta)) { e.stopPropagation(); return; }
        if (canTapLandmark(e.delta)) {
          e.stopPropagation();
          useVillageMotion.getState().walkTo(o, id);
        }
      }}
    >
      <ToyFriend
        name={id === "momo" ? "Momo" : "Pip"}
        scale={id === "momo" ? 1.25 : 1.15}
        awake
        attention={attention}
        greetSignal={greetSignal}
      />
      <GroundShadow size={[1.2, 0.8]} />
      {near && (
        <Html center position={[0, 1.7, 0]} zIndexRange={[5, 0]}>
          {momoPractice ? <span className="village-landmark">Momo</span> : <button
            className="village-friend-label"
            onClick={(event) => {
              if (markVillageLandmark(villageApproach(o))) return;
              if (event.detail && !canTapLandmark()) return;
              if (Math.hypot(p.x - o.x, p.z - o.z) < 1.9) actInVillage(id);
              else useVillageMotion.getState().walkTo(o, id);
            }}
          >
            {id === "momo" ? "Momo" : "Pip"} ♡
          </button>}
          {thankYou && <p className="pip-picnic-thanks" role="status">{thankYou}</p>}
        </Html>
      )}
    </group>
  );
}
function Watering() {
  const event = useGameStore((s) => s.effect),
    group = useRef<THREE.Group>(null);
  useFrame(() => {
    if (group.current && event) {
      const t = (performance.now() - event.startedAt) / 1000;
      group.current.children.forEach((o, i) => {
        o.position.set(
          Math.sin(i * 2.4) * 0.35,
          0.9 - ((t * 1.4 + i * 0.13) % 1) * 0.8,
          Math.cos(i * 2.4) * 0.4,
        );
        o.scale.setScalar(t < 2.3 ? 1 : 0);
      });
    }
  });
  if (event?.kind !== "water") return null;
  return (
    <group position={[event.at[0], 0.4, 5.7]} ref={group}>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.04, 6, 5]} />
          <meshStandardMaterial color="#acdae5" />
        </mesh>
      ))}
    </group>
  );
}
function PicnicPlacement({ children }: { children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const elapsed = useRef(0);
  const reduced = useReducedMotion();
  useFrame((_, dt) => {
    if (!group.current) return;
    elapsed.current += dt;
    group.current.scale.setScalar(reduced ? 1 : THREE.MathUtils.smoothstep(elapsed.current, 0, 0.52) * 0.42 + 0.58);
  });
  return <group ref={group}>{children}</group>;
}
function PicnicTable() {
  const slots = useVisitsStore((s) => s.picnic),
    inVisit = useVisitsStore((s) => !!s.role),
    practice = useVillageMotion((s) => s.picnic === "practice"),
    practiceSlots = useCafeWorkshop((s) => s.practiceSlots),
    practicePourAt = useCafeWorkshop((s) => s.practicePourAt),
    practiceTasted = useCafeWorkshop((s) => s.practiceTasted),
    pourAt = useVisitsStore((s) => s.picnicPourAt),
    toastAt = useVisitsStore((s) => s.together?.action === "highfive" ? s.together.at : 0),
    tasted = useVisitsStore((s) => s.picnicTasted),
    clockOffset = useVisitsStore((s) => s.clockOffset),
    banquet = useVisitsStore((s) => banquetAtTable(s.bakeCarry)),
    solo = !inVisit || practice,
    placed = banquet ? [false, false, false] : solo ? practiceSlots : slots;
  const taken = solo ? [practiceTasted] : [!!tasted.host, !!tasted.guest];
  const teaAt = solo ? practicePourAt : pourAt;
  return (
    <group
      position={[-5.5, 0, 5.8]}
      onClick={(e) => {
        if (markVillageLandmark(VILLAGE_PICNIC, e.delta)) { e.stopPropagation(); return; }
        if (canTapLandmark(e.delta)) {
          e.stopPropagation();
          if (useOutingUI.getState().open && useVisitsStore.getState().outing?.spot === "table") walkToOuting();
          else walkToPicnicChair(practice);
        }
      }}
    >
      <RoundedBox args={[2.7, 0.14, 1.5]} radius={0.15} position={[0, 0.54, 0]}>
        <meshStandardMaterial color="#e6b9bb" />
      </RoundedBox>
      {[-0.85, 0.85].map((x) => (
        <mesh key={x} position={[x, 0.26, 0]}>
          <boxGeometry args={[0.14, 0.53, 0.8]} />
          <meshStandardMaterial color="#c5a58c" />
        </mesh>
      ))}
      {!banquet && <HarvestPicnicFood />}
      {!banquet && <FestivalPicnicTray />}
      {placed[0] && <group position={[0, 0.63, 0]}>
        <PicnicPlacement>
          <mesh>
            <boxGeometry args={[2.58, 0.026, 1.38]} />
            <meshStandardMaterial color="#fff1d8" />
          </mesh>
        </PicnicPlacement>
      </group>}
      {placed[1] && <group position={[0, 0.713, 0.18]}>
        <PicnicPlacement>
          <RoundedBox args={[1.34, 0.05, 0.51]} radius={0.024}>
            <meshStandardMaterial color="#ad718e" />
          </RoundedBox>
          <group position={[0, 0.033, 0]}><CafeCookies taken={taken} /></group>
        </PicnicPlacement>
      </group>}
      {placed[1] && taken.map((finished, i) => finished && <group key={i} position={[i ? 0.78 : -0.78, 0.638, -0.24]}>
        <mesh>
          <cylinderGeometry args={[0.19, 0.174, 0.036, 22]} />
          <meshStandardMaterial color={i ? "#eadbec" : "#f5d8ca"} />
        </mesh>
        <CookieCrumbs icing={i ? "#edc251" : "#e381a4"} />
      </group>)}
      {placed[2] && <group position={[0, 0.67, -0.45]}>
        <PicnicTea position={[-0.78, 0, 0]} at={teaAt} offset={solo ? 0 : clockOffset} liftAt={solo ? 0 : toastAt} />
        <PicnicTea position={[0.78, 0, 0]} at={teaAt ? teaAt + 750 : 0} offset={solo ? 0 : clockOffset} liftAt={solo ? 0 : toastAt} />
      </group>}
      <Toy name="Flowers" position={[0.08, 0.67, 0.53]} scale={0.38} />
      {[-0.95, 0.95].map((x, i) => (
        <RoundedBox key={x} args={[0.72, 0.15, 0.64]} radius={0.07} position={[x, 0.075, -1.6]}>
          <meshStandardMaterial color={i ? "#c8add6" : "#eab5c1"} />
        </RoundedBox>
      ))}
    </group>
  );
}

function BakingCounter() {
  const together = useVisitsStore((s) => !!s.role && s.togetherAvailable);
  const picnicAtCafe = useVisitsStore((s) => !!(s.bakeCarry?.shelter?.packed.host && s.bakeCarry.shelter?.packed.guest));
  if (picnicAtCafe) return null;
  return (
    <group position={[VILLAGE_BAKING.x, 0, VILLAGE_BAKING.z - 0.23]} onClick={(event) => {
      if (markVillageLandmark(villageBakingSpot(useVisitsStore.getState().role ?? "host"), event.delta)) {
        event.stopPropagation(); return;
      }
      if (!canTapLandmark(event.delta)) return;
      event.stopPropagation();
      if (useVillageMotion.getState().baking) return;
      const visit = useVisitsStore.getState();
      if (cafePicnicPrompt(visit)) useVillageMotion.getState().walkTo(villageBakingSpot(visit.role ?? "host"));
      else openVillageBaking(together ? "shared" : "practice");
    }}>
      <RoundedBox args={[2.96, 0.13, 0.77]} radius={0.06} position={[0, 0.56, 0]}>
        <meshStandardMaterial color="#deb08a" />
      </RoundedBox>
      <RoundedBox args={[2.64, 0.48, 0.6]} radius={0.075} position={[0, 0.25, 0]}>
        <meshStandardMaterial color="#e9bfc8" />
      </RoundedBox>
      <CafeWorktop />
    </group>
  );
}

function VillageTeaBench() {
  const available = useVisitsStore((s) => !!s.role && !!s.benchTea);
  if (!available) return null;
  return (
    <group position={[TEA_BENCH.x, 0, TEA_BENCH.z]}>
      <RoundedBox args={[3.05, 0.13, 0.87]} radius={0.055} position={[0, 0.55, -0.08]}>
        <meshStandardMaterial color="#e5bd9f" />
      </RoundedBox>
      {[0.83, 1.07].map((y) => (
        <RoundedBox key={y} args={[3.05, 0.16, 0.11]} radius={0.045} position={[0, y, -0.47]}>
          <meshStandardMaterial color="#e2ad9b" />
        </RoundedBox>
      ))}
      {[-1.31, 1.31].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.57, -0.43]}>
            <boxGeometry args={[0.115, 1.14, 0.14]} />
            <meshStandardMaterial color="#b58c78" />
          </mesh>
          <mesh position={[0, 0.27, 0.22]}>
            <boxGeometry args={[0.115, 0.54, 0.14]} />
            <meshStandardMaterial color="#b58c78" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
function VillageMarketStall() {
  const market = useVisitsStore((s) => s.villageMarket);
  const role = useVisitsStore((s) => s.role);
  if (!market || !role) return null;
  const parcels = role === "host" ? [market.partnerHanded, market.own.handed] : [market.own.handed, market.partnerHanded];
  return (
    <group position={[MARKET_STALL.x, 0, MARKET_STALL.z]} onClick={(event) => {
      if (markVillageLandmark(marketSpot(role), event.delta)) { event.stopPropagation(); return; }
      if (!canTapLandmark(event.delta)) return;
      event.stopPropagation();
      useVillageMotion.getState().walkTo(marketSpot(role));
    }}>
      <RoundedBox args={[2.65, 0.15, 0.78]} radius={0.06} position={[0, 0.9, 0]}>
        <meshStandardMaterial color="#bf8f78" />
      </RoundedBox>
      <RoundedBox args={[2.45, 0.79, 0.58]} radius={0.07} position={[0, 0.42, 0]}>
        <meshStandardMaterial color="#e7b3b8" />
      </RoundedBox>
      {[-1.16, 1.16].map((x) => (
        <mesh key={x} position={[x, 1.53, -0.24]}>
          <boxGeometry args={[0.11, 1.28, 0.12]} />
          <meshStandardMaterial color="#bf8f78" />
        </mesh>
      ))}
      {Array.from({ length: 7 }, (_, i) => (
        <RoundedBox key={i} args={[0.42, 0.12, 0.95]} radius={0.045}
          position={[(i - 3) * 0.41, 2.13, 0.025]} rotation={[0.2, 0, 0]}>
          <meshStandardMaterial color={i % 2 ? "#fff3df" : "#d891ae"} />
        </RoundedBox>
      ))}
      <Label text="LITTLE VILLAGE MARKET" at={[0, 2.49, 0]} />
      <MarketVisitorDisplay />
      {parcels.map((handed, i) => handed && (
        <group key={i} position={[i ? 0.65 : -0.65, 1.09, 0.12]}>
          <RoundedBox args={[0.42, 0.23, 0.38]} radius={0.035}>
            <meshStandardMaterial color="#efe0b8" />
          </RoundedBox>
          <mesh position={[0, 0.005, 0]}>
            <boxGeometry args={[0.08, 0.245, 0.4]} />
            <meshStandardMaterial color={i ? "#b394c6" : "#cc87a0"} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
function Landscape({ night, dusk }: { night: boolean; dusk: boolean }) {
  const inside = useVillageProjects((s) => s.inside);
  return (
    <>
      <mesh
        position={[0, -0.02, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(e) => {
          if (canTapVillage(e.delta)) {
            e.stopPropagation();
            villageGroundTap({ x: e.point.x, z: e.point.z });
          }
        }}
      >
        <planeGeometry args={[70, 70]} />
        <meshStandardMaterial color="#d5e4c6" roughness={1} />
      </mesh>
      <mesh position={[VILLAGE_PAVING.x, -0.008, VILLAGE_PAVING.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[VILLAGE_PAVING.radius, 40]} />
        <meshStandardMaterial color="#f1e5d1" />
      </mesh>
      {VILLAGE_PATHS.map((o, i) => (
        <mesh
          key={i}
          position={[o.x, -0.009, o.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          onClick={(e) => {
            if (canTapVillage(e.delta)) {
              e.stopPropagation();
              villageGroundTap({ x: e.point.x, z: e.point.z });
            }
          }}
        >
          <planeGeometry args={[o.w, o.d]} />
          <meshStandardMaterial color="#f1e5d1" />
        </mesh>
      ))}
      <House night={night} />
      {inside ? <CafeWindowWorkshop /> : <House cafe night={night} />}
      <TogetherCornerSet dusk={dusk} />
      {!inside && <WindowVisitor />}
      <VillageEventLandmarks />
      {!inside && !night && <VillageVisitExtrasSet />}
      <DoorstepParcels />
      <Trees />
      <Fountain />
      <Label text="LITTLE PLAZA ♡" at={[0, 1.9, -0.6]} />
      <Label text="PIP’S GARDEN ✿" at={[6, 0.7, 7.6]} />
      {[0, 1, 2].map((i) => (
        <GardenBed key={i} index={i} />
      ))}
      <Neighbour id="momo" />
      <Neighbour id="pip" />
      <PicnicTable />
      {!inside && <BakingCounter />}
      <VillageTeaBench />
      <VillageMarketStall />
      <RigidBody type="fixed" colliders={false}>
        {VILLAGE_OBSTACLES.map((o, i) => (
          <CuboidCollider
            key={i}
            args={[o.w / 2, 1, o.d / 2]}
            position={[o.x, 1, o.z]}
          />
        ))}
      </RigidBody>
      <Watering />
    </>
  );
}
function Player() {
  const s = useGameStore.getState(),
    spawn = useMemo(() => s.cozy.village, []),
    body = useRef<RapierRigidBody>(null),
    anchor = useRef<THREE.Group>(null),
    locomotion = useRef({ speed: 0 }),
    yaw = useRef(spawn.yaw),
    saveTime = useRef(0),
    publishTime = useRef(0),
    pending = useRef<string | null>(null),
    follow = useRef(new THREE.Vector3(spawn.x, 0.7, spawn.z)),
    reduced = useReducedMotion();
  const playerCharacter = useVisitsStore(
    (s) => s.players.find((p) => p.id === s.role)?.character,
  );
  const ownRole = useVisitsStore(s => s.role);
  const banquetSeat = useVisitsStore((s) => serviceSeated(s.bakeCarry, s.players.find((p) => p.id === s.role)));
  const banquetCounter = useVisitsStore((s) => banquetAtCounter(s.bakeCarry));
  const benchRole = useVisitsStore((s) => s.role && s.benchTea?.seated[s.role] ? s.role : undefined);
  const onRoute = useVillageMotion((s) => s.path.length > 0);
  const windowSeat = useVisitRainSeat();
  const windowHere = useVillageMotion((s) => !!ownRole && atRainSeat({ ...s.position, area: "village" }, ownRole));
  const windowRole = ownRole && windowSeat?.seated[ownRole] && windowHere ? ownRole : undefined;
  const seatedRole = onRoute ? undefined : benchRole ?? windowRole;
  const baking = useVillageMotion((s) => s.baking);
  const sharedRole = useVisitsStore(s => s.togetherAvailable &&
    s.players.some(p => p.id !== s.role && p.connected) ? s.role : null);
  const albumPractice = useVillageAlbum((s) => s.active?.mode === "practice");
  const performRole = baking === "practice" || albumPractice ? ownRole ?? "host" : sharedRole;
  const signedCharacter = useAccounts((s) => s.session?.profile.character);
  const equipment = useGameStore((s) => s.equipment),
    packed = useGameStore((s) => !!s.cozy.cookie.packed),
    effect = useGameStore((s) => s.effect),
    picnic = useVillageMotion((s) => s.picnic),
    giving = useVillageMotion((s) => s.givingUntil);
  const character = baking === "practice" || picnic === "practice" || albumPractice ? signedCharacter ?? playerCharacter : playerCharacter;
  useEffect(() => {
    if (!giving) return;
    const timer = setTimeout(
      () => useVillageMotion.setState({ givingUntil: 0 }),
      Math.max(0, giving - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [giving]);
  useEffect(() => {
    useVillageMotion.setState({
      position: { x: spawn.x, z: spawn.z },
      yaw: spawn.yaw,
      speed: 0,
      path: [],
      pending: null,
      input: { x: 0, z: 0 },
      picnic: null,
      baking: null,
    });
    return () => {
      const m = useVillageMotion.getState();
      useGameStore
        .getState()
        .saveVillagePosition(m.position.x, m.position.z, m.yaw);
      m.stop();
    };
  }, []);
  useBeforePhysicsStep(() => {
    const state = useGameStore.getState(),
      m = useVillageMotion.getState(),
      p = body.current?.translation();
    if (!p) return;
    if (m.relocate) {
      const pos = m.relocate;
      body.current!.setTranslation({ x: pos.x, y: 0, z: pos.z }, true);
      body.current!.setNextKinematicTranslation({ x: pos.x, y: 0, z: pos.z });
      latest.current = { x: pos.x, z: pos.z };
      yaw.current = pos.yaw;
      useVillageMotion.setState({
        relocate: null,
        position: { x: pos.x, z: pos.z },
        yaw: pos.yaw,
      });
      return;
    }
    const visit = useVisitsStore.getState();
    const moment = visit.together;
    const elapsed = moment && visit.role ? togetherElapsed(moment, visit.clockOffset) : Infinity;
    const album = useVillageAlbum.getState().active;
    const soloShutter = album?.mode === "practice" && album.shutterAt !== null &&
      visitTime() < album.shutterAt + togetherDuration("photo") * 1000;
    if (visit.role && visit.benchTea?.seated[visit.role] && !m.path.length) {
      locomotion.current.speed = 0;
      return;
    }
    if (m.picnic && !m.path.length) {
      const seat = villagePicnicSeat(m.guestVisit);
      // A late movement correction can arrive after we opened the picnic.
      // Keep the table view open and finish the walk to the assigned seat.
      if (Math.hypot(p.x - seat.x, p.z - seat.z) > 0.2) {
        const path = villagePath(p, seat);
        if (path.length) useVillageMotion.setState({ path });
      }
      locomotion.current.speed = 0;
      return;
    }
    if (
      soloShutter ||
      (moment?.action === "celebrate" && elapsed >= 0 && elapsed < 3) ||
      (moment?.action === "photo" && elapsed < togetherDuration("photo") && villagePartner(visit)) ||
      !state.sceneReady ||
      state.panel ||
      state.dialogue ||
      state.viewOnly
    ) {
      locomotion.current.speed = 0;
      return;
    }
    let dx = m.input.x,
      dz = m.input.z;
    if (m.path.length) {
      const target = m.path[0],
        distance = Math.hypot(target.x - p.x, target.z - p.z);
      if (distance < 0.09) {
        const path = m.path.slice(1);
        useVillageMotion.setState({ path });
        if (!path.length) {
          pending.current = m.pending;
          useVillageMotion.setState({ pending: null });
        }
      } else {
        dx = (target.x - p.x) / distance;
        dz = (target.z - p.z) / distance;
      }
    }
    let speed = 2.65;
    if (visit.bakeCarry?.phase === "carry") {
      speed = 2.3;
      const friend = visit.players.find((player) => player.id !== visit.role);
      if (m.path.length && visit.bakeCarry.walkAt && visit.role && friend) {
        const gap = Math.hypot(p.x - friend.x, p.z - friend.z);
        const target = carrierStop(visit.bakeCarry, visit.role);
        const friendTarget = carrierStop(visit.bakeCarry, friend.id);
        const ahead = Math.hypot(friend.x - friendTarget.x, friend.z - friendTarget.z) -
          Math.hypot(p.x - target.x, p.z - target.z);
        if (ahead > 0.37 && gap > 1.95)
          speed *= THREE.MathUtils.clamp((2.65 - gap) / 0.7, visit.bakeCarry.guided ? 0 : 0.16, 1);
      }
    }
    const next = moveVillage(p, (dx * speed) / 60, (dz * speed) / 60, deliveryWalkable);
    body.current!.setNextKinematicTranslation({ x: next.x, y: 0, z: next.z });
    locomotion.current.speed = Math.hypot(next.x - p.x, next.z - p.z) * 60;
    if (locomotion.current.speed > 0.03)
      yaw.current = Math.atan2(next.x - p.x, next.z - p.z);
  });
  useAfterPhysicsStep(() => {
    if (body.current) {
      const p = body.current.translation();
      latest.current = { x: p.x, z: p.z };
    }
  });
  const latest = useRef({ x: spawn.x, z: spawn.z });
  useFrame(({ camera, size, gl }, dt) => {
    const game = useGameStore.getState();
    const motion = useVillageMotion.getState();
    const seated = (motion.picnic || banquetSeat) && !motion.path.length;
    if (seated || seatedRole) yaw.current = 0;
    if (game.panel || game.dialogue || seated || seatedRole)
      locomotion.current.speed = 0;
    const p = latest.current;
    const bakingSpot = baking || banquetCounter ? villageBakingSpot(ownRole ?? "host") : null;
    const atCounter = bakingSpot && !motion.path.length &&
      Math.hypot(p.x - bakingSpot.x, p.z - bakingSpot.z) <= 0.25;
    const album = useVillageAlbum.getState().active;
    const shot = album && albumShoot(album.scene);
    const albumAtMark = shot && !motion.path.length && (
      markOption(p, shot, album?.mode === "practice" ? false : ownRole === shot.dresser) !== null ||
      (album?.mode === "practice" && markOption(p, shot, true) !== null)
    );
    if (shot && albumAtMark && locomotion.current.speed < 0.05)
      yaw.current = shot.side > 0 ? 0 : Math.PI;
    if (atCounter && locomotion.current.speed < 0.05) yaw.current = 0;
    const festival = useVillageProjects.getState().view?.festival;
    const festivalPoint = festival?.stage === "photo" ? festivalPhotoPlace(festival) : null;
    const festivalPhoto = festivalPoint && nearProject(p, festivalPoint, 1.45) ? festivalPoint : null;
    if (festivalPhoto && locomotion.current.speed < 0.05) yaw.current = 0;
    villageRender.x = p.x;
    villageRender.z = p.z;
    saveTime.current += dt;
    publishTime.current += dt;
    if (publishTime.current > 0.08) {
      useVillageMotion.setState({
        position: { ...p },
        yaw: yaw.current,
        speed: locomotion.current.speed,
      });
      publishTime.current = 0;
    }
    if (saveTime.current > 0.5 || pending.current) {
      useGameStore.getState().saveVillagePosition(p.x, p.z, yaw.current);
      saveTime.current = 0;
    }
    if (pending.current) {
      const action = pending.current;
      pending.current = null;
      actInVillage(action);
    }
    if (anchor.current) {
      const benchSpot = seatedRole && (windowRole ? rainSeatFor(windowRole) : teaBenchSeat(seatedRole));
      anchor.current.position.set(benchSpot ? benchSpot.x - p.x : 0, 0, benchSpot ? benchSpot.z - p.z : 0);
      anchor.current.rotation.y = turnToward(
        anchor.current.rotation.y,
        yaw.current,
        dt,
        reduced,
      );
    }
    const visit = useVisitsStore.getState();
    const moment = visit.together;
    const photoPartner = moment?.action === "photo" &&
      togetherElapsed(moment, visit.clockOffset) < togetherDuration("photo")
      ? villagePartner(visit)
      : undefined;
    const composition = shot && albumAtMark && (album?.mode === "practice"
      ? { frame: album.practiceFrame }
      : albumComposition(visit.players, shot));
    const outing = visit.outing;
    const picnicPlace = outing?.spot && OUTING_SPOTS[outing.spot];
    const outingHere = !!visit.role && !!picnicPlace && useOutingUI.getState().open && !motion.path.length &&
      atOutingSeat({ ...p, area: "village", speed: locomotion.current.speed }, picnicPlace, visit.role);
    const wideCafe = useOutingUI.getState().wideCafe;
    const activeBake = visit.bakeCarry?.phase;
    const cafeWork = ["oven", "finish-tray", "lift"].includes(activeBake ?? "") &&
      [visit.bakeCarry?.work?.host, visit.bakeCarry?.work?.guest].some((work) =>
        work && ["tray", "icing", "pull"].includes(work.kind) && visitTime() + visit.clockOffset - work.at < 1750);
    const outingFrame = outingHere && outing?.phase === "photo"
      ? (moment?.shot === "outing" && moment.at === outing.pending && togetherElapsed(moment, visit.clockOffset) < 6.2
        ? moment.framing ?? outing.framing : outing.framing) ?? "portrait" : "";
    const cafeHandoff = activeBake === "lift" || activeBake === "finish-tray" || (!banquetCounter &&
      (moment?.action === "stir" || moment?.action === "decorate" || moment?.action === "present") &&
      togetherElapsed(moment, visit.clockOffset) < togetherDuration(moment.action));
    const cafePhase = baking === "practice" ? useCafeWorkshop.getState().practicePhase : moment?.baking;
    const cafeFocus = !photoPartner && atCounter
      ? wideCafe || cafeHandoff || cafeWork ? "wide"
        : activeBake === "oven" || (baking && cafePhase === "ready") ? "oven"
        : baking && cafePhase === "decorate" ? "icing" : "counter"
      : "";
    const focusFood = !photoPartner && !seatedRole && (seated || atCounter);
    const projects = useVillageProjects.getState();
    const { inside } = projects;
    const site = projects.view?.corner.site;
    const spot = site && CORNER_SITES[site];
    const cornerFocus = spot && !motion.path.length && projects.active === "corner" &&
      nearProject(p, { x: spot.x, z: spot.z + 1 }, 1.5) ? spot : null;
    const windowFocus = !motion.path.length && projects.active === "window" && nearProject(p, CAFE_WINDOW_DOOR);
    const partner = villagePartner(visit);
    const eventNow = visitTime() + visit.clockOffset;
    const work = projects.view?.eventWork;
    const recent = (kind: "tray" | "cup") => [work?.host, work?.guest].some((item) =>
      item?.kind === kind && eventNow >= item.at && eventNow - item.at < 5600);
    const still = !motion.path.length && locomotion.current.speed < 0.08;
    const stallFocus = still && projects.active === "festival" && !!festival
      && nearProject(p, EVENT_PLACES.stall, 1.6) && recent("tray");
    const toastFocus = still && partner && (projects.active === "festival" && recent("cup") || (seated && moment?.action === "highfive" && togetherElapsed(moment, visit.clockOffset) < 4))
      && nearProject(p, EVENT_PLACES.picnic, 1.9) && nearProject(partner, EVENT_PLACES.picnic, 1.9);
    const picnicShelter = visit.bakeCarry?.shelter;
    const awningFocus = still && picnicShelter?.packed.host && picnicShelter.packed.guest && nearProject(p, CAFE_AWNING, 1.9);
    const bothTarget = partner && new THREE.Vector3((p.x + partner.x) / 2, 1.02, (p.z + partner.z) / 2);
    const shooting = !!photoPartner || (festivalPhoto && festival?.photoAt && eventNow < festival.photoAt + 12000);
    const wideView = useOutingUI.getState().wideVillage && !shooting && !inside && !shot && !visit.hideDash?.endAt;
    const projectFocus = wideView ? bothTarget || new THREE.Vector3(p.x, 0.9, p.z) :
      awningFocus ? new THREE.Vector3(CAFE_AWNING.x, 0.87, CAFE_AWNING.z - 0.57) : toastFocus ? bothTarget || null :
      stallFocus ? new THREE.Vector3(EVENT_PLACES.stall.x, 0.98, EVENT_PLACES.stall.z - 0.48) :
      festivalPhoto ? new THREE.Vector3(festivalPhoto.x, 1.05, festivalPhoto.z - 0.12) : inside ? new THREE.Vector3(7, 1.04, -5.85) :
      windowFocus ? new THREE.Vector3(7, 1.28, -4.2) :
      cornerFocus ? new THREE.Vector3(cornerFocus.x, 0.72, cornerFocus.z + 0.34) : null;
    const target = projectFocus ?? (shot && albumAtMark
      ? new THREE.Vector3(shot.x, 0.95, shot.z - shot.side * 0.1)
      : picnicPlace && outingHere
        ? new THREE.Vector3(picnicPlace.x, 0.85, (picnicPlace.z + picnicPlace.seatZ) / 2)
      : photoPartner
        ? new THREE.Vector3((p.x + photoPartner.x) / 2, 0.9, (p.z + photoPartner.z) / 2)
        : seatedRole
          ? new THREE.Vector3(windowRole ? RAIN_SEAT.x : TEA_BENCH.x, 1.02, (windowRole ? RAIN_SEAT.z : TEA_BENCH.z) + 0.12)
          : seated
            ? banquetSeat && visit.bakeCarry?.shelter?.underCover
              ? new THREE.Vector3(CAFE_AWNING.x, 0.94, CAFE_AWNING.z - 0.53)
              : new THREE.Vector3(VILLAGE_PICNIC.x, 1.02, VILLAGE_PICNIC.z + 0.66)
            : atCounter
              ? new THREE.Vector3(VILLAGE_BAKING.x + (cafeFocus === "oven" ? visit.bakeCarry && ovenBaker(visit.bakeCarry) === "guest" ? -0.57 : 0.57 : 0),
                cafeFocus === "icing" || cafeFocus === "oven" ? 0.84 : 0.96, VILLAGE_BAKING.z - 0.69)
              : new THREE.Vector3(p.x, 0.9, p.z));
    follow.current.lerp(
      target,
      reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 8),
    );
    camera.position.copy(follow.current).add(wideView ? new THREE.Vector3(0.2, 8.8, 10.2) :
      awningFocus ? new THREE.Vector3(0.35, 2.6, 10.2) : toastFocus || stallFocus ? new THREE.Vector3(0.6, 5.1, 10.2) : festivalPhoto ? new THREE.Vector3(1.1, 4.6, 10.2) : inside ? new THREE.Vector3(0.25, 3.6, 10.2) : shot && albumAtMark
      ? new THREE.Vector3(0.3, 5.4, 9 * shot.side)
      : new THREE.Vector3(focusFood ? 1.4 : 0, focusFood ? 7.8 : 7.2, 10.2));
    camera.lookAt(follow.current);
    const cam = camera as THREE.OrthographicCamera;
    const wideX = partner ? Math.abs(p.x - partner.x) : 0;
    const wideZ = partner ? Math.abs(p.z - partner.z) : 0;
    const zoom = wideView ? Math.min(size.width / Math.max(6.8, wideX + 3), size.height / Math.max(5.7, wideZ * 0.68 + 3.4)) :
      projectFocus ? Math.min(size.width / 4.5, size.height / (inside ? 3.05 : 3.95)) : composition
      ? Math.min(size.width / (composition.frame === 1 ? 5.4 : 4.1),
          size.height / (composition.frame === 1 ? 3.95 : 3.25))
      : cafeFocus === "icing" || cafeFocus === "oven" ? Math.min(size.width / 3.18, size.height / 3.25)
      : cafeFocus === "wide" ? Math.min(size.width / 4.65, size.height / 4.25)
      : outingHere ? Math.min(size.width / (outingFrame === "wide" ? 6 : 4.4), size.height / (outingFrame === "wide" ? 4.65 : 3.85))
      : focusFood ? Math.min(size.width / 3.78, size.height / 3.8)
      : Math.min(size.width / 5, (size.height - 110) / 5.4);
    if (Math.abs(cam.zoom - zoom) > 0.01) {
      cam.zoom = (cafeFocus || wideView || stallFocus || toastFocus) && !reduced
        ? THREE.MathUtils.lerp(cam.zoom, zoom, 1 - Math.exp(-Math.min(dt, 0.1) * 9)) : zoom;
      cam.updateProjectionMatrix();
    }
    if (character !== "melody")
      gl.domElement.dataset.playerCharacter = "kitty";
    gl.domElement.dataset.village = "true";
    gl.domElement.dataset.cafeCamera = cafeFocus;
    gl.domElement.dataset.villageCamera = wideView ? "wide" : stallFocus ? "tray" : toastFocus ? "toast" : "auto";
    gl.domElement.dataset.outingSpot = outingHere && outing?.spot ? outing.spot : "";
    gl.domElement.dataset.outingFrame = outingFrame;
    gl.domElement.dataset.villageX = String(p.x);
    gl.domElement.dataset.villageZ = String(p.z);
    gl.domElement.dataset.villageSpeed = String(locomotion.current.speed);
    gl.domElement.dataset.villageYaw = String(anchor.current?.rotation.y || 0);
    gl.domElement.dataset.villageRoute = String(
      useVillageMotion.getState().path.length,
    );
  });
  return (
    <RigidBody
      ref={body}
      type="kinematicPosition"
      colliders={false}
      position={[spawn.x, 0, spawn.z]}
    >
      <CapsuleCollider args={[0.35, 0.28]} position={[0, 0.65, 0]} />
      <GroundShadow />
      <group ref={anchor} rotation={[0, spawn.yaw, 0]}>
        <Suspense fallback={null}>
          {character === "melody" ? (
            <Melody locomotion={locomotion} holdingCup={!!picnic || banquetSeat || !!seatedRole}
              villageRole={performRole || undefined} practiceBaking={baking === "practice"} practiceAlbum={albumPractice} benchRole={seatedRole}
              picnicRole={(picnic || banquetSeat) && !onRoute && !seatedRole ? ownRole ?? "host" : undefined} />
          ) : (
            <Kitty
              equipment={
                !baking && effect?.kind === "water"
                  ? { ...equipment, item: "watering" }
                  : baking || packed || giving || seatedRole || picnic || banquetSeat
                    ? { ...equipment, item: "none" }
                    : equipment
              }
              holding={picnic || banquetSeat || seatedRole ? "cup" : !baking && (packed || giving) ? "parcel" : undefined}
              animate
              scale={0.78}
              villageRole={performRole || undefined} practiceBaking={baking === "practice"} practiceAlbum={albumPractice}
              benchRole={seatedRole}
              picnicRole={(picnic || banquetSeat) && !onRoute && !seatedRole ? ownRole ?? "host" : undefined}
              locomotion={locomotion}
            />
          )}
        </Suspense>
        {ownRole && <><VillageEventProp role={ownRole} /><ShelteredPicnicCarry role={ownRole} /></>}
        {ownRole && (
          <Html center position={[0, seatedRole ? 2.45 : 2.02, 0]} zIndexRange={[5, 1]}>
            <VillageSpeech role={ownRole} />
          </Html>
        )}
      </group>
    </RigidBody>
  );
}
function GuideSegment({ from, to }: {
  from?: { x: number; z: number };
  to: { x: number; z: number };
}) {
  const ribbon = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!ribbon.current) return;
    const start = from ?? villageRender;
    const dx = to.x - start.x, dz = to.z - start.z;
    ribbon.current.position.set((to.x + start.x) / 2, 0.075, (to.z + start.z) / 2);
    ribbon.current.rotation.y = Math.atan2(dx, dz);
    ribbon.current.scale.z = Math.hypot(dx, dz);
  });
  return <group ref={ribbon} scale-z={0}>
    <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={() => null} frustumCulled={false}>
      <planeGeometry args={[0.13, 1]} />
      <meshBasicMaterial color="#862f6c" />
    </mesh>
    <mesh position-y={0.002} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null} frustumCulled={false}>
      <planeGeometry args={[0.05, 1]} />
      <meshBasicMaterial color="#ffe3a5" />
    </mesh>
  </group>;
}

function Destination() {
  const path = useVillageMotion((s) => s.path);
  const pending = useVillageMotion((s) => s.pending);
  const baking = useVillageMotion((s) => s.baking);
  const phase = useVisitsStore((s) => s.bakeCarry?.phase);
  const role = useVisitsStore((s) => s.role);
  const underAwning = useVisitsStore((s) => !!(s.bakeCarry?.shelter?.packed.host && s.bakeCarry.shelter?.packed.guest));
  const placeSetting = useVisitsStore(useShallow((s) => {
    if (!s.role || !["serve", "toast", "close-picnic"].includes(s.bakeCarry?.phase ?? "")) return null;
    if (s.bakeCarry?.shelter?.underCover && serviceSeated(s.bakeCarry, s.players.find((player) => player.id === s.role))) return null;
    return settingSeat(s.bakeCarry, s.role);
  }));
  const projectRoute = useVillageProjects((s) => s.route);
  const cafe = !!baking || phase === "recipe" || phase === "oven" || phase === "lift";
  const cafeSpot = cafe ? villageBakingSpot(role ?? "host") : null;
  const end = path.at(-1) ?? cafeSpot ?? placeSetting;
  if (!end) return null;
  const matches = (spot: typeof end | null) => spot && Math.hypot(end.x - spot.x, end.z - spot.z) < 0.08;
  const label = matches(cafeSpot) ? "Your café spot"
    : pending === "picnic" || pending === "practice-picnic" ? "Your picnic seat"
    : matches(placeSetting) ? underAwning ? "Your spot under the awning" : "Your place setting"
    : matches(projectRoute) ? projectRoute?.label : null;
  return <>
    {label && path.map((point, i) => <GuideSegment key={`${point.x},${point.z}`} from={path[i - 1]} to={point} />)}
    <mesh position={[end.x, 0.037, end.z]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <ringGeometry args={[0.24, 0.36, 28]} />
      <meshBasicMaterial color={label ? "#972970" : "#c57b9f"} />
    </mesh>
    {label && <Html center position={[end.x, path.length ? 0.32 : 0.10, end.z]} zIndexRange={[5, 1]} style={{ pointerEvents: "none" }}>
      <span className="village-route-marker" data-guided-route={path.length > 0 ? "walking" : "arrived"}>{label}</span>
    </Html>}
  </>;
}
function VillageRain() {
  const rain = useRef<THREE.InstancedMesh>(null);
  const drop = useMemo(() => new THREE.Object3D(), []);
  const reduced = useReducedMotion();
  useFrame(({ clock }) => {
    const mesh = rain.current;
    if (!mesh) return;
    const inside = useVillageProjects.getState().inside;
    const shade = !!useVisitsStore.getState().bakeCarry?.shelter;
    mesh.position.set(villageRender.x, 0, villageRender.z);
    for (let i = 0; i < mesh.count; i++) {
      const fall = reduced ? 0 : clock.elapsedTime * 0.45;
      drop.position.set(
        ((i * 29 % 101) / 101 - 0.5) * 9,
        5 - ((i * 47 / 103 + fall) % 1) * 5,
        ((i * 13 % 89) / 89 - 0.5) * 8,
      );
      const x = mesh.position.x + drop.position.x, z = mesh.position.z + drop.position.z;
      const underAwning = shade && Math.abs(x - CAFE_AWNING.x) < 1.8 && z > -4.2 && z < -1.51;
      const underWindow = Math.abs(x - RAIN_SEAT.x) < 1.55 && Math.abs(z - RAIN_SEAT.z) < 0.65 && drop.position.y < 2.23;
      drop.scale.setScalar(underAwning || underWindow || (inside && x > 4.88 && x < 9.12 && z > -7.55 && z < -4.45) ? 0 : 1);
      drop.updateMatrix();
      mesh.setMatrixAt(i, drop.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={rain} args={[undefined, undefined, 40]} frustumCulled={false}>
      <cylinderGeometry args={[0.007, 0.007, 0.14, 4]} />
      <meshBasicMaterial color="#91aabd" transparent opacity={0.65} />
    </instancedMesh>
  );
}

function VillagePhotoCapture() {
  const { gl, scene } = useThree();
  const camera = useThree(s => s.camera);
  useEffect(() => {
    const capture = () => {
      gl.render(scene, camera);
      return gl.domElement.toDataURL("image/png");
    };
    villagePhoto.capture = capture;
    return () => { villagePhoto.capture = null; };
  }, [gl, scene, camera]);
  return null;
}

function SavedPipPlate() {
  const plate = useVillageProjects((s) => s.view?.pipPlate);
  const roomId = useVisitsStore((s) => s.roomId);
  if (!plate) return null;
  return pipLeftAReply(plate, roomId) ? <PipGardenReply key={plate.id} />
    : <PipPicnicPlate recipe={plate.recipe} sundae={plate.sundae} glaze={plate.icing} />;
}

export function VillageScene() {
  const night = useVisitsStore((s) => activeNightDash(s.hideDash));
  const liveWeather = useVisitsStore((s) => s.role
    ? s.bakeCarry?.shelter && s.bakeCarry.phase !== "done" ? "rain" : s.together?.weather
    : null);
  const lanternShoot = useVillageAlbum(s => s.active?.scene === "lanterns");
  const festivalEvening = useVillageProjects((s) => s.active === "festival" && s.view?.festival?.decor && s.view.festival.stage !== "done");
  const windowRain = useWindowSeatRain();
  const weather = windowRain ? "rain" : lanternShoot || festivalEvening ? "sunset" : liveWeather;
  const sky = night ? "#35364f" : weather === "sunset" ? "#edc4c7" : weather === "rain" ? "#cdd7e5" : "#e9eddd";
  return (
    <>
      <color attach="background" args={[sky]} />
      <fog attach="fog" args={[sky, night ? 17 : 28, night ? 45 : 65]} />
      <CozyLights night={night} evening={weather === "sunset"} rainy={weather === "rain"} />
      <VillagePhotoCapture />
      {!night && weather === "rain" && <VillageRain />}
      <OrthographicCamera
        makeDefault
        position={[0, 13, 15]}
        zoom={50}
        near={0.1}
        far={100}
      />
      <Landscape night={night} dusk={night || weather === "sunset"} />
      <VillagePathDetails night={night} />
      {night && <VillageNightDetails />}
      <VillageLanterns />
      <VillageAlbumSet />
      {!night && <PicnicOutingScene />}
      {!night && <MeetupMarker />}
      <VillageClueRibbons />
      <Player />
      <Destination />
      <BakeCarryScene />
      <SavedPipPlate />
      <DashBell />
      <VisitAvatars />
    </>
  );
}
