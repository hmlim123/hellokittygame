import { PicnicOuting } from "./PicnicOuting";
import { useOutingUI } from "../game/picnic-outing";
import { playingBakeCarry } from "./BakeCarry";
import { OUTING_SPOTS } from "../../shared/picnic-outing.mjs";
import { validVisitDestination, VISIT_DESTINATIONS } from "../../shared/visit-destinations.mjs";
import { serviceCounter, serviceSeat } from "../../shared/bake-carry.mjs";
import { projectStand } from "../../shared/village-projects.mjs";
import { useShallow } from "zustand/react/shallow";
import { hideDashHeld, isHideDashActive } from "../../shared/hide-dash.mjs";
import { useEffect, useRef, useState } from "react";
import { ActivityAction, ActivityPicker } from "./ActivityPicker";
import { VillageProjectEntries } from "./VillageProjects";
import { useVillageProjects } from "../game/village-projects";
import { ThumbControl } from "./ThumbControl";
import { useGameStore } from "../game/store";
import {
  actInVillage,
  atVillageBakingSpot,
  canTapVillage,
  cafePicnicPrompt,
  nearbyVillageAction,
  nearbyProjectAction,
  openVillageBaking,
  useVillageInput,
  useVillageMotion,
  walkToVillageCompanion,
} from "../game/village-motion";
import {
  VILLAGE_ACTIONS,
  VILLAGE_PICNIC,
  VILLAGE_PLACES,
  villageGoal,
  villageKeepsakes,
  VILLAGE_KEEPSAKES,
  type VillageSpot,
} from "../game/village";
import { PhotoAlbum } from "./PhotoAlbum";
import { useVillageAlbum } from "../game/village-album";
import { openVillageAlbum } from "../game/village-album-entry";
import { Dialog } from "./Dialog";
import { VillageBaking, VillagePicnic } from "./VillageFood";
import { BenchTeaControls } from "./BenchTea";
import { useVisitsStore, villagePartner, visitPartnerName } from "../game/visits";

