import { ActivityDock, ActivitySheet, PhotoCrew, StageCaption } from "./ActivityDock";
import { walkToAlbumMark } from "../game/village-album-entry";
import { SelectedLabel } from "./PlayTogether";
import { clearTogetherActivity } from "../game/together-checkpoint";
import { playActivitySound } from "../game/cozy-audio";
import { useEffect, useRef, useState } from "react";
import {
  ALBUM_FRAMES, ALBUM_PALETTES, ALBUM_SHOOTS, ALBUM_TITLE, albumComposition,
  albumShoot, markOption, partnerAlbumShoot, useVillageAlbum,
  type AlbumDraft, type AlbumOption, type AlbumPose, type ShootId,
} from "../game/village-album";
import { albumThumbnail, ALBUM_THEME, compressAlbumShot, drawVillageAlbum } from "../game/village-album-images";
import { useVillageMotion } from "../game/village-motion";
import { useVisitsStore, villagePartner } from "../game/visits";
import { useGameStore } from "../game/store";
import { togetherDuration, villagePhoto } from "../game/village-together";
import { visitTime } from "../game/visit-clock";

const PHOTO_SECONDS = togetherDuration("photo");
const POSES: { value: AlbumPose; name: string }[] = [
  { value: "wave", name: "Wave" },
  { value: "lean", name: "Lean together" },
  { value: "still", name: "Stand together" },
];

