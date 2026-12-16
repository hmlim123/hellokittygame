import { useEffect, useState } from "react";
import { BOOK_STAMPS, GUESTBOOK } from "../../shared/village-visit-extras.mjs";
import { useAccounts } from "../game/accounts";
import { useHomeMotion } from "../game/home-motion";
import { useGameStore } from "../game/store";
import { useVillageProjects, type GuestbookEntry, type GuestbookStamp } from "../game/village-projects";
import { useVisitsStore } from "../game/visits";
import { Dialog } from "./Dialog";
import "./village-visit-extras.css";

const stampArt: Record<GuestbookStamp, string> = { heart: "♡", flower: "✿", star: "✦", button: "⊙" };
const names = { host: "Nancy", guest: "Melody" };

export const readyAtGuestbook = (motion: ReturnType<typeof useHomeMotion.getState>) =>
  !motion.path.length && Math.hypot(motion.position.x - GUESTBOOK.x, motion.position.z - GUESTBOOK.z) <= 1.05;

function walkToGuestbook() {
  useVillageProjects.setState({ bookOpen: false });
  useHomeMotion.getState().walkTo(GUESTBOOK);
}

export function openGuestbook() {
  const game = useGameStore.getState();
  if (!useAccounts.getState().session || !game.sceneReady || game.panel || game.dialogue ||
      game.viewOnly || game.mission || game.petMode) return;
  useHomeMotion.getState().stop();
  useVillageProjects.setState({ bookOpen: true, error: "" });
}

export function GuestbookEntryButton() {
  const ready = useGameStore((s) => s.sceneReady && !s.dialogue && !s.panel && !s.viewOnly && !s.mission && !s.petMode);
  const available = useAccounts((s) => !!s.session);
  const here = useHomeMotion(readyAtGuestbook);
  const walking = useHomeMotion((s) => s.path.length > 0);
  if (!available) return null;
  return here ? <button type="button" disabled={!ready} onClick={openGuestbook}>Open guestbook</button>
    : <button type="button" disabled={!ready || walking} onClick={walkToGuestbook}>
      {walking ? "Walking…" : "Walk to guestbook"}
    </button>;
}

export function Guestbook() {
  const { bookOpen, view, sending, error } = useVillageProjects();
  const projectsChanged = useVisitsStore((s) => s.projectsChange);
  useEffect(() => {
    if (bookOpen) void useVillageProjects.getState().refresh();
  }, [bookOpen, projectsChanged]);
  useEffect(() => () => useVillageProjects.setState({ bookOpen: false }), []);
  if (!bookOpen) return null;
  return <Dialog title="Kitty’s guestbook" onClose={() => useVillageProjects.setState({ bookOpen: false })}
    className="guestbook-dialog"><h2>Kitty’s guestbook</h2>
    {view?.extras ? <GuestbookPages entries={view.extras.guestbook} sending={sending} error={error}
      buttonStamp={view.extras.buttonStamp} /> : <p role="status">{error || (view ? "The guestbook is still being set up." : "Opening the guestbook…")}</p>}
  </Dialog>;
}

function GuestbookPages({ entries, buttonStamp, sending, error }: {
  entries: GuestbookEntry[];
  sending: boolean; error: string; buttonStamp: boolean;
}) {
  const roomId = useVisitsStore((s) => s.roomId);
  const role = useVisitsStore((s) => s.role);
  const shared = useVisitsStore((s) => s.status === "online" && s.players.length === 2);
  const here = useHomeMotion(readyAtGuestbook);
  const existing = entries.find((note) => note.role === role && note.visit === roomId);
  const [stamp, setStamp] = useState<GuestbookStamp>(existing?.stamp ?? "heart");
  const [line, setLine] = useState(existing?.line ?? "");
  const [saved, setSaved] = useState(false);
  return <>
    {shared && here ? <form onSubmit={async (event) => {
      event.preventDefault();
      if (await useVillageProjects.getState().save({ action: "guestbook-write", stamp, line })) setSaved(true);
    }}>
      <fieldset disabled={sending}>
        <legend>Your stamp for this visit</legend>
        <div className="guestbook-stamps">{(Object.keys(BOOK_STAMPS) as GuestbookStamp[])
          .filter((id) => id !== "button" || buttonStamp).map((id) => <button key={id} type="button"
            aria-label={BOOK_STAMPS[id]} aria-pressed={stamp === id}
            onClick={() => { setSaved(false); setStamp(id); }}>{stampArt[id]}</button>)}</div>
        <label>A line about the evening <span>Optional</span>
          <input maxLength={88} value={line} onChange={(event) => { setSaved(false); setLine(event.target.value); }} />
        </label>
        <button className="primary" type="submit">{existing ? "Update my entry" : "Save my entry"}</button>
      </fieldset>
      {saved && <p role="status">Your entry is in the book.</p>}
    </form> : shared ? <>
      <p>Walk closer to the book to leave your stamp.</p>
      <button type="button" onClick={walkToGuestbook}>Walk to guestbook</button>
    </> : <p>You can leave a stamp when you share a visit.</p>}
    {error && <><p role="alert">{error}</p><button type="button" onClick={walkToGuestbook}>Walk to guestbook</button></>}
    <h3>Past entries</h3>
    {entries.length ? <ol className="guestbook-entries">
      {entries.map((entry) => <li key={entry.visit + entry.role}>
        <span className="guestbook-stamp" role="img" aria-label={BOOK_STAMPS[entry.stamp]}>{stampArt[entry.stamp]}</span>
        <div><strong>{names[entry.role]}</strong>
          <time dateTime={new Date(entry.at).toISOString()}>{new Date(entry.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time>
          {entry.line && <p>{entry.line}</p>}
        </div>
      </li>)}
    </ol> : <p>The first page is ready for your visit.</p>}
  </>;
}