export function VillageGuide() {
  const guest = useVillageMotion((s) => s.guestVisit);
  const ready = useGameStore((s) => s.sceneReady && !s.panel && !s.dialogue);
  const following = useVillageMotion((s) => !!(s.baking || s.picnic));
  const destination = useVisitsStore((s) => {
    if (following || s.activityBreak || s.status !== "online" || isHideDashActive(s.hideDash)) return null;
    const other = villagePartner(s);
    const id = other?.destination;
    return other && validVisitDestination(id) ? id as keyof typeof VISIT_DESTINATIONS : null;
  });
  const partner = useVisitsStore((s) => {
    if (s.status !== "online") return null;
    const other = s.players.find((p) => p.id !== s.role && p.connected);
    if (!other) return null;
    const name = visitPartnerName(other);
    if (other.area === "hidden" || isHideDashActive(s.hideDash)) return `${name} is playing Hide & Dash.`;
    if (other.area === "home") return `${name} is at Nancy’s house. Walk to the pink roof to go inside.`;
    if (other.area === "story") return `${name} is reading a story. You can explore while you wait.`;
    if (destination) return `${name} is heading to ${VISIT_DESTINATIONS[destination].label}.`;
    if (s.outing && !s.outing.saved && other.outingId === s.outing.id) {
      const spot = s.outing.spot && OUTING_SPOTS[s.outing.spot];
      return spot ? `${name} is getting ready for a picnic at ${spot.name}. Tap Join picnic to meet up.`
        : `${name} is planning a picnic. Tap Help plan the picnic to join in.`;
    }
    const nearby = [...VILLAGE_PLACES, { ...VILLAGE_PICNIC, name: "the picnic table" }]
      .find((place) => Math.hypot(other.x - place.x, other.z - place.z) < 2.4);
    return `${name} is ${nearby ? `near ${nearby.name}` : "in the village"}. Walk over or pick an activity together.`;
  });
  const progress = useGameStore((s) => s.cozy.village),
    goal = villageGoal(progress),
    packed = useGameStore((s) => !!s.cozy.cookie.packed);
  return (
    <div className="village-guide">
      <p>
        {partner
          ? partner
          : guest
            ? "You’re visiting Nancy. Say hello, help her flowers, or share a little picnic. ♡"
            : packed
              ? "Your cookie is ready. Bring it to Momo or Pip. ♡"
              : goal.text}
      </p>
      {destination && <button className="visit-follow" disabled={!ready}
        onClick={() => {
          const role = useVisitsStore.getState().role ?? "host";
          const place = VISIT_DESTINATIONS[destination];
          const point = destination === "cafe" ? serviceCounter(role)
            : destination === "picnic" ? serviceSeat(role)
              : destination === "garden" || destination === "stall" ? projectStand(place, role) : place;
          useVillageMotion.getState().walkTo(point);
        }}>Walk there too</button>}
      <details>
        <summary>A gentle hint</summary>
        <p>
          Tap open ground to walk there, tap a friend to visit, or use the thumb
          control below. Your home has a pink roof on the left; the café has a
          striped awning on the right.
        </p>
        {goal.action && !guest && !partner && (
          <button
            onClick={() => {
              const o = VILLAGE_ACTIONS.find((o) => o.id === goal.action);
              if (o) useVillageMotion.getState().walkTo(o, goal.action!);
            }}
          >
            Walk there ♡
          </button>
        )}
      </details>
    </div>
  );
}
export function VillageControls() {
  const [practicePicker, setPracticePicker] = useState(false);
  const practiceTrigger = useRef<HTMLButtonElement>(null);
  const bakePlaying = useVisitsStore(playingBakeCarry);
  const cafePrompt = useVisitsStore(cafePicnicPrompt);
  const guidedWalk = useVisitsStore((s) => s.bakeCarry?.phase === "carry" && s.bakeCarry.guided && !!s.bakeCarry.walkAt);
  const cafeWorkshop = useVillageProjects((s) => s.inside);
  const projectsAvailable = useVillageProjects((s) => !!s.view && !s.unavailable);
  const projectView = useVillageProjects((s) => s.view);
  const projectSending = useVillageProjects((s) => s.sending);
  const visit = useVisitsStore(useShallow((s) => ({ role: s.role, status: s.status, players: s.players })));
  const dashPlaying = useVisitsStore((s) => isHideDashActive(s.hideDash));
  const held = useVisitsStore((s) => !!s.activityBreak || hideDashHeld(s.hideDash, s.role));
  useVillageInput();
  const outingOpen = useOutingUI((s) => s.open);
  const inVisit = useVisitsStore((s) => !!s.role);
  const outing = outingOpen && inVisit;
  useEffect(() => {
    if (!inVisit && outingOpen) useOutingUI.setState({ open: false, placing: false });
  }, [inVisit, outingOpen]);
  useEffect(() => () => useOutingUI.setState({ open: false, placing: false }), []);
  const album = useVillageAlbum((s) => !!s.active);
  useEffect(() => () => useVillageAlbum.getState().close(), []);
  const partner = useVisitsStore((s) => s.status === "online" ? villagePartner(s) : undefined);
  const canBakeTogether = useVisitsStore((s) => s.togetherAvailable);
  const benchSeated = useVisitsStore((s) => !!s.role && !!s.benchTea?.seated[s.role]);
  const p = useVillageMotion((s) => s.position),
    near = nearbyVillageAction(p),
    ready = useGameStore((s) => s.sceneReady),
    open = useGameStore((s) => s.openPanel),
    picnic = useVillageMotion((s) => !!s.picnic),
    baking = useVillageMotion((s) => s.baking),
    packed = useGameStore((s) => !!s.cozy.cookie.packed),
    v = useGameStore((s) => s.cozy.village),
    goal = villageGoal(v),
    next = VILLAGE_ACTIONS.find((o) => o.id === (goal.action || "cafe")),
    deliver = !partner && packed && !near;
  const project = nearbyProjectAction(p, visit, projectView);
  const context = project?.label ?? (near?.id === "cafe" ? cafePrompt === "plan-menu" ? "Plan a picnic"
    : cafePrompt === "waiting" ? "Picnic invitation sent"
    : cafePrompt === "accept" && partner ? `Join ${visitPartnerName(partner)} at the café`
    : canBakeTogether && partner && atVillageBakingSpot(partner) ? `Join ${visitPartnerName(partner)}` : "Start baking"
    : near?.id === "picnic" ? "Take your seat" : near?.label);
  if (cafeWorkshop) return null;
  if (dashPlaying || bakePlaying) return held || guidedWalk ? null : (
    <div className={`village-controls ${bakePlaying ? "bake-carry-steer" : "hide-dash-steer"}`}>
      <div className="village-steer">
        <ThumbControl mode="village" />
        <span>Hold to walk</span>
      </div>
    </div>
  );
  return (
    <>
      {benchSeated ? <BenchTeaControls /> : outing ? <PicnicOuting /> : picnic ? <VillagePicnic /> : baking ? <VillageBaking /> : album ? <PhotoAlbum /> : (
        <div className="village-controls">
          <div className="village-steer">
            <ThumbControl mode="village" />
            <span>Hold to walk</span>
          </div>
          <div className="village-actions" onClickCapture={(event) => {
            if (event.detail && !canTapVillage()) event.stopPropagation();
          }}>
            <button
              className="primary village-context"
              disabled={!ready || picnic || (project ? projectSending : near?.id === "cafe" && cafePrompt === "waiting")}
              onClick={() => {
                if (project) actInVillage();
                else if (deliver) {
                  const friend = VILLAGE_ACTIONS.find((o) => o.id === "momo")!;
                  useVillageMotion.getState().walkTo(friend, "momo");
                } else if (near) actInVillage();
                else if (partner) walkToVillageCompanion(partner);
                else if (next) useVillageMotion.getState().walkTo(next, next.id);
              }}
              aria-keyshortcuts="E"
            >
              {project ? context : deliver
                ? "Bring your cookie to Momo"
                : near
                  ? context
                  : partner
                    ? `Walk to ${partner.name}`
                    : next?.id === "momo"
                      ? "Walk to Momo"
                      : next?.id === "pip"
                        ? "Walk to Pip"
                        : next?.id === "home"
                          ? "Walk home"
                          : "Walk to the café"}{" "}
              <span aria-hidden="true">♡</span>
            </button>
            <div className="village-small-actions">
              {(!partner || !canBakeTogether) && <button className="activity-launch" ref={practiceTrigger} disabled={!ready}
                aria-haspopup="dialog" aria-expanded={practicePicker} onClick={() => {
                  useVillageMotion.getState().stop();
                  setPracticePicker(true);
                }}>
                {partner ? "Practice activities" : "Activities"}
              </button>}
              <button disabled={!ready} onClick={() => open("village")}>
                Places & memories
              </button>
              <button disabled={!ready} onClick={() => open("visits")}>
                Private visits ♡
              </button>
            </div>
          </div>
        </div>
      )}
      {practicePicker && !picnic && !baking && !album && !outing && <ActivityPicker
        onClose={() => setPracticePicker(false)}
        returnFocus={practiceTrigger.current}
        description="Play on your own while your friend is away."
        groups={{
          village: projectsAvailable ? <VillageProjectEntries only={["corner", "mail"]} onOpen={() => setPracticePicker(false)} /> : undefined,
          food: <>
            <ActivityAction title="Practice with Momo" description="Mix the dough, let Momo decorate, and learn when the cookies are ready."
              onClick={() => { setPracticePicker(false); openVillageBaking("practice", true); }} />
            <ActivityAction title="Practice baking" description="Bake a batch of cookies and set up a picnic."
              onClick={() => { setPracticePicker(false); openVillageBaking("practice"); }} />
          </>,
          photos: <ActivityAction title="Practice photo album" description="Set up and take three village photos."
            onClick={() => { setPracticePicker(false); openVillageAlbum("practice"); }} />,
        }}
      />}
      {!picnic && !baking && !album && !outing && <p className="village-input-note">
        Tap a place to walk there · Arrow keys / WASD also work
      </p>}
    </>
  );
}
export function VillagePanel() {
  const v = useGameStore((s) => s.cozy.village),
    mode = useGameStore((s) => s.mode),
    close = useGameStore((s) => s.closePanel),
    keepsakes = villageKeepsakes(v);
  return (
    <Dialog title="Your village" onClose={close} className="village-dialog">
      <span className="eyebrow">SMALL PLACES. LOVELY MEMORIES.</span>
      <h2>Your little village.</h2>
      <div className="village-place-grid">
        {VILLAGE_PLACES.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              close();
              if (mode !== "village") {
                useGameStore.getState().enterVillage();
                return;
              }
              useVillageMotion
                .getState()
                .walkTo(
                  p,
                  p.id === "home" || p.id === "cafe" ? p.id : undefined,
                );
            }}
          >
            <span aria-hidden="true">{p.icon}</span>
            <strong>{p.name}</strong>
            <small>
              {mode === "village" ? "Walk here" : "Visit the village"}
            </small>
          </button>
        ))}
      </div>
      <h3>A home made by Nancy</h3>
      <p>
        Bring a little piece of the village home. Choose a neat spot for each
        keepsake.
      </p>
      {VILLAGE_KEEPSAKES.map((item) => {
        const owned = keepsakes.some((k) => k.id === item.id);
        return (
          <article
            className="village-memory"
            key={item.id}
            data-village-keepsake={item.id}
            data-owned={owned}
          >
            <span aria-hidden="true">{item.icon}</span>
            <div>
              <h3>{item.title}</h3>
              <p>
                {owned
                  ? item.memory
                  : item.id === "welcome"
                    ? "Say hello to Momo by the café."
                    : item.id === "flowers"
                      ? "Help Pip’s three flower beds bloom."
                      : "Bake a cookie and bring it to Momo yourself."}
              </p>
              {owned && (
                <div
                  className="village-placement"
                  role="group"
                  aria-label={"Place " + item.title}
                >
                  {(["window", "nook", "table"] as VillageSpot[]).map(
                    (spot) => (
                      <button
                        key={spot}
                        aria-pressed={v.placed[item.id] === spot}
                        onClick={() =>
                          useGameStore
                            .getState()
                            .placeVillageKeepsake(item.id, spot)
                        }
                      >
                        {spot === "window"
                          ? "Windowsill"
                          : spot === "nook"
                            ? "Reading nook"
                            : "Little table"}
                      </button>
                    ),
                  )}
                </div>
              )}
            </div>
          </article>
        );
      })}
      <button
        className="primary wide"
        onClick={() => {
          close();
          useGameStore.getState().setMode("room");
        }}
      >
        Go to Nancy’s room ♡
      </button>
      <details className="movement-options">
        <summary>Movement options</summary>
        <p>
          Tap the ground or a friend to walk there. The thumb control supports
          diagonal movement. You can also use arrow keys or WASD and press E for
          the nearby action.
        </p>
        {[
          ["North", 0, -1],
          ["South", 0, 1],
          ["West", -1, 0],
          ["East", 1, 0],
        ].map(([label, x, z]) => (
          <button
            key={String(label)}
            onClick={() => {
              close();
              const p = useVillageMotion.getState().position;
              useVillageMotion
                .getState()
                .walkTo({ x: p.x + Number(x), z: p.z + Number(z) });
            }}
          >
            Walk {label}
          </button>
        ))}
      </details>
    </Dialog>
  );
}
