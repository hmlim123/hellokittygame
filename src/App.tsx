import { Guestbook } from "./ui/Guestbook";
import { useWindowSeatRain } from "./game/village-visit-extras";
import { VillageCameraButton } from "./ui/PicnicOuting";
import { JournalButton, OutingJournal } from "./ui/OutingJournal";
import { useOutingUI } from "./game/picnic-outing";
import { useActivityControls } from "./game/activity-controls";
import { BakeCarryHUD, playingBakeCarry } from "./ui/BakeCarry";
import { KeepsakeBoxHUD } from "./ui/KeepsakeBox";
import { HideDashHUD } from "./ui/HideDash";
import { activeNightDash, isHideDashActive } from "../shared/hide-dash.mjs";
import { VisitVoice } from "./ui/VisitVoice";
import { HomeVisitControls } from "./ui/HomeVisitControls";
import { PartnerUpdate } from "./ui/PartnerUpdate";
import { ResumeTogether } from "./ui/PlayTogether";
import { useHomeVisit } from "./game/home-visit";
import { walkToKittyHouse } from "./game/village-motion";
import { HomeControls, HomeCameraSwitch } from "./ui/HomeControls";
import { useHomeMotion, homeGesture } from "./game/home-motion";
import { FriendTalesPanel } from "./ui/FriendTales";
import { VillageControls, VillageGuide, VillagePanel } from "./ui/Village";
import { VillageProjectsDock } from "./ui/VillageProjects";
import { VisitsPanel, VisitPresence } from "./ui/Visits";
import { VillageSocial } from "./ui/VillageSocial";
import { useVisitLifecycle, useVisitsStore } from "./game/visits";
import { isGuestSession } from "./game/guest-session";
import { useVillageMotion, giveVillageGift } from "./game/village-motion";
import { VILLAGE_ACTIONS } from "./game/village";
import { CozyLifePanel } from "./ui/CozyLife";
import { nearbyItemAction } from "./game/context-action";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Storybook, StarsPanel } from "./ui/StoryPanels";
import { BakingPanel, KeepsakePanel, TeaPanel } from "./ui/CozyPanels";
const PhotoCorner = lazy(() => import("./scenes/PhotoCorner"));
const MoonPicnic = lazy(() => import("./scenes/MoonPicnic"));
const Stage = lazy(() =>
  import("./scenes/Stage").then((m) => ({ default: m.Stage })),
);
import { assetUrl } from "./game/assets";
import { useGameStore } from "./game/store";
import { directions, MAPS, nearbyObject } from "./game/domain";
import { preferredNpc, NPC_NAMES } from "./game/npc";
import { DirectionPad } from "./ui/DirectionPad";
import { QuestGuide } from "./ui/QuestGuide";
import { SaveStatus } from "./ui/SaveStatus";
import { RELEASE_VERSION } from "./game/release";
import { DirectionKeys, directionForKey } from "./game/direction-keys";
import { Inventory } from "./ui/Inventory";
import { Dialog } from "./ui/Dialog";
import {
  LetterPanel,
  MissionsPanel,
  Picnic,
  SettingsPanel,
  Shelf,
  TogetherPanel,
} from "./ui/Panels";
import { useCozyAudio } from "./game/cozy-audio";
function useNavigation() {
  const mode = useGameStore((s) => s.mode),
    base = useMemo(() => new URL(import.meta.env.BASE_URL, location.href), []);
  useEffect(() => {
    const path =
      mode === "village"
        ? new URL("adventure.html", base)
        : mode === "adventure"
          ? new URL("stories.html", base)
          : base;
    if (path.pathname !== location.pathname)
      history.pushState(
        {},
        "",
        path.pathname + location.search + location.hash,
      );
  }, [mode, base]);
  useEffect(() => {
    const onPop = () => {
      const game = useGameStore.getState();
      const target = location.pathname.endsWith("adventure.html") ? "village"
        : location.pathname.endsWith("stories.html") ? "adventure" : "room";
      if (target === "adventure" && isHideDashActive(useVisitsStore.getState().hideDash)) return;
      if (target === "room" && game.mode === "village" && useVisitsStore.getState().role)
        walkToKittyHouse();
      else game.setMode(target);
    };
    addEventListener("popstate", onPop);
    const onStorage = (e: StorageEvent) => {
      if (isGuestSession()) return;
      if (e.key === "kitty-world-v2") void useGameStore.persist.rehydrate();
    };
    const resume = () => {
      if (isGuestSession()) return;
      if (!document.hidden) void useGameStore.persist.rehydrate();
    };
    addEventListener("storage", onStorage);
    addEventListener("pageshow", resume);
    addEventListener("focus", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      removeEventListener("popstate", onPop);
      removeEventListener("storage", onStorage);
      removeEventListener("pageshow", resume);
      removeEventListener("focus", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);
}
function useGameLoop() {
  useEffect(() => {
    let frame = 0,
      last = performance.now();
    const loop = (now: number) => {
      useGameStore.getState().tick((now - last) / 1000);
      last = now;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    const hidden = () => {
      const s = useGameStore.getState();
      if (document.hidden && s.mission && !s.mission.paused) s.pauseMission();
    };
    const pause = (e: KeyboardEvent) => {
      const s = useGameStore.getState();
      if (
        e.key === "Escape" &&
        s.mission &&
        s.mission.id !== "picnic" &&
        !s.panel
      ) {
        e.preventDefault();
        s.pauseMission();
      }
    };
    document.addEventListener("keydown", pause);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", hidden);
      document.removeEventListener("keydown", pause);
    };
  }, []);
}
function useAdventureInput() {
  useEffect(() => {
    const keys = new DirectionKeys();
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const s = useGameStore.getState();
      if (
        s.mode !== "adventure" ||
        s.viewOnly ||
        s.panel ||
        s.dialogue ||
        !s.sceneReady
      )
        return;
      if (
        e.target instanceof HTMLElement &&
        ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)
      )
        return;
      const dir = directionForKey(e);
      if (dir) {
        e.preventDefault();
        if (!e.repeat) {
          const next = keys.press(e);
          if (next) s.holdMove(next);
        }
      } else if (e.key.toLowerCase() === "e") {
        e.preventDefault();
        if (s.cozy.tea.active && s.adventure.map === "glade")
          s.openPanel(
            s.cozy.tea.leaves && !s.cozy.tea.baked ? "baking" : "tea",
          );
        else if (nearbyItemAction(s.adventure)) s.useNearbyItem();
        else {
          const npc = preferredNpc(s.adventure, nearbyObject(s.adventure));
          if (npc) s.talkToNpc(npc);
          else s.interact();
        }
      } else if (
        (e.key === "Enter" || e.key === " ") &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        e.preventDefault();
        const npc = preferredNpc(s.adventure, nearbyObject(s.adventure));
        if (npc) s.talkToNpc(npc);
        else s.interact();
      }
    };
    const up = (e: KeyboardEvent) => {
      const next = keys.release(e),
        s = useGameStore.getState();
      // A still-held key resumes after the buffered tap, without erasing it.
      if (next) s.holdMove(next, { restore: true });
      else if (next === null) s.releaseMove(directionForKey(e));
    };
    const blur = () => {
      keys.clear();
      useGameStore.getState().releaseMove();
    };
    const canWalk = (s: ReturnType<typeof useGameStore.getState>) =>
      s.mode === "adventure" &&
      !s.viewOnly &&
      !s.panel &&
      !s.dialogue &&
      s.sceneReady;
    const unsubscribe = useGameStore.subscribe((s, prev) => {
      if (canWalk(prev) && !canWalk(s)) blur();
    });
    const visibility = () => {
      if (document.hidden) blur();
    };
    document.addEventListener("visibilitychange", visibility);
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("blur", blur);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", visibility);
      blur();
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      removeEventListener("blur", blur);
    };
  }, []);
}
function MissionHUD() {
  const mission = useGameStore((s) => s.mission),
    pause = useGameStore((s) => s.pauseMission),
    replay = useGameStore((s) => s.replayMemory),
    end = useGameStore((s) => s.endMission);
  if (!mission || mission.id === "picnic") return null;
  return (
    <>
      <div className="mission-hud">
        <span>
          <b>{mission.hits}</b> / {mission.goal}{" "}
          {mission.id === "bows"
            ? "bows"
            : mission.id === "strawberries"
              ? "berries"
              : "hearts"}
        </span>
        <span>
          {mission.id === "hearts"
            ? mission.phase === "show"
              ? "Watch…"
              : "Your turn"
            : mission.relaxed
              ? "No timer"
              : `0:${String(Math.ceil(mission.time || 0)).padStart(2, "0")}`}
        </span>
        {mission.id === "hearts" && (
          <button onClick={replay}>Watch again</button>
        )}
        <button onClick={pause}>Pause</button>
        <button onClick={end}>Finish early</button>
      </div>
      {mission.paused && (
        <div className="pause-overlay">
          <h2>A little pause.</h2>
          <button className="primary" onClick={pause}>
            Keep playing
          </button>
        </div>
      )}
    </>
  );
}
function Notification() {
  const compact = useGameStore((s) => s.mode !== "adventure");
  const notice = useGameStore((s) => s.notice),
    clear = useGameStore((s) => s.clearNotice);
  useEffect(() => {
    if (!notice || notice.rewardOutfit) return;
    const timer = setTimeout(() => clear(notice.id), 7000);
    return () => clearTimeout(timer);
  }, [notice, clear]);
  if (!notice) return null;
  return (
    <aside
      className={`notification ${compact && !notice.rewardOutfit ? "village-notice" : ""} ${notice.art ? "illustrated" : ""} ${notice.rewardOutfit ? "reward-notification" : ""}`}
      role="status"
    >
      {notice.art && !notice.rewardOutfit && (
        <img alt="" src={assetUrl(`assets/quest/${notice.art}.svg`)} />
      )}
      <div>
        {(notice.rewardOutfit || compact) && (
          <button
            className="dismiss-notice"
            aria-label={
              notice.rewardOutfit ? "Keep exploring" : "Dismiss message"
            }
            onClick={() => clear(notice.id)}
          >
            ×
          </button>
        )}
        <small>{notice.art ? "A LITTLE DISCOVERY" : "A LITTLE MOMENT"}</small>
        <h3>{notice.title}</h3>
        <p>{notice.text}</p>
        {notice.rewardOutfit && (
          <div className="earned-reward" data-reward={notice.rewardOutfit}>
            <img
              alt="Blossom keepsake dress"
              src={assetUrl("assets/inventory/blossom.svg")}
            />
            <div>
              <strong>You earned Blossom keepsake ♡</strong>
              <p>
                A flower dress to wear here or at home. Your room has a new
                flower memory, too.
              </p>
              <div className="reward-actions">
                <button
                  onClick={() => {
                    const s = useGameStore.getState();
                    s.equip("outfit", notice.rewardOutfit!);
                    s.setMode("room");
                  }}
                >
                  Try it at home
                </button>
                <button
                  onClick={() => {
                    useGameStore
                      .getState()
                      .equip("outfit", notice.rewardOutfit!);
                    clear(notice.id);
                  }}
                >
                  Wear it here
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
function AdventureControls() {
  const state = useGameStore((s) => s.adventure),
    interact = useGameStore((s) => s.interact),
    ready = useGameStore((s) => s.sceneReady),
    moving = useGameStore((s) => s.moving);
  const teaActive =
    useGameStore((s) => s.cozy.tea.active) && state.map === "glade";
  const action = teaActive ? null : nearbyItemAction(state);
  const npc = teaActive ? undefined : preferredNpc(state, nearbyObject(state));
  return (
    <div className="adventure-controls">
      <DirectionPad />
      <p>
        Arrow keys or WASD to walk.
        <br />
        Walk near a friend, then tap their name or press E to talk.
      </p>
      <div className="adventure-action-stack">
        {action && (
          <button
            className="primary context-action"
            disabled={!ready || moving}
            aria-keyshortcuts="E"
            aria-label={action.label}
            onClick={() => useGameStore.getState().useNearbyItem()}
          >
            {action.label} <kbd aria-hidden="true">E</kbd>
          </button>
        )}
        <button
          className={action ? "text-button" : "primary"}
          disabled={!ready || moving}
          onClick={() =>
            teaActive
              ? useGameStore.getState().openPanel("tea")
              : npc
                ? useGameStore.getState().talkToNpc(npc)
                : interact()
          }
        >
          {teaActive
            ? "Tea-party progress"
            : npc
              ? `Talk to ${NPC_NAMES[npc.type]} ♡`
              : "Talk / inspect ♡"}
        </button>
      </div>
      <span className="sr-only">
        Kitty is at {state.x}, {state.z}
      </span>
    </div>
  );
}
export default function App() {
  const visitRole = useVisitsStore((s) => s.role);
  const dashPlaying = useVisitsStore((s) => s.hideDash?.phase === "invite" || isHideDashActive(s.hideDash));
  const nightDash = useVisitsStore((s) => activeNightDash(s.hideDash));
  const boxPlaying = useVisitsStore((s) => !!s.keepsakeBox && !["idle", "open"].includes(s.keepsakeBox.phase));
  const bakePlaying = useVisitsStore(playingBakeCarry);
  const playingTogether = dashPlaying || boxPlaying || bakePlaying;
  const roundControls = useRef<HTMLDivElement>(null);
  const roundStage = useVisitsStore((s) => [s.hideDash?.phase, s.keepsakeBox?.phase, s.bakeCarry?.phase].join("|"));
  useEffect(() => {
    if (roundControls.current) roundControls.current.scrollTop = 0;
  }, [roundStage]);
  const guestVisit = visitRole === "guest";
  const sharedHome = useHomeVisit((s) => !!s.arrival);
  const melody = useVisitsStore((s) => s.players.some((p) => p.id === "guest" && p.character === "melody"));
  const privateVisitControls = guestVisit && (sharedHome || melody);
  const homeCameraMode = useHomeMotion((s) => s.camera);
  useVisitLifecycle();
  useNavigation();
  useGameLoop();
  useAdventureInput();
  const greeted = useRef(false);
  useEffect(() => {
    if (!greeted.current) {
      greeted.current = true;
      useGameStore.getState().greet();
    }
  }, []);
  const placingMeetup = useOutingUI((s) => s.placing);
  const mode = useGameStore((s) => s.mode),
    textSize = useGameStore((s) => s.preferences.textSize),
    largeControls = useActivityControls((s) => s.large),
    viewOnly = useGameStore((s) => s.viewOnly),
    petMode = useGameStore((s) => s.petMode),
    teaActive = useGameStore((s) => s.cozy.tea.active),
    panel = useGameStore((s) => s.panel),
    ready = useGameStore((s) => s.sceneReady),
    open = useGameStore((s) => s.openPanel),
    react = useGameStore((s) => s.react),
    setMode = useGameStore((s) => s.setMode),
    quest = useGameStore((s) => s.adventure),
    mission = useGameStore((s) => s.mission),
    dialogue = useGameStore((s) => s.dialogue),
    result = useGameStore((s) => s.result);
  useEffect(() => {
    if (mode !== "room") useHomeVisit.setState({ arrival: null });
  }, [mode]);
  const enterHouse = () => {
    if (mode === "village" && visitRole) walkToKittyHouse();
    else setMode("room");
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.repeat ||
        (e.target instanceof HTMLElement &&
          e.target.closest("dialog[open], input, textarea, select"))
      )
        return;
      const s = useGameStore.getState();
      if (e.key === "Escape" && s.viewOnly) {
        e.preventDefault();
        s.setViewOnly(false);
      } else if (e.key.toLowerCase() === "h" && !s.panel && !s.dialogue && !playingTogether) {
        e.preventDefault();
        s.setViewOnly(!s.viewOnly);
      }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [playingTogether]);
  useEffect(() => {
    if (playingTogether && viewOnly) useGameStore.getState().setViewOnly(false);
  }, [playingTogether, viewOnly]);
  useEffect(() => {
    if (!viewOnly) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.getElementById("restoreInterface")?.focus();
    return () => {
      document.body.style.overflow = previous;
      document.getElementById("hideInterface")?.focus();
    };
  }, [viewOnly]);
  const cozyLife = useGameStore((s) => s.cozy);
  const visitRain = useVisitsStore((s) => ["online", "reconnecting"].includes(s.status) &&
    (s.together?.weather === "rain" || mode === "village" && playingBakeCarry(s) && !!s.bakeCarry?.shelter));
  const windowRain = useWindowSeatRain();
  const audio = useCozyAudio(
    mode,
    cozyLife.rainSound && ((!nightDash && (visitRain || mode === "village" && windowRain)) || (cozyLife.weather === "rain" && mode === "room")),
    dialogue,
  );
  const { sound, enabled: soundOn, toggle: toggleSound } = audio;
  const notice = useGameStore((s) => s.notice);
  const stepPulse = useGameStore((s) => s.stepPulse);
  const effect = useGameStore((s) => s.effect);
  useEffect(() => {
    if (stepPulse && mode === "adventure") sound.footstep();
  }, [mode, stepPulse, sound]);
  useEffect(() => {
    if (!effect) return;
    if (effect.kind === "water" && useGameStore.getState().mode === "village") sound.cue("water-soil");
    const timer = setTimeout(
      () => useGameStore.getState().clearEffect(effect.id),
      effect.duration * 1000,
    );
    return () => clearTimeout(timer);
  }, [effect, sound]);
  useEffect(() => {
    if (notice) sound.chime(notice.art ? "arrival" : "catch");
  }, [notice, sound]);
  return (
    <main
      data-text-size={textSize}
      data-large-controls={largeControls}
      data-view-only={viewOnly}
      data-mode={mode}
      data-placing-meetup={placingMeetup || undefined}
      data-home-camera={homeCameraMode}
    >
      {viewOnly && (
        <button
          id="restoreInterface"
          className="restore-interface"
          onClick={() => useGameStore.getState().setViewOnly(false)}
        >
          Show interface · Esc
        </button>
      )}
      <header>
        <button
          className="brand"
          onClick={() => (privateVisitControls ? open("visits") : enterHouse())}
          aria-label={
            privateVisitControls ? "Our private visit" : "Hello Kitty home"
          }
        >
          <span className="brand-bow">🎀</span>
          <span>
            hello kitty<small>A LITTLE GIFT FOR NANCY</small>
          </span>
        </button>
        <div className="header-actions">
          {mode !== "room" && (!guestVisit || mode === "village") && (
            <button className="text-button" disabled={nightDash || bakePlaying} onClick={enterHouse}>
              {guestVisit ? "Visit Kitty’s house" : "← Her room"}
            </button>
          )}
          <button onClick={() => open("settings")} aria-label="Game settings">
            ⚙
          </button>
          <button
            id="openWardrobe"
            disabled={!ready || !!mission}
            onClick={() => open(privateVisitControls ? "visits" : "inventory")}
          >
            {privateVisitControls ? "Our visit ♡" : "Inventory ♡"}
          </button>
        </div>
      </header>
      <section className="intro">
        <span className="eyebrow">
          {mode === "room"
            ? "SLOW DAYS. SMALL JOYS."
            : mode === "village"
              ? "YOUR VILLAGE. YOUR PACE."
              : "A LITTLE STORY, JUST FOR NANCY"}
        </span>
        <h1>
          {mode === "room" ? (
            <>
              Nancy’s little <em>happy place.</em>
            </>
          ) : mode === "village" ? (
            <>
              Nancy’s little <em>village.</em>
            </>
          ) : (
            <>
              {quest.map === "glade"
                ? teaActive
                  ? "Moonlight"
                  : "Butterfly"
                : "Moonflower"}{" "}
              <em>
                {quest.map === "glade"
                  ? teaActive
                    ? "Tea Party."
                    : "Glade."
                  : "Adventure."}
              </em>
            </>
          )}
        </h1>
        {mode === "room" ? (
          <p>
            {guestVisit ? "You’re visiting Kitty’s house. Tap the floor to walk around."
              : "Little adventures, sweet surprises, and a room made just for you."}
          </p>
        ) : mode === "village" ? (
          nightDash || bakePlaying ? null : <VillageGuide />
        ) : (
          <QuestGuide />
        )}
      </section>
      {panel !== "visits" && <>
        <VisitVoice />
        <ResumeTogether afterReconnect />
        <div className="visit-rounds" ref={roundControls}>
          <HideDashHUD />
          <KeepsakeBoxHUD />
          <BakeCarryHUD />
        </div>
      </>}
      <section className="room-card">
        <div className="scene-container">
          <Suspense
            fallback={
              <div className="stage">
                <div className="scene-loading" role="status">
                  Getting your little world ready…
                </div>
              </div>
            }
          >
            <Stage />
          </Suspense>
          <span className="scene-label">
            {mode === "room"
              ? "NANCY’S COZY STUDIO ♡"
              : mode === "village"
                ? "A LITTLE VILLAGE FOR NANCY ♡"
                : MAPS[quest.map].title}
          </span>
          <div className="scene-tools">
            <button
              id="hideInterface"
              disabled={!ready || !!mission || playingTogether}
              onClick={() => useGameStore.getState().setViewOnly(true)}
              aria-keyshortcuts="H"
            >
              Hide interface
            </button>
            <button
              aria-label={soundOn ? "Turn sound off" : "Turn sound on"}
              aria-pressed={soundOn}
              onClick={() => toggleSound(!soundOn)}
            >
              ♫ {soundOn ? "On" : "Off"}
            </button>
            {mode === "room" && (
              <button
                id="resetCamera"
                onClick={() => {
                  useHomeMotion.setState({ cameraScale: 1 });
                  useHomeMotion.getState().setCamera("follow");
                  useGameStore.getState().resetCamera();
                }}
                disabled={!!mission}
              >
                Reset view ↺
              </button>
            )}
            {mode === "village" && ready && <VillageCameraButton />}
            {mode === "room" && !mission && <HomeCameraSwitch />}
          </div>
          <MissionHUD />
          <Notification />
          {mode === "village" && (
            <>
              <VisitPresence />
              <VillageSocial />
              <PartnerUpdate />
              <VillageControls />
            </>
          )}
          {mode === "room" && sharedHome && <HomeVisitControls />}
          {mode === "room" && <><HomeControls /><Guestbook /></>}
          {petMode && (
            <button
              className="pet-done"
              onClick={() => useGameStore.getState().stopPetting()}
            >
              Done petting ♡
            </button>
          )}
          {mode === "room" ? (
            <span className="scene-hint home-input-note">
              {guestVisit ? "Tap the floor to walk · Pinch to look closer"
                : "Tap the floor to walk · Tap furniture to visit · Pinch to look closer"}
            </span>
          ) : mode === "village" ? null : (
            !(teaActive && quest.map === "glade") &&
            directions(quest) && (
              <button
                className="wayfinder"
                aria-label="Open quest map"
                onClick={() => useGameStore.getState().openQuestMap()}
              >
                {directions(quest)} <span aria-hidden="true">⌖</span>
              </button>
            )
          )}
        </div>
        {mode === "village" && <VillageProjectsDock />}
        {mode === "room" ? (
          <div className="action-bar">
            <button
              id="wave"
              disabled={!ready || !!mission}
              onClick={() => homeGesture("wave")}
            >
              <span>♡</span>
              <strong>Wave hello</strong>
              <small>A paw &amp; a wink</small>
            </button>
            <button
              id="dance"
              disabled={!ready || !!mission}
              onClick={() => homeGesture("dance")}
            >
              <span>♫</span>
              <strong>Happy dance</strong>
              <small>Steps, hops &amp; happy paws</small>
            </button>
            <button
              id="visitVillage"
              aria-label="Visit the village"
              disabled={!ready || !!mission}
              onClick={() => useHomeMotion.getState().visit("exit")}
            >
              <span>✿</span>
              <strong>Visit the village</strong>
              <small>Friends, café &amp; garden</small>
            </button>
          </div>
        ) : mode === "village" ? null : (
          <AdventureControls />
        )}
      </section>
      {mode === "room" && <JournalButton />}
      <SaveStatus />
      {mode === "room" && !guestVisit ? (
        <>
          <p className="room-message">
            No rush, Nancy. This little happy place is yours. ♡{" "}
            <button
              className="inline-button"
              onClick={() => open("together")}
              disabled={!ready || !!mission}
            >
              Play together ↗
            </button>
          </p>
          <div className="village-room-links">
            <button
              disabled={!ready || !!mission}
              onClick={() => open("missions")}
            >
              Little activities
            </button>
            <button
              disabled={!ready || !!mission}
              onClick={() => open("village")}
            >
              Your village keepsakes ♡
            </button>
          </div>
          <Shelf />
        </>
      ) : null}
      <footer>
        Unofficial fan-made gift · Hello Kitty © Sanrio · v{RELEASE_VERSION}
      </footer>
      {panel === "friend-tales" && <FriendTalesPanel />}
      {panel === "village" && <VillagePanel />}
      {panel === "visits" && <VisitsPanel />}
      {panel === "storybook" && <Storybook />}
      {panel === "cozy" && <CozyLifePanel />}
      {panel === "baking" && <BakingPanel />}
      {panel === "keepsakes" && <KeepsakePanel />}
      {panel === "tea" && <TeaPanel />}
      {panel === "stars" && <StarsPanel />}
      <Suspense fallback={null}>
        {panel === "photo" && <PhotoCorner />}
        {panel === "ending" && <MoonPicnic />}
      </Suspense>
      {panel === "inventory" && <Inventory />}
      {panel === "missions" && <MissionsPanel />}
      {panel === "together" && <TogetherPanel />}
      {panel === "letter" && <LetterPanel />}
      {panel === "outing-journal" && <OutingJournal />}
      {panel === "settings" && (
        <SettingsPanel sound={soundOn} setSound={toggleSound} audioOptions={audio.options} setAudioOption={audio.update} />
      )}
      {mission?.id === "picnic" && <Picnic />}
      {dialogue && (
        <Dialog
          title={dialogue.speaker}
          onClose={() => useGameStore.getState().closeDialogue()}
        >
          <span className="eyebrow">A LITTLE MOMENT</span>
          {dialogue.art && (
            <img
              className="story-image"
              alt=""
              src={assetUrl(`assets/quest/${dialogue.art}.svg`)}
            />
          )}
          <h2>{dialogue.speaker}</h2>
          <p>{dialogue.text}</p>
          {soundOn && audio.options.voice && typeof window.speechSynthesis !== "undefined" &&
            <button onClick={() => sound.speak(dialogue)}>Read aloud again</button>}
          {dialogue.memory && (
            <p className="friend-memory">“{dialogue.memory}”</p>
          )}
          {["VM", "VP"].includes(dialogue.source?.type || "") && (
            <div className="village-conversation-actions">
              {cozyLife.cookie.packed && (
                <button
                  className="primary wide"
                  onClick={() =>
                    giveVillageGift(
                      dialogue.source?.type === "VM" ? "momo" : "pip",
                    )
                  }
                >
                  Give your wrapped cookie ♡
                </button>
              )}
              <button
                className="wide"
                onClick={() => {
                  const id =
                    dialogue.source?.type === "VM"
                      ? "cafe"
                      : "flowers" +
                        Math.max(
                          0,
                          cozyLife.village.flowers.findIndex((v) => !v),
                        );
                  const target = VILLAGE_ACTIONS.find((o) => o.id === id);
                  useGameStore.getState().closeDialogue();
                  if (target)
                    useVillageMotion.getState().walkTo(target, target.id);
                }}
              >
                {dialogue.source?.type === "VM"
                  ? "Let’s visit the café ☕"
                  : "Let’s tend the flowers ✿"}
              </button>
            </div>
          )}
          {dialogue.source?.type === "M" &&
            cozyLife.delivery.active &&
            cozyLife.delivery.step === "momo" && (
              <button
                className="primary wide"
                onClick={() => useGameStore.getState().deliverCookie()}
              >
                Hand Momo your cookie ♡
              </button>
            )}
          {dialogue.source?.type === "M" &&
            cozyLife.delivery.active &&
            cozyLife.delivery.step === "mint" && (
              <button
                className="primary wide"
                onClick={() => useGameStore.getState().startGlade()}
              >
                Visit Pip for mint ↗
              </button>
            )}
          {dialogue.complete && (
            <p>
              Your Moonlight dress is unlocked. More little quests are waiting
              in Inventory → Quest.
            </p>
          )}
          <div className="story-choices">
            {dialogue.choices?.map((c) => (
              <button
                key={c.id}
                onClick={() => useGameStore.getState().interact(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
          <button
            className="primary wide"
            onClick={() => useGameStore.getState().closeDialogue()}
          >
            Keep exploring
          </button>
          {dialogue.complete && (
            <button className="wide" onClick={() => setMode("room")}>
              Back to Nancy’s room ♡
            </button>
          )}
        </Dialog>
      )}
      {result && (
        <Dialog
          title={result.title}
          onClose={() => useGameStore.getState().closeResult()}
        >
          <span className="result-heart">♡</span>
          <h2>{result.title}</h2>
          <p>{result.text}</p>
          <button
            className="primary wide"
            onClick={() => useGameStore.getState().closeResult()}
          >
            Back to Kitty
          </button>
        </Dialog>
      )}
    </main>
  );
}
