import { walkToProjectPoint } from "./VillageProjectWalk";
import { outingSeat } from "../../shared/picnic-outing.mjs";
import { useEffect, useState } from "react";
import { JOURNAL_STICKERS, OUTING_FLOWERS, OUTING_FOOD, OUTING_MUSIC, OUTING_SPOTS, validOutingPhoto } from "../../shared/picnic-outing.mjs";
import { accountSession, useAccounts } from "../game/accounts";
import { useGameStore } from "../game/store";
import { useVisitsStore } from "../game/visits";
import type { OutingView } from "../game/picnic-outing";
import { Dialog } from "./Dialog";

type Sticker = keyof typeof JOURNAL_STICKERS;
type Note = { text: string; sticker: Sticker | null; caption?: string };
type Entry = {
  id: string; at: number;
  food: NonNullable<OutingView["food"]>; spot: NonNullable<OutingView["spot"]>;
  flowers: NonNullable<OutingView["flowers"]>; music: NonNullable<OutingView["music"]>;
  notes: { host: Note; guest: Note };
};

async function requestJournal(server: string, signal: AbortSignal | undefined, photo?: string, edit?: { id: string; note: string; sticker: Sticker | null; caption: string }) {
  const session = accountSession(server);
  if (!session) throw Error("Sign in to open your shared journal.");
  const response = await fetch(server + "/outing-journal" + (photo ? "?photo=" + encodeURIComponent(photo) : ""), {
    signal,
    method: edit ? "POST" : "GET",
    headers: { Authorization: "Bearer " + session.token, ...(edit && { "Content-Type": "application/json" }) },
    ...(edit && { body: JSON.stringify(edit) }),
  });
  const data = await response.json();
  if (!response.ok) throw Error(typeof data.error === "string" ? data.error : "The journal could not load.");
  return data;
}

export function JournalButton() {
  const signedIn = useAccounts((s) => !!s.session);
  const ready = useGameStore((s) => s.sceneReady && !s.viewOnly && !s.moving && !s.mission?.active && !s.arrival);
  if (!signedIn) return null;
  return <button type="button" className="outing-journal-link" disabled={!ready}
    onClick={() => useGameStore.getState().openPanel("outing-journal")}>
    Our keepsake journal
  </button>;
}

export function OutingJournal() {
  const close = useGameStore((s) => s.closePanel);
  const session = useAccounts((s) => s.session);
  const changed = useVisitsStore((s) => s.journalChange);
  const [page, choose] = useState("");
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const server = session?.server ?? "";
  useEffect(() => {
    if (!server) return;
    const pending = new AbortController();
    setError("");
    void requestJournal(server, pending.signal).then((data) => {
      if (!pending.signal.aborted) setEntries(data.entries ?? []);
    }).catch((reason) => { if (!pending.signal.aborted) setError(reason.message); });
    return () => pending.abort();
  }, [server, changed, refresh]);
  const entry = entries?.find(({ id }) => id === page) ?? entries?.[0];
  return <Dialog title="Our keepsake journal" onClose={close} className="outing-journal">
    <h2>Our keepsake journal</h2>
    {!session && <p>Sign in as Nancy or Melody to open the journal.</p>}
    {error && <p role="status">{error}</p>}
    {session && !entries && !error && <p role="status">Opening the journal…</p>}
    {session && entries && entries.length === 0 && <p>Save a favorite photo from a picnic outing to start your journal.</p>}
    {entry && session && <>
      <div className="journal-nav">
        <label>Picnic to revisit
          <select value={entry.id} onChange={(event) => choose(event.currentTarget.value)}>
            {entries?.map((item) => <option value={item.id} key={item.id}>
              {OUTING_SPOTS[item.spot].name} · {new Date(item.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </option>)}
          </select>
        </label>
        <button type="button" onClick={() => setRefresh((n) => n + 1)}>Refresh journal</button>
      </div>
      <JournalPage key={entry.id} entry={entry} server={server} role={session.profile.role} onSave={setEntries} />
    </>}
  </Dialog>;
}

function JournalPage({ entry, server, role, onSave }: {
  entry: Entry; server: string; role: "host" | "guest"; onSave(entries: Entry[]): void;
}) {
  const inVillage = useGameStore((s) => s.mode === "village" && s.sceneReady);
  const [image, setImage] = useState("");
  const [note, setNote] = useState(entry.notes[role].text);
  const [caption, setCaption] = useState(entry.notes[role].caption ?? "");
  const [sticker, setSticker] = useState(entry.notes[role].sticker);
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const pending = new AbortController();
    void requestJournal(server, pending.signal, entry.id).then((data) => {
      if (!pending.signal.aborted && validOutingPhoto(data.image)) setImage(data.image);
    }).catch(() => { if (!pending.signal.aborted) setNotice("The photo could not load."); });
    return () => pending.abort();
  }, [entry.id, server]);
  return <article className="journal-page">
    <figure>
      {image && <img src={image} alt={`Nancy and Melody at ${OUTING_SPOTS[entry.spot].name}`} />}
      <figcaption>
        <strong>{OUTING_SPOTS[entry.spot].name}</strong>
        <span>{OUTING_FOOD[entry.food]} · {OUTING_FLOWERS[entry.flowers]} · {OUTING_MUSIC[entry.music]}</span>
        {(["host", "guest"] as const).map((seat) => entry.notes[seat].caption && <span className="journal-photo-caption" key={seat}>
          <strong>{seat === "host" ? "Nancy" : "Melody"}</strong> {entry.notes[seat].caption}
        </span>)}
      </figcaption>
    </figure>
    {inVillage && <button type="button" onClick={() => {
      const spot = OUTING_SPOTS[entry.spot];
      useGameStore.getState().closePanel();
      walkToProjectPoint(outingSeat(spot, role), spot.name);
    }}>Walk to this spot</button>}
    <div className="journal-notes">
      {(["host", "guest"] as const).map((seat) => <div key={seat} className="journal-note">
        <strong>{seat === "host" ? "Nancy" : "Melody"}
          {entry.notes[seat].sticker && ` ${JOURNAL_STICKERS[entry.notes[seat].sticker!]}`}</strong>
        <p>{entry.notes[seat].text || "Space for a note"}</p>
      </div>)}
    </div>
    <form onSubmit={async (event) => {
      event.preventDefault();
      setWorking(true);
      setNotice("");
      try {
        const data = await requestJournal(server, undefined, undefined, { id: entry.id, note, sticker, caption });
        onSave(data.entries);
        setNotice("Your journal entry is saved.");
      } catch (reason) {
        setNotice(reason instanceof Error ? reason.message : "The note could not be saved.");
      } finally {
        setWorking(false);
      }
    }}>
      <label htmlFor="outing-note">Your note</label>
      <textarea id="outing-note" rows={2} maxLength={140} value={note}
        onChange={(event) => setNote(event.currentTarget.value)} />
      <label htmlFor="outing-caption">Photo caption</label>
      <input id="outing-caption" maxLength={80} value={caption} onChange={(event) => setCaption(event.currentTarget.value)} />
      <fieldset className="outing-choices">
        <legend>Your sticker</legend>
        {Object.entries(JOURNAL_STICKERS).map(([value, icon]) => <button key={value} type="button"
          aria-label={`${value} sticker`} aria-pressed={sticker === value}
          onClick={() => setSticker(sticker === value ? null : value as Sticker)}>{icon}</button>)}
      </fieldset>
      <button className="primary" disabled={working} type="submit">Save my caption and note</button>
      {notice && <p role="status">{notice}</p>}
    </form>
  </article>;
}
