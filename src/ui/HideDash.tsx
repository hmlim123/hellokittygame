import { RoomBreakButton } from "./ActivityBreak";
import { ActivityProgress } from "./ActivityDock";
import { PlayTogetherCard, RoundOptions } from "./PlayTogether";
import { useEffect, useState } from "react";
import {
  hideDashBell, hideDashCanCatch, hideDashCanRing, isHideDashActive, nightDecoy,
  HIDE_DASH_CHASE_MS, HIDE_DASH_GRACE_MS,
} from "../../shared/hide-dash.mjs";
import { useGameStore } from "../game/store";
import { useVillageMotion } from "../game/village-motion";
import { useHomeMotion } from "../game/home-motion";
import { HOUSE_EXIT } from "../../shared/home-geometry.mjs";
import { visitTime } from "../game/visit-clock";
import { useVisitsStore } from "../game/visits";
import "./hide-dash.css";

function canStart({ status, hideDash, players, benchTea, keepsakeBox }: ReturnType<typeof useVisitsStore.getState>) {
  return status === "online" && !!hideDash?.available &&
    players.length === 2 && players.every((p) => p.area === "village") &&
    !benchTea?.seated.host && !benchTea?.seated.guest &&
    (!keepsakeBox || ["idle", "open"].includes(keepsakeBox.phase));
}

export function HideDashEntry({ onStart }: { onStart?: () => void }) {
  const available = useVisitsStore((s) => !!s.hideDash?.available && s.hideDash.phase === "idle");
  const startable = useVisitsStore(canStart);
  const night = useVisitsStore((s) => s.hideDash?.night);
  return available && (<>

    <details name="village-activity" className="hide-dash-entry">
      <summary data-pace="Multi-step"><span><strong>Hide &amp; Dash</strong>
        <small>Find each other and race for the bell.</small></span></summary>
      <p>Hide in the village or Kitty’s house. Find your friend, then race for the bell or catch their ribbon.</p>
      <div className="hide-dash-actions">
        <button disabled={!startable} onClick={() => { useVisitsStore.getState().hideDashAction("invite-hide"); onStart?.(); }}>I’ll hide</button>
        <button disabled={!startable} onClick={() => { useVisitsStore.getState().hideDashAction("invite-seek"); onStart?.(); }}>I’ll seek</button>
      </div>
      {!startable && <p>Meet in the village and stand up from the tea bench to start.</p>}
    </details>
    {night && <details name="village-activity" className="hide-dash-entry">
      <summary data-pace="Multi-step"><span><strong>Hide &amp; Dash After Dark</strong>
        <small>Seek by flashlight in the lantern-lit village.</small></span></summary>
      <p>Hide in the lantern-lit village. The seeker sweeps a flashlight, and the hider can plant one false trail.</p>
      <div className="hide-dash-actions">
        <button disabled={!startable} onClick={() => { useVisitsStore.getState().hideDashAction("invite-night-hide"); onStart?.(); }}>Hide after dark</button>
        <button disabled={!startable} onClick={() => { useVisitsStore.getState().hideDashAction("invite-night-seek"); onStart?.(); }}>Seek after dark</button>
      </div>
    </details>}
  </>);
}

// Both clients wake the server when a deadline passes. The server checks its
// own clock, so delayed or early browser timers cannot decide a round.
function useDashTime(endAt: number, online: boolean) {
  const [now, setNow] = useState(visitTime);
  useEffect(() => {
    if (!endAt || !online) return;
    let lastTick = 0;
    const update = () => {
      const current = visitTime();
      const visits = useVisitsStore.getState();
      setNow(current);
      if (current + visits.clockOffset >= endAt && current - lastTick >= 1000) {
        lastTick = current;
        visits.hideDashAction("tick");
      }
    };
    update();
    const timer = setInterval(update, 180);
    return () => clearInterval(timer);
  }, [endAt, online]);
  return now;
}