export function PhotoAlbum() {
  const { active, scope, draft, select, adjust, keepShot, close } = useVillageAlbum();
  const roomId = useVisitsStore((s) => s.roomId);
  const role = useVisitsStore((s) => s.role);
  const photoReady = useVisitsStore((s) => s.photoReady);
  const status = useVisitsStore((s) => s.status);
  const partner = useVisitsStore(villagePartner);
  const players = useVisitsStore((s) => s.players);
  const moment = useVisitsStore((s) => s.together);
  const offset = useVisitsStore((s) => s.clockOffset);
  const ready = useGameStore((s) => s.sceneReady);
  const arriving = useVillageMotion((s) => s.path.length > 0);
  const ownPosition = useVillageMotion((s) => s.position);
  const [now, setNow] = useState(visitTime);
  const [pendingAt, setPendingAt] = useState(0);
  const [notice, setNotice] = useState("");
  const lastCapture = useRef("");
  const controls = useRef<HTMLElement>(null);
  const practice = active?.mode === "practice";
  const shot = active && albumShoot(active.scene);
  const current = shot && draft.shots[shot.id];
  const partnerDestination = practice ? undefined : partnerAlbumShoot(partner);
  const dresser = role === shot?.dresser;
  const composition = shot ? albumComposition(players, shot) : null;
  const setup = practice ? active?.practiceSetup ?? null : composition?.setup ?? null;
  const frame = practice ? active?.practiceFrame ?? null : composition?.frame ?? null;
  const pose = active?.pose ?? "wave";
  const practiceOnMark = !!shot && markOption(ownPosition, shot, false) === frame;
  const onMarks = setup !== null && frame !== null && (practice ? practiceOnMark : !!partner);
  const newShutter = !practice && !!photoReady;
  const ownReady = !!role && !!shot && photoReady?.[role] === shot.id;
  const at = practice ? active?.shutterAt : moment?.action === "photo" && onMarks &&
    (!moment.shot || moment.shot === shot?.id) ? moment.at : null;
  const photoPose = !practice && moment?.action === "photo" ? moment.pose : pose;
  const localAt = at ? at - (practice ? 0 : offset) : 0;
  const elapsed = localAt ? (now - localAt) / 1000 : Infinity;
  const capturing = elapsed < PHOTO_SECONDS;
  const pending = now < pendingAt;
  const visitBusy = !practice && !!moment && moment.action !== "cancel" &&
    now + offset < moment.at + togetherDuration(moment.action) * 1000;
  const canShoot = ready && onMarks && !arriving && !pending && !visitBusy && !capturing &&
    (practice || (status === "online" && (newShutter || !dresser)));

  useEffect(() => {
    const ends = Math.max(pendingAt, localAt ? localAt + PHOTO_SECONDS * 1000 : 0,
      !practice && moment?.at && moment.action !== "cancel"
        ? moment.at - offset + togetherDuration(moment.action) * 1000 : 0);
    const tick = () => setNow(visitTime());
    tick();
    if (ends <= visitTime()) return;
    const timer = setInterval(() => {
      tick();
      if (visitTime() >= ends + 100) clearInterval(timer);
    }, 80);
    return () => clearInterval(timer);
  }, [localAt, pendingAt, moment?.at, moment?.action, offset, practice]);
  useEffect(() => {
    if (!active || practice || status === "reconnecting" || status === "connecting") return;
    if (!role || !roomId || scope !== `visit:${roomId}:${role}`) close();
  }, [active, practice, status, role, roomId, scope, close]);
  useEffect(() => {
    if (!capturing) return;
    const stage = controls.current?.parentElement?.querySelector(".stage.village");
    if (stage && stage.getBoundingClientRect().top < 0)
      stage.scrollIntoView({ block: "start", behavior: "instant" });
  }, [capturing]);
  useEffect(() => {
    if (!scope || !shot || !at || !onMarks || elapsed < 3.12 || elapsed >= PHOTO_SECONDS ||
        setup === null || frame === null || !villagePhoto.capture) return;
    const key = `${scope}:${shot.id}:${at}`;
    if (lastCapture.current === key) return;
    lastCapture.current = key;
    try {
      playActivitySound("shutter");
      void compressAlbumShot(villagePhoto.capture()).then((image) => {
        keepShot(scope, shot.id, { image, at, pose: photoPose, setup, frame });
      }).catch(() => {
        if (lastCapture.current === key) setNotice("The image could not be kept. You can retake it.");
      });
    } catch {
      setNotice("The image could not be kept. You can retake it.");
    }
  }, [scope, shot, at, elapsed, onMarks, setup, frame, photoPose, keepShot]);

  const shotId = shot?.id;
  useEffect(() => () => {
    if (shotId && !practice) useVisitsStore.getState().checkPhoto("cancel", shotId);
  }, [shotId, practice]);

  if (!active || !shot) return null;
  const remaining = ALBUM_SHOOTS.filter(({ id }) => !draft.shots[id]);
  const busy = capturing || pending;
  const count = Math.min(3, Math.max(1, Math.ceil(3 - elapsed)));
  const job = dresser ? "Set the scene" : "Take the photo";
  const heading = practice ? "Practice photo album" : "Village photo album";
  const chooseScene = (id: ShootId) => {
    useVillageMotion.getState().stop();
    select(id);
    setNotice("");
  };

  function chooseOption(setScene: boolean, option: AlbumOption) {
    if (busy) return;
    walkToAlbumMark(setScene, option);
    setNotice("");
  }

  function shutter() {
    if (!canShoot || !shot) return;
    useVillageMotion.getState().stop();
    const visit = useVisitsStore.getState();
    setNotice("");
    if (practice) adjust({ shutterAt: visitTime() + 200 });
    else if (newShutter && ownReady) visit.checkPhoto("cancel", shot.id);
    else {
      setPendingAt(visitTime() + (newShutter ? 630 : 1300));
      if (newShutter) visit.checkPhoto("ready", shot.id, pose);
      else visit.togetherAction("photo", pose);
    }
  }

  const nextShoot = remaining[0];
  const crewStatus = (seat: "host" | "guest") => photoReady?.[seat] === shot.id ? "Ready"
    : (seat === shot.dresser ? setup : frame) === null ? "Moving to a spot"
    : seat === shot.dresser ? "In position" : "Choosing a pose";
  const next = () => {
    if (!nextShoot) return;
    chooseScene(nextShoot.id);
    walkToAlbumMark(practice || role === nextShoot.dresser, 0);
  };

  return (
    <section ref={controls} className="village-album" aria-label="Village photo album">
      {capturing && <StageCaption>{elapsed < 3 ? `Photo in ${count}…` : "Hold that pose."}</StageCaption>}
      <div className="album-heading">
        <div>
          <h2>{heading}</h2>
          <p>{3 - remaining.length} of 3 photos</p>
        </div>
        <button onClick={() => {
          useVillageMotion.getState().stop();
          if (!practice) clearTogetherActivity(useVisitsStore.getState(), "album");
          close();
        }} disabled={busy}>Leave album</button>
      </div>
      <ActivitySheet>
      <div className="album-shoots" role="group" aria-label="Choose a shoot">
        {ALBUM_SHOOTS.map(({ id, title, place }) => (
          <button key={id} aria-pressed={shot.id === id} disabled={busy}
            onClick={() => chooseScene(id)}>
            <strong>{draft.shots[id] ? "✓ " : ""}{title}</strong>
            <small>{place}</small>
            {shot.id === id && <SelectedLabel />}
          </button>
        ))}
      </div>
      {!busy && partnerDestination && partnerDestination !== shot.id && <button
        className="album-follow" onClick={() => chooseScene(partnerDestination)}>
        Join your partner’s {albumShoot(partnerDestination).title.toLowerCase()}
      </button>}
      <p className="album-status" role="status">
        {capturing ? elapsed < 3 ? `Photo in ${count}…` : "Hold that pose."
          : !practice && status !== "online" ? "Reconnecting to your shared village…"
          : arriving ? `Walking to ${shot.place}…`
          : current ? `${shot.title} is in the album. You can retake it.`
          : onMarks ? "The scene is ready to photograph."
          : practice ? "Choose a setup, then choose how to frame it."
          : `Your job is to ${job.toLowerCase()}. Pick a marked spot.`}
      </p>
      {!practice && <p className="album-crew">
        <span>{shot.dresser === "host" ? "Nancy" : "Melody"} sets the scene{setup !== null && ` · ${shot.setups[setup]} ✓`}</span>
        <span>{shot.dresser === "host" ? "Melody" : "Nancy"} takes the photo{frame !== null && ` · ${ALBUM_FRAMES[frame]} ✓`}</span>
      </p>}
      {newShutter && <PhotoCrew host={crewStatus("host")} guest={crewStatus("guest")} />}
      {(practice || dresser) && <AlbumChoices title="Scene setup"
        labels={shot.setups} selected={setup} disabled={busy || !ready || (!practice && status !== "online")}
        select={(option) => chooseOption(true, option)} />}
      {(practice || !dresser) && <>
        <AlbumChoices title="Camera framing" labels={ALBUM_FRAMES} selected={frame}
          disabled={busy || !ready || (practice ? setup === null : status !== "online")}
          select={(option) => chooseOption(false, option)} />
        <div className="album-tools">
          <label>Pose
            <select aria-label="Pose" value={pose} disabled={busy} onChange={(event) => {
              if (newShutter) useVisitsStore.getState().checkPhoto("cancel", shot.id);
              adjust({ pose: event.currentTarget.value as AlbumPose });
            }}>
              {POSES.map(({ value, name }) => <option key={value} value={value}>{practice && value === "lean" ? "A little tilt" : practice && value === "still" ? "Stand still" : name}</option>)}
            </select>
          </label>
        </div>
      </>}
      {notice && <p role="status">{notice}</p>}
      {current && !busy && (
        <div className="album-review">
          <img src={current.image} alt={`Your ${shot.title.toLowerCase()}`} />
          <div>
            <strong>{shot.title}</strong>
            <p>{shot.setups[current.setup]} · {ALBUM_FRAMES[current.frame]}</p>
            <div className="album-review-actions">
              <a href={current.image} download={`village-${shot.id}.jpg`}>Download this photo</a>
            </div>
          </div>
        </div>
      )}
      {!remaining.length && !busy && <AlbumFinish draft={draft} practice={practice} host={!practice && role === "host"} />}
      </ActivitySheet>
      <ActivityDock progress={{ value: 3 - remaining.length, total: 3, label: "Photo album progress" }} cue={capturing ? elapsed < 3 ? `Photo in ${count}…` : "Hold that pose."
        : ownReady ? "Waiting for your partner." : !onMarks ? "Choose a marked spot." : undefined}>
        {(practice || newShutter || !dresser) &&
          <button type="button" className={current && nextShoot ? "" : "primary"} disabled={!canShoot} onClick={shutter}>
            {newShutter ? ownReady ? "Cancel ready" : "Ready for photo" : current ? "Retake album photo" : "Take album photo"}
          </button>}
        {current && !busy && nextShoot && <button className="primary" onClick={next}>Go to the next photo spot</button>}
      </ActivityDock>
    </section>
  );
}

