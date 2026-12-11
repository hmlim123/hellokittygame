import { createPortal, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { atOutingSeat, OUTING_SPOTS } from "../../shared/picnic-outing.mjs";
import { atServiceSpot, isBakeActive, serviceCounter } from "../../shared/bake-carry.mjs";
import { ICING_COLORS, WORK_HANDOFF_MS, type VillageWork } from "../game/village-work";
import { PicnicBouquet } from "./VillageWorkProps";
import { assetUrl } from "../game/assets";
import { CAFE_ACTIONS, isCafeAction, useCafeWorkshop } from "../game/cafe-workshop";
import { useVillageAlbum } from "../game/village-album";
import { visitTime } from "../game/visit-clock";
import { atVillageBakingSpot, useVillageMotion, villageBakingSpot } from "../game/village-motion";
import { CafeCookies } from "./CafeWorktop";
import { useVisitsStore, type VisitPlayer } from "../game/visits";
import { togetherDuration, togetherElapsed } from "../game/village-together";
import { registerSharedTrayGrip } from "./shared-tray-grips";
import { useReducedMotion } from "./use-reduced-motion";

export function VillagePerformance({
  hero,
  role,
  style,
  practice = false,
  practiceAlbum = false,
}: {
  hero: THREE.Group;
  role: VisitPlayer["id"];
  style: string;
  practice?: boolean;
  practiceAlbum?: boolean;
}) {
  const library = useGLTF(assetUrl(`assets/together-motion/${style}.glb`));
  const reduced = useReducedMotion();
  const canvas = useThree(s => s.gl.domElement);
  const attribute = `${role}Together`;
  const host = role === "host",
    melody = style === "melody";
  const [propAction, setPropAction] = useState("");
  const prop = useRef("");
  const position = useMemo(() => new THREE.Vector3(), []);
  const rotation = useMemo(() => new THREE.Quaternion(), []);
  const flowers = useVisitsStore((s) => s.outing?.flowers);
  const icing = useVisitsStore((s) => s.bakeCarry?.icing && ICING_COLORS[s.bakeCarry.icing as string]);
  const mixing = propAction === "stir";
  const cutting = propAction === "cut";
  const decorating = propAction === "decorate";
  const presenting = propAction === "present" || propAction === "oven-tray";
  const rig = hero.userData.blender;
  const model = rig.model as THREE.Group;
  const eyes = useMemo(() => ["Eye_left", "Eye_right"].map((name) =>
    model.getObjectByName(name) as THREE.Mesh | undefined), [model]);
  const animation = useMemo(() => {
    const mixer = new THREE.AnimationMixer(model);
    const clips = Object.fromEntries(
      library.animations.map((source) => {
        const clip = source.clone();
        clip.tracks = clip.tracks.filter((track) =>
          model.getObjectByName(track.name.split(".")[0]),
        );
        for (const track of clip.tracks) {
          const [name, property] = track.name.split(".");
          const pivot = model.getObjectByName(name)?.parent;
          if (
            property === "position" &&
            pivot &&
            /^(Idle_|Walk_)/.test(pivot.name)
          ) {
            for (let i = 0; i < track.values.length; i++) {
              track.values[i] -= pivot.position.getComponent(i % 3);
            }
          }
        }
        return [clip.name, mixer.clipAction(clip)];
      }),
    );
    const present = clips.togetherPresent?.getClip().clone();
    if (present) {
      present.name = "SharedTrayGrip";
      present.tracks = present.tracks.filter((track) => /CTRL_Arm_[LR]\./.test(track.name));
      clips.sharedTrayGrip = mixer.clipAction(present);
    }
    return { mixer, clips, current: null as THREE.AnimationAction | null };
  }, [model, library]);
  const grip = useMemo(() => {
    const socket = new THREE.Group();
    const source = library.scene.getObjectByName("Together_Grip_R");
    if (source) socket.position.copy(source.position);
    return socket;
  }, [library]);
  const leftGrip = useMemo(() => {
    const socket = new THREE.Group();
    const source = library.scene.getObjectByName("Together_Grip_L");
    if (source) socket.position.copy(source.position);
    return socket;
  }, [library]);
  useEffect(() => {
    const left = model.getObjectByName("CTRL_Arm_L");
    const right = model.getObjectByName("CTRL_Arm_R");
    if (!left || !right) return;
    left.add(leftGrip);
    right.add(grip);
    const unregister = registerSharedTrayGrip(canvas, role, [leftGrip, grip]);
    return () => {
      unregister();
      leftGrip.removeFromParent();
      grip.removeFromParent();
    };
  }, [grip, leftGrip, model, canvas, role]);
  useEffect(
    () => () => {
      animation.mixer.stopAllAction();
      animation.mixer.uncacheRoot(model);
      delete hero.userData.villagePerformance;
      delete canvas.dataset[attribute];
      delete canvas.dataset[`${attribute}Phase`];
      delete canvas.dataset[`${attribute}Work`];
      delete canvas.dataset[`${attribute}Expression`];
      hero.rotation.set(0, 0, 0);
    },
    [animation, model, hero, canvas, attribute],
  );

  // Run after each avatar's normal pose update. The village still owns movement
  // and outfits, and both browsers sample the same server-started performance.
  useFrame(({ camera }) => {
    const visit = useVisitsStore.getState();
    const moment = visit.together;
    const partner = visit.players.find((player) => player.id !== role);
    const workshop = useCafeWorkshop.getState();
    const own = useVillageMotion.getState();
    const replay = practice ? workshop.rehearsal : moment;
    const cafeKind = replay?.action;
    const cafeElapsed = practice
      ? replay ? (visitTime() - replay.at) / 1000 : Infinity
      : moment ? togetherElapsed(moment, visit.clockOffset) : Infinity;
    const player = visit.players.find((p) => p.id === role);
    const spot = villageBakingSpot(role);
    const atCounter = practice
      ? own.baking === "practice" && !own.path.length &&
        Math.hypot(own.position.x - spot.x, own.position.z - spot.z) <= 0.3
      : !!player && atVillageBakingSpot(player);
    const shared = !practice && partner?.connected && (!partner.area || partner.area === "village");
    const cafePerformance = atCounter && isCafeAction(cafeKind) && cafeElapsed >= 0 &&
      cafeElapsed < CAFE_ACTIONS[cafeKind].seconds &&
      (practice || (shared && CAFE_ACTIONS[cafeKind].actor === role));
    const preview = workshop.motion;
    const previewElapsed = preview ? (visitTime() - preview.at) / 1000 : Infinity;
    const localPreview = atCounter && !!preview && previewElapsed < 1.15 &&
      (practice || (visit.role === role && own.baking === "shared" && CAFE_ACTIONS[preview.action].actor === role));
    const cafe = cafePerformance ? cafeKind : localPreview ? preview.action : undefined;
    const album = practiceAlbum ? useVillageAlbum.getState().active : null;
    const soloPhoto = album?.mode === "practice" && album.shutterAt !== null;
    const outing = visit.outing;
    const outingSpot = outing?.spot && OUTING_SPOTS[outing.spot];
    const atPicnic = !!outingSpot && atOutingSeat(player, outingSpot, role);
    const outingShot = moment?.shot === "outing" && moment.at === outing?.pending && cafeElapsed < 6.2;
    const outingPreview = shared && outing?.phase === "photo" && atPicnic && !outingShot && !!outingSpot &&
      atOutingSeat(partner, outingSpot, host ? "guest" : "host");
    const atBakeSpot = atServiceSpot(player, serviceCounter(role), 0.64);
    const work = !practice && !practiceAlbum && shared && !outingShot
      ? atBakeSpot && isBakeActive(visit.bakeCarry) ? visit.bakeCarry?.work?.[role] as VillageWork | undefined
        : atPicnic && !outing?.saved ? outing?.work?.[role] : undefined
      : undefined;
    const workElapsed = work ? (visitTime() + visit.clockOffset - work.at) / 1000 : Infinity;
    const workLength = work?.kind === "pull" || work?.kind === "flowers" ? WORK_HANDOFF_MS / 1000 : 1.4;
    const busy = work && workElapsed >= 0 && workElapsed < workLength ? work.kind : null;
    const workAction = busy === "mix" ? "stir" : busy === "icing" ? "decorate" : busy ? "present" : undefined;
    const carrying = shared && isBakeActive(visit.bakeCarry) && visit.bakeCarry?.phase === "carry" && !visit.bakeCarry.dropped;
    const photoPreview = outingPreview && !busy;
    const kind = soloPhoto || photoPreview ? "photo"
      : workAction ?? cafe ?? (!practice && !practiceAlbum && !isCafeAction(moment?.action) ? moment?.action : undefined);
    const elapsed = soloPhoto ? (visitTime() - album.shutterAt!) / 1000 : photoPreview ? 1
      : busy ? workElapsed : cafePerformance ? cafeElapsed : localPreview ? 1 + previewElapsed : cafeElapsed;
    const photoPose = soloPhoto ? album.pose : photoPreview ? outing.expressions?.[role] ?? outing.pose : moment?.expressions?.[role] ?? moment?.pose;
    const active = cafe || busy || ((shared || soloPhoto) && kind && kind !== "cancel" && elapsed >= 0 &&
      elapsed < togetherDuration(kind));
    const nextProp = carrying ? "" : busy ? busy === "flowers" ? "flowers" : busy === "pull" ? "oven-tray"
      : workAction === "present" ? "" : workAction ?? ""
      : !cafePerformance && cafe === "decorate" && workshop.draft.iced === 0 ? "cut" : cafe ?? "";
    if (prop.current !== nextProp) {
      prop.current = nextProp;
      setPropAction(nextProp);
    }
    const dance = kind === "celebrate";
    const photo = kind === "photo";
    const held =
      rig.heldAttachment ||
      (hero.userData.equipment?.item &&
        hero.userData.equipment.item !== "none");
    const danceClip = melody
      ? hero.userData.melody.actions.dance?.getClip()
      : (held
          ? rig.actions.danceHeld || rig.actions.dance
          : rig.actions.dance
        )?.getClip();
    const clip =
      kind === "highfive"
        ? host
          ? "togetherHighfiveR"
          : "togetherHighfiveL"
        : kind === "stir"
          ? "togetherStir"
          : kind === "decorate"
            ? "togetherDecorate"
            : kind === "present"
              ? "togetherPresent"
              : "togetherWave";
    const action = carrying ? animation.clips.sharedTrayGrip : !active
      ? null
      : dance && danceClip
        ? animation.mixer.clipAction(danceClip)
        : animation.clips[clip];
    if (animation.current !== action) {
      animation.current?.stop();
      action?.reset().play();
      animation.current = action;
      hero.userData.villagePerformance = !!action && !carrying;
      if (!action || carrying) {
        delete canvas.dataset[attribute];
        delete canvas.dataset[`${attribute}Phase`];
        hero.rotation.set(0, 0, 0);
      }
    }
    if (busy) canvas.dataset[`${attribute}Work`] = busy;
    else delete canvas.dataset[`${attribute}Work`];
    if (action && kind === "photo" && photoPose) canvas.dataset[`${attribute}Expression`] = photoPose;
    else delete canvas.dataset[`${attribute}Expression`];
    if (!action) return;
    const duration = action.getClip().duration;
    if (carrying) {
      action.paused = true;
      action.time = duration * 0.44;
      animation.mixer.update(0);
      for (const mesh of rig.morphs || []) {
        const index = mesh.morphTargetDictionary.EmptyRest;
        if (index !== undefined) mesh.morphTargetInfluences[index] = 0;
      }
      delete canvas.dataset[attribute];
      return;
    }
    if (!kind) return;
    const time = dance
      ? (elapsed * duration) / togetherDuration(kind)
      : kind === "highfive"
        ? Math.max(0, elapsed - 0.6)
        : busy ? elapsed * duration / workLength : elapsed;
    action.paused = true;
    action.time = reduced
      ? cafe || busy
        ? duration * 0.43
        : dance || kind === "wave"
          ? duration * 0.33
          : duration - 0.001
      : photo
        ? photoPose === "wave"
          ? 1
          : duration - 0.001
        : Math.min(time, duration - 0.001);
    animation.mixer.update(0);
    if (photo) {
      if (melody) {
        eyes.forEach((eye, index) => {
          const blink = eye?.morphTargetDictionary?.Blink;
          if (blink !== undefined && eye?.morphTargetInfluences)
            eye.morphTargetInfluences[blink] = photoPose === "wink" && index === 1 ? 1 : 0;
        });
      } else rig.resetEyes?.(photoPose === "wink");
    }
    canvas.dataset[attribute] = dance ? "dance" : kind;
    if (dance || cafe || busy) canvas.dataset[`${attribute}Phase`] = String(elapsed);
    else delete canvas.dataset[`${attribute}Phase`];
    hero.rotation.set(
      0,
      0,
      photo && photoPose === "lean" ? (host ? -0.08 : 0.08) : 0,
    );
    if (
      hero.parent &&
      (photo || busy || (kind === "highfive" && partner && !reduced))
    ) {
      hero.getWorldPosition(position);
      const target = photo ? camera.position : busy
        ? (atPicnic && outingSpot ? outingSpot :
          { x: busy === "oven" || busy === "pull" ? (host ? 7.74 : 6.26) : 7, z: -2.23 })
        : partner!;
      const direction = Math.atan2(
        target.x - position.x,
        target.z - position.z,
      );
      hero.parent.getWorldQuaternion(rotation);
      position.set(0, 0, 1).applyQuaternion(rotation);
      const amount = photo || busy
        ? 1
        : THREE.MathUtils.smoothstep(elapsed, 0, 0.6) *
          (1 - THREE.MathUtils.smoothstep(elapsed, 3.6, 4));
      const turn = direction - Math.atan2(position.x, position.z);
      hero.rotation.y = Math.atan2(Math.sin(turn), Math.cos(turn)) * amount;
    }
    const occupied = !!(cafe || busy);
    if (occupied && !reduced) {
      const progress = time / duration;
      const envelope =
        THREE.MathUtils.smoothstep(progress, 0.125, 0.333) *
        (1 - THREE.MathUtils.smoothstep(progress, 0.417, 0.875));
      for (const mesh of rig.morphs || []) {
        const index = mesh.morphTargetDictionary.EmptyRest;
        if (index !== undefined)
          mesh.morphTargetInfluences[index] = 1 - envelope;
      }
    }
  });
  return (
    <>
      {mixing &&
        createPortal(
          <mesh position={[0, -0.07, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.22, 12]} />
            <meshStandardMaterial color="#bd9478" />
          </mesh>,
          grip,
        )}
      {cutting &&
        createPortal(
          <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.087, 0.023, 9, 18]} />
            <meshStandardMaterial color="#a48cba" />
          </mesh>,
          grip,
        )}
      {decorating &&
        createPortal(
          <mesh position={[0, 0.04, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.095, 0.28, 16]} />
            <meshStandardMaterial color="#bd558d" />
          </mesh>,
          grip,
        )}
      {propAction === "flowers" && flowers && createPortal(
        <group position={[0, 0.055, 0]} scale={0.74}><PicnicBouquet flowers={flowers} /></group>, grip,
      )}
      {presenting &&
        createPortal(
          <group position={[0, -0.04, 0]}>
            <mesh>
              <boxGeometry args={[0.45, 0.035, 0.27]} />
              <meshStandardMaterial color="#f2c4d2" />
            </mesh>
            <group position={[0, 0.022, 0]} scale={0.36}>
              <CafeCookies icingColor={propAction === "oven-tray" ? icing : undefined} />
            </group>
          </group>,
          grip,
        )}
    </>
  );
}