export function HideDashHUD({ insideVisit = false }: { insideVisit?: boolean }) {
  const round = useVisitsStore((s) => s.hideDash);
  const role = useVisitsStore((s) => s.role);
  const online = useVisitsStore((s) => s.status === "online");
  const own = useVisitsStore((s) => s.players.find((p) => p.id === s.role));
  const peer = useVisitsStore((s) => s.players.find((p) => p.id !== s.role));
  const offset = useVisitsStore((s) => s.clockOffset);
  const action = useVisitsStore((s) => s.hideDashAction);
  const startable = useVisitsStore(canStart);
  const mode = useGameStore((s) => s.mode);
  const ready = useGameStore((s) => s.sceneReady);
  const pause = useVisitsStore((s) => s.activityBreak?.kind === "hide-dash" ? s.activityBreak : null);
  const now = useDashTime(round?.endAt ?? 0, online && !pause);
  if (!round || !role || round.phase === "idle") return null;

  const hiding = role === round.hider;
  const night = round.mode === "night";
  const invited = round.inviter !== role;
  const active = isHideDashActive(round);
  const time = pause?.at ?? now + offset;
  const remaining = Math.ceil(Math.max(0, round.endAt - time) / 1000);
  const catchIn = round.phase === "chase"
    ? Math.min(2, Math.ceil(Math.max(0, round.endAt - HIDE_DASH_CHASE_MS + HIDE_DASH_GRACE_MS - time) / 1000)) : 0;
  const bell = hideDashBell(round.bell);
  const canRing = hideDashCanRing(own, bell);
  const canCatch = hideDashCanCatch(own, peer) && catchIn === 0 && time < round.endAt;
  const friend = peer?.name ?? (role === "host" ? "My Melody" : "Nancy");
  const resultText: Record<string, string> = {
    ribbon: hiding ? `${friend} caught your ribbon!` : "You caught the ribbon!",
    bell: hiding ? "You rang the bell!" : `${friend} reached the bell!`,
    hidden: hiding ? "You stayed hidden!" : `${friend} stayed hidden!`,
    time: "Time’s up! Neither player won the chase.",
    "called-off": "You called off the round.",
    "friend-left": "The round ended when your friend disconnected.",
    declined: "The invitation was declined.",
    expired: "The invitation expired.",
  };
  const message: Record<string, string> = {
    invite: invited ? `${friend} invited you. You’ll ${hiding ? "hide" : "seek"}.` : `Waiting for ${friend} to join. You’ll ${hiding ? "hide" : "seek"}.`,
    hiding: hiding ? (night ? "Find a hiding spot outdoors. You can plant one false trail." : "Find a hiding spot in the village or Kitty’s house.") : `${friend} is hiding. You can move when the search starts.`,
    seeking: hiding ? "Stay in your hiding spot until you’re found."
      : night ? "Walk to aim your flashlight, or turn the beam with the sweep buttons."
      : `Find ${friend} in the village or Kitty’s house.`,
    chase: hiding
      ? mode === "room" && bell?.id === "home"
        ? "Reach the doorway and ring the porch bell!"
        : `Run to ${bell?.label ?? "the bell"} and ring it!`
      : `Get close to ${friend} and catch the ribbon!`,
    result: resultText[round.result ?? ""] || "The round is over.",
  };
  const title: Record<string, string> = {
    invite: "Invitation",
    hiding: hiding ? "Hide now" : "Wait to seek",
    seeking: hiding ? "Stay hidden" : "Seek",
    chase: "Chase is on",
    result: "Round over",
  };
  function closeVisitPanel() {
    if (insideVisit) useGameStore.getState().closePanel();
  }
  function goToBell() {
    if (!bell) return;
    closeVisitPanel();
    if (mode === "room" && bell.id === "home") useHomeMotion.getState().walkTo(HOUSE_EXIT);
    else if (mode === "room") useHomeMotion.getState().visit("exit");
    else useVillageMotion.getState().walkTo(bell);
  }

  return (
    <section className="hide-dash" tabIndex={-1} aria-label="Hide & Dash round" data-dash-phase={round.phase} data-dash-mode={round.mode}>
      <div className="hide-dash-main">
        <div className="hide-dash-heading">
          <span className="hide-dash-ribbon" aria-hidden="true">🎀</span>
          <strong>{night ? "Hide & Dash After Dark" : "Hide & Dash"}</strong>
          <span className="hide-dash-phase">{title[round.phase]}</span>
          {round.endAt > 0 && <time aria-label={`${remaining} seconds left`}>{remaining}s</time>}
        </div>
        <ActivityProgress value={["invite", "hiding", "seeking", "chase", "result"].indexOf(round.phase)} total={4} label="Hide & Dash progress" />
        {round.phase === "invite" ? <PlayTogetherCard>
          <p role="status">{online ? message.invite : "Reconnecting your visit…"}</p>
          {invited && <>
            <button disabled={!startable} className="hide-dash-primary" onClick={() => { action("accept"); closeVisitPanel(); }}>Accept Hide &amp; Dash</button>
            <button disabled={!online} onClick={() => action("decline")}>Decline round</button>
          </>}
        </PlayTogetherCard> : <p role="status">{online ? message[round.phase] : "Reconnecting your visit…"}</p>}
        {online && !pause && round.phase === "chase" && !!catchIn &&
          <p className="hide-dash-hint" role="status">{hiding ? "Your head start" : "Ribbon catch unlocks"} · {catchIn}s</p>}
        {night && hiding && round.decoy && ["hiding", "seeking"].includes(round.phase) && (
          <p className="hide-dash-hint" role="status">False trail planted at the {nightDecoy(round.round)?.label.toLowerCase()}.</p>
        )}
        {round.phase === "seeking" && !hiding && (
          <p className="hide-dash-hint" role="status">{round.hint ? `${round.hint} · ` : ""}{round.hints} of 2 hints left</p>
        )}
      </div>
      <div className="hide-dash-actions">
        {pause ? <RoomBreakButton kind="hide-dash" round={round.round} /> : <>
        {round.phase === "hiding" && hiding && (
          <button disabled={!online || !ready || own?.area !== (mode === "room" ? "home" : mode)} className="hide-dash-primary" onClick={() => action("hidden")}>I’m hidden</button>
        )}
        {night && hiding && !round.decoy && ["hiding", "seeking"].includes(round.phase) && (
          <button disabled={!online} onClick={() => action("decoy")}>Plant false trail</button>
        )}
        {night && round.phase === "seeking" && !hiding && <>
          <button disabled={!online} onClick={() => action("sweep-left")}>Sweep left</button>
          <button disabled={!online} onClick={() => action("sweep-right")}>Sweep right</button>
        </>}
        {round.phase === "seeking" && !hiding && (
          <button disabled={!online || !round.hints} onClick={() => action("hint")}>Warmer or colder?</button>
        )}
        {round.phase === "chase" && (hiding ? (
          <>
            {!canRing && <button disabled={!online || !ready} onClick={goToBell}>{mode === "room" ? "Go to the doorway" : "Run to the bell"}</button>}
            <button disabled={!online || !canRing} className="hide-dash-primary" onClick={() => action("ring")}>Ring the bell</button>
          </>
        ) : (
          <button disabled={!online || !canCatch} className="hide-dash-primary" onClick={() => action("catch")}>Catch the ribbon</button>
        ))}

        {round.phase === "invite" && !invited && <button disabled={!online} onClick={() => action("cancel")}>Cancel invitation</button>}
        {round.phase === "result" && (
          <>
            <button className="hide-dash-primary" disabled={!startable} onClick={() => action("rematch")}>Swap roles and play again</button>
            <button disabled={!online} onClick={() => action("dismiss")}>Done</button>
          </>
        )}
        </>}
        {active && <RoundOptions>
          {!pause && <RoomBreakButton kind="hide-dash" round={round.round} />}
          <button disabled={!online} onClick={() => action("cancel")}>End round</button>
        </RoundOptions>}
      </div>
      {round.available && !startable && online && (
        round.phase === "result" ? <p className="hide-dash-rematch">Meet in the village to play again.</p>
          : round.phase === "invite" ? <p className="hide-dash-rematch">Meet in the village to start the round.</p>
          : null
      )}
    </section>
  );
}