function AlbumChoices({ title, labels, selected, select, disabled }: {
  title: string; labels: readonly string[]; selected: AlbumOption | null;
  select(option: AlbumOption): void; disabled: boolean;
}) {
  return <fieldset className="album-choices">
    <legend>{title}</legend>
    {([0, 1] as const).map((index) => <button key={index} aria-pressed={selected === index}
      disabled={disabled} onClick={() => select(index)}>{labels[index]}</button>)}
  </fieldset>;
}

function AlbumFinish({ draft, practice, host }: { draft: AlbumDraft; practice: boolean; host: boolean }) {
  const design = useVillageAlbum((s) => s.design);
  const memoryId = `village-album-${draft.createdAt}`;
  const kept = useGameStore((s) => s.cozy.postcards.some((p) => p.id === memoryId));
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");

  async function print(keep: boolean) {
    setWorking(true);
    setMessage("");
    try {
      const paper = await drawVillageAlbum(draft, practice);
      if (keep) {
        const game = useGameStore.getState();
        game.keepPostcard({ id: memoryId, image: albumThumbnail(paper), outfit: game.equipment.outfit,
          ...(game.equipment.plush ? { plush: game.equipment.plush } : {}),
          background: draft.palette, pose: draft.shots[draft.cover]?.pose ?? "still",
          place: draft.title.trim() || ALBUM_TITLE, createdAt: new Date(draft.createdAt).toISOString() });
        if (!useGameStore.getState().cozy.postcards.some((p) => p.id === memoryId)) throw new Error();
        setMessage("Kept on Nancy’s wall.");
      } else {
        const link = document.createElement("a");
        link.href = paper.toDataURL("image/png");
        link.download = "village-photo-album.png";
        link.click();
      }
    } catch {
      setMessage("The album could not be exported. Try again.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <details className="album-finish" open>
      <summary>Finish your album</summary>
      <div className="album-cover" style={{ backgroundColor: ALBUM_THEME[draft.palette].wash }}>
        <img src={draft.shots[draft.cover]?.image} alt="Album cover preview" />
        <strong>{draft.title.trim() || ALBUM_TITLE}</strong>
      </div>
      <div className="album-tools">
        <label>Album title
          <input maxLength={45} value={draft.title} onChange={(event) => design({ title: event.currentTarget.value })} />
        </label>
        <label>Cover photo
          <select aria-label="Cover photo" value={draft.cover} onChange={(event) => design({ cover: event.currentTarget.value as ShootId })}>
            {ALBUM_SHOOTS.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
          </select>
        </label>
        <label>Cover color
          <select aria-label="Cover color" value={draft.palette} onChange={(event) => {
            const palette = ALBUM_PALETTES.find((p) => p === event.currentTarget.value);
            if (palette) design({ palette });
          }}>
            {ALBUM_PALETTES.map((color) => <option key={color}>{color}</option>)}
          </select>
        </label>
      </div>
      <div className="album-tools">
        <button className="primary" disabled={working} onClick={() => void print(false)}>Download photo album</button>
        {host && <button disabled={working} onClick={() => void print(true)}>
          {kept ? "Update album on Nancy’s wall" : "Keep album on Nancy’s wall"}
        </button>}
      </div>
      {message && <p role="status">{message}</p>}
    </details>
  );
}
