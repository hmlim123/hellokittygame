import { RoomBreakButton } from "./ActivityBreak";
import { ActivityProgress } from "./ActivityDock";
import { PlayTogetherCard } from "./PlayTogether";
import { useEffect, useState } from "react";
import { atKeepsakeStation, BOX_MARKS, KEEPSAKE_STATIONS } from "../../shared/keepsake-box.mjs";
import { useHomeMotion } from "../game/home-motion";
import { useGameStore } from "../game/store";
import { useVisitsStore } from "../game/visits";
import { visitTime } from "../game/visit-clock";
import "./keepsake-box.css";

export function KeepsakeBoxEntry() {
  const startable = useVisitsStore((s) => s.status === "online" && s.keepsakeBox?.available &&
    s.keepsakeBox.phase === "idle" && !s.hideDash?.endAt && s.players.length === 2 &&
    s.players.every((player) => player.connected && player.area === "home"));
  if (!startable) return null;
  return <button onClick={() => useVisitsStore.getState().keepsakeBoxAction("invite")}>Open the keepsake box</button>;
}

function Symbols({ marks }: { marks: string[] }) {
  return <span className="keepsake-marks">
    {marks.map((id, index) => {
      const mark = BOX_MARKS.find((entry) => entry.id === id);
      return mark && <span key={index} className="keepsake-mark" data-mark={mark.id}><i aria-hidden="true">{mark.icon}</i>{mark.label}</span>;
    })}
  </span>;
}

export function KeepsakeBoxHUD() {
  const state = useVisitsStore((s) => s.keepsakeBox);
  const role = useVisitsStore((s) => s.role);
  const own = useVisitsStore((s) => s.players.find((p) => p.id === s.role));
  const other = useVisitsStore((s) => s.players.find((p) => p.id !== s.role));
  const online = useVisitsStore((s) => s.status === "online");
  const offset = useVisitsStore((s) => s.clockOffset);
  const pause = useVisitsStore((s) => s.activityBreak?.kind === "keepsake-box" ? s.activityBreak : null);
  const action = useVisitsStore((s) => s.keepsakeBoxAction);
  const home = useGameStore((s) => s.mode === "room");
  const ready = useGameStore((s) => s.sceneReady);
  const [now, setNow] = useState(visitTime);
  const deadline = state?.phase === "opening" ? state.openAt : state?.phase === "cords"
    ? Math.max(state.pulled.host, state.pulled.guest) : 0;
  useEffect(() => {
    if (!deadline || !online || pause) return;
    let last = 0;
    function update() {
      const time = visitTime();
      setNow(time);
      if (time + useVisitsStore.getState().clockOffset >= deadline && time - last >= 900) {
        last = time;
        action("tick");
      }
    }
    update();
    const timer = setInterval(update, 160);
    return () => clearInterval(timer);
  }, [deadline, online, action, pause]);

  if (!role || !state || state.phase === "idle" || (!home && state.phase === "open")) return null;
  const friend = other?.name ?? (role === "host" ? "My Melody" : "Nancy");
  const peer = role === "host" ? "guest" : "host";
  const together = online && !pause && state.available && own?.area === "home" && other?.area === "home";
  const stations = KEEPSAKE_STATIONS[role];
  const next = state.phase === "cords" ? stations.cord : !state.read[role] ? stations.note : stations.lock;
  const atNote = atKeepsakeStation(own, stations.note);
  const atLock = atKeepsakeStation(own, stations.lock);
  const atCord = atKeepsakeStation(own, stations.cord);
  const pullTime = Math.max(0, Math.ceil((deadline - (pause?.at ?? Math.max(now, visitTime()) + offset)) / 1000));
  const lead = {
    invite: state.inviter === role ? `Waiting for ${friend} to accept.` : `${friend} invited you to open the keepsake box.`,
    locks: !state.read[role] ? `Find the ${stations.note.label.toLowerCase()} with the clue for ${friend}.`
      : state.solved[role] ? `Your lock clicked. ${friend} is working on the other lock.`
      : `Use ${friend}’s clue at the ${stations.lock.label.toLowerCase()}.`,
    cords: deadline > 0 ? "A cord is held. Pull the other one." : "Each stand by your cord, then pull within five seconds of each other.",
    opening: "Both cords caught. Listen for the latch…",
    open: "You opened the box together and found the moon keepsake!",
  }[state.phase as string];
  function walk() {
    if (useGameStore.getState().panel) useGameStore.getState().closePanel();
    useHomeMotion.getState().walkTo(next);
  }

  return (
    <section className="keepsake-box" tabIndex={-1} aria-label="Keepsake box escape room" data-box-phase={state.phase}>
      <div className="keepsake-heading">
        <strong>Kitty’s Keepsake Box</strong>
        {state.phase === "cords" && deadline > 0
          ? <time aria-label={`${pullTime} seconds left to pull`}>{pullTime}s</time>
          : state.phase !== "invite" && <span>{Number(state.solved.host) + Number(state.solved.guest)} of 2 locks open</span>}
      </div>
      <ActivityProgress value={["invite", "locks", "cords", "opening", "open"].indexOf(state.phase)} total={4} label="Keepsake box progress" />
      {state.phase === "invite" ? <PlayTogetherCard>
        <p role="status">{!online ? "Reconnecting your visit…" : together ? lead : `Meet ${friend} inside Kitty’s house to continue.`}</p>
        {state.inviter !== role && <button className="keepsake-primary" disabled={!together} onClick={() => action("accept")}>Accept box puzzle</button>}
      </PlayTogetherCard> : <p role="status">{!online ? "Reconnecting your visit…" : !pause && !together && state.phase !== "open" && state.phase !== "opening"
        ? `Meet ${friend} inside Kitty’s house to continue.` : lead}</p>}
      {state.phase === "locks" && (
        <>
          {state.note.length > 0 && (
            <div className="keepsake-clue">
              <span>Clue for {friend}</span>
              <Symbols marks={state.note} />
              <button disabled={!together || state.shared[role]} onClick={() => action("share")}>{state.shared[role] ? "Clue sent" : "Send clue"}</button>
            </div>
          )}
          {state.received.length > 0 && <div className="keepsake-clue"><span>Your clue from {friend}</span><Symbols marks={state.received} /></div>}
          <div className="keepsake-actions">
            {home && (!state.read[role] ? !atNote : !state.solved[role] && !atLock) && (
              <button disabled={!ready || !together} onClick={walk}>Walk to {next.label.toLowerCase()}</button>
            )}
            {!state.read[role] && <button className="keepsake-primary" disabled={!together || !atNote} onClick={() => action("read")}>Read {stations.note.label.toLowerCase()}</button>}
          </div>
          {atLock && !state.solved[role] && (
            <div className="keepsake-lock">
              <div className="keepsake-slots" aria-label="Symbols entered">
                {[0, 1, 2].map((index) => {
                  const mark = BOX_MARKS.find((item) => item.id === state.marks[index]);
                  return <span key={index} aria-label={mark?.label ?? "Empty slot"}>{mark?.icon ?? "·"}</span>;
                })}
              </div>
              {!!state.misses && !state.marks.length && <p role="status">The lock stayed shut. Check the order and try again.</p>}
              <div className="keepsake-actions" aria-label="Lock symbols">
                {BOX_MARKS.map((mark) => <button key={mark.id} disabled={!together} onClick={() => action("mark", mark.id)}>
                  <span aria-hidden="true">{mark.icon} </span>{mark.label}
                </button>)}
                <button disabled={!together || !state.marks.length} onClick={() => action("clear")}>Clear</button>
              </div>
            </div>
          )}
        </>
      )}
      {state.phase === "cords" && (
        <div className="keepsake-actions">
          {home && !atCord && <button disabled={!ready || !together} onClick={walk}>Walk to {stations.cord.label.toLowerCase()}</button>}
          <button className="keepsake-primary" disabled={!together || !atCord || !!state.pulled[role]} onClick={() => action("pull")}>
            {state.pulled[role] ? "Holding your cord" : "Pull your cord"}
          </button>
          {state.pulled[peer] > 0 && <span>{friend} is pulling!</span>}
        </div>
      )}
      <div className="keepsake-actions">
        {["locks", "cords"].includes(state.phase) && <RoomBreakButton kind="keepsake-box" round={state.round} />}
        {state.phase === "open" && <button disabled={!together} onClick={() => action("invite")}>Try a new combination</button>}
        {state.phase !== "opening" && <button className="keepsake-close" disabled={!online} onClick={() => action("cancel")}>
          {state.phase === "open" ? "Done" : state.phase === "invite" && state.inviter !== role ? "Decline puzzle" : "End puzzle"}
        </button>}
      </div>
    </section>
  );
}
