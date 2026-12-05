import { useEffect, useRef, useState } from "react";
import {
  atOutingSeat, MEETUP_DURATION, MEETUP_REPLIES, OUTING_FLOWERS, OUTING_FOOD, OUTING_MUSIC,
  OUTING_PHOTO_LIMIT, OUTING_POSES, OUTING_SPOTS, validOutingPhoto,
} from "../../shared/picnic-outing.mjs";
import { useVisitsStore, villagePartner } from "../game/visits";
import { openPicnicOuting, useOutingUI, walkToOuting } from "../game/picnic-outing";
import { atVillagePicnicSeat, useVillageMotion, walkToPicnicChair } from "../game/village-motion";
import { useGameStore } from "../game/store";
import { visitTime } from "../game/visit-clock";
import { villagePhoto } from "../game/village-together";
import { playActivitySound } from "../game/cozy-audio";
import { ActivityDock, ActivitySheet, PhotoCrew, StageCaption } from "./ActivityDock";
import "./picnic-outing.css";

export function CafeCameraButton() {
  const wide = useOutingUI((s) => s.wideCafe);
  return <button type="button" aria-pressed={wide} onClick={() => useOutingUI.setState({ wideCafe: !wide })}>
    {wide ? "Auto close-ups" : "Wide view"}
  </button>;
}

export function useMeetupMarker() {
  const marker = useVisitsStore((s) => s.status === "online" && !s.hideDash?.endAt ? s.meetup : null);
  const offset = useVisitsStore((s) => s.clockOffset);
  const [expired, setExpired] = useState(0);
  useEffect(() => {
    if (!marker) return;
    const remaining = marker.at + MEETUP_DURATION - visitTime() - offset;
    if (remaining <= 0) { setExpired(marker.at); return; }
    const timer = setTimeout(() => setExpired(marker.at), remaining);
    return () => clearTimeout(timer);
  }, [marker?.at, offset]);
  return marker && marker.at !== expired ? marker : null;
}

export function MeetupControls() {
  const allowed = useVisitsStore((s) => s.status === "online" && s.outingsAvailable && !s.hideDash?.endAt);
  const role = useVisitsStore((s) => s.role);
  const partner = useVisitsStore((s) => villagePartner(s)?.name);
  const placing = useOutingUI((s) => s.placing);
  const invalidMarker = useOutingUI((s) => s.invalidMarker);
  const marker = useMeetupMarker();
  useEffect(() => {
    if (!allowed) useOutingUI.setState({ placing: false });
  }, [allowed]);
  if (!allowed || !partner) return null;
  const mine = marker?.from === role;
  return <div className="meetup-controls">
    <button type="button" aria-pressed={placing} onClick={() => {
      useVillageMotion.getState().stop();
      useOutingUI.setState({ placing: !placing, invalidMarker: false });
    }}>{placing ? "Cancel marker" : "Come here"}</button>
    {placing && <>
      <p role="status">{invalidMarker ? "Try an open patch of ground." : "Tap the ground to place your marker."}</p>
      <button type="button" onClick={() => {
        useVisitsStore.getState().placeMeetup(useVillageMotion.getState().position);
        useOutingUI.setState({ placing: false });
      }}>Mark my spot</button>
    </>}
    {!placing && marker && <div className="meetup-message">
      <p role="status">{marker.reply ? `${mine ? partner : "You"} · ${MEETUP_REPLIES[marker.reply]}`
        : mine ? "Your meetup marker is visible." : `${partner} marked a spot to meet.`}</p>
      {!mine && <>
        <button type="button" className="primary" onClick={() => useVillageMotion.getState().walkTo(marker)}>Walk to marker</button>
        <details>
          <summary>Quick reply</summary>
          <div className="outing-choices">
            {Object.entries(MEETUP_REPLIES).map(([value, label]) => <button type="button" key={value}
              aria-pressed={marker.reply === value}
              onClick={() => useVisitsStore.getState().replyMeetup(value as keyof typeof MEETUP_REPLIES)}>{label}</button>)}
          </div>
        </details>
      </>}
    </div>}
  </div>;
}

export function JoinPicnicInProgress() {
  const partner = useVisitsStore(villagePartner);
  const outing = useVisitsStore((s) => s.status === "online" ? s.outing : null);
  const ownPicnic = useVillageMotion((s) => !!s.picnic || s.pending === "picnic" || !!s.baking);
  const open = useOutingUI((s) => s.open);
  const tea = useVisitsStore((s) => s.picnic[2]);
  if (!partner || open || ownPicnic) return null;
  if (outing && !outing.saved && partner.outingId === outing.id) {
    const spot = outing.spot ? OUTING_SPOTS[outing.spot] : null;
    return <div className="outing-join">
      <p>{outing.phase === "plan" ? `${partner.name} is planning a picnic.`
        : outing.phase === "setup" ? `${partner.name} is setting up the picnic.`
        : `${partner.name} is ready for a picnic photo.`}</p>
      <button type="button" className="activity-turn primary" onClick={() => openPicnicOuting(!!spot)}>
        {spot ? `Join picnic at ${spot.name}` : "Help plan the picnic"}
      </button>
    </div>;
  }
  if (!atVillagePicnicSeat(partner)) return null;
  return <div className="outing-join">
    <p>{tea ? `${partner.name} is having tea at the picnic table.` : `${partner.name} is setting the table.`}</p>
    <button type="button" className="activity-turn primary" onClick={() => walkToPicnicChair()}>
      Walk to {partner.name} at the picnic
    </button>
  </div>;
}

async function outingThumbnail(source: string) {
  const picture = new Image();
  picture.src = source;
  await picture.decode();
  const canvas = document.createElement("canvas");
  for (const width of [310, 245, 180, 132]) {
    canvas.width = width;
    canvas.height = Math.floor(width * (picture.height / picture.width));
    if (canvas.height > width) canvas.height = width;
    const context = canvas.getContext("2d");
    if (!context) return null;
    // Fit the whole scene, including both characters, into the keepsake.
    context.fillStyle = "#fff6ee";
    context.fillRect(0, 0, width, canvas.height);
    const scale = Math.min(width / picture.width, canvas.height / picture.height);
    const w = picture.width * scale, h = picture.height * scale;
    context.drawImage(picture, (width - w) / 2, (canvas.height - h) / 2, w, h);
    const result = canvas.toDataURL("image/jpeg", 0.62);
    if (result.length <= OUTING_PHOTO_LIMIT && validOutingPhoto(result)) return result;
  }
  return null;
}

function OutingChoices({ title, options, selected, disabled, action }: {
  title: string;
  options: Record<string, string>;
  selected: string | null;
  disabled: boolean;
  action(value: string): void;
}) {
  return <fieldset className="outing-choices">
    <legend>{title}</legend>
    {Object.entries(options).map(([value, label]) => <button type="button" key={value} disabled={disabled}
      onClick={() => action(value)} aria-pressed={value === selected}>{value === selected && "✓ "}{label}</button>)}
  </fieldset>;
}

export function PicnicOuting() {
  const outing = useVisitsStore((s) => s.outing);
  const role = useVisitsStore((s) => s.role);
  const players = useVisitsStore((s) => s.players);
  const online = useVisitsStore((s) => s.status === "online" && s.outingsAvailable);
  const action = useVisitsStore((s) => s.outingAction);
  const offset = useVisitsStore((s) => s.clockOffset);
  const moment = useVisitsStore((s) => s.together);
  const error = useVisitsStore((s) => s.error);
  const images = useVisitsStore((s) => s.outingImages);
  const walking = useVillageMotion((s) => s.path.length > 0);
  const [now, setNow] = useState(visitTime);
  const [notice, setNotice] = useState("");
  const handled = useRef(0);
  const requests = useRef(new Set<number>());
  const openPanel = useGameStore((s) => s.openPanel);
  const at = moment?.shot === "outing" && moment.at === outing?.pending ? moment.at : 0;
  const elapsed = at ? (now + offset - at) / 1000 : Infinity;
  const capturing = elapsed < 6.2;
  const winner = outing?.id;
  const spot = outing?.spot ? OUTING_SPOTS[outing.spot] : null;
  const atSeat = (seat: "host" | "guest") => atOutingSeat(players.find((p) => p.id === seat), spot, seat);
  const here = !!role && atSeat(role);

  useEffect(() => {
    if (!online || !outing?.id || outing.saved) return;
    action("join");
    return () => {
      if (useVisitsStore.getState().outing?.id === outing.id) action("pause");
    };
  }, [online, outing?.id, outing?.saved, action]);

  useEffect(() => {
    setNow(visitTime());
    if (!at || visitTime() + offset > at + 6300) return;
    const timer = setInterval(() => {
      setNow(visitTime());
      if (visitTime() + offset > at + 6300) clearInterval(timer);
    }, 80);
    return () => clearInterval(timer);
  }, [at, offset]);
  useEffect(() => {
    if (!online) requests.current.clear();
    for (const stamp of outing?.photos ?? []) {
      if (!online || images[stamp] || requests.current.has(stamp)) continue;
      requests.current.add(stamp);
      action("thumbnail", undefined, { at: stamp });
    }
  }, [online, outing?.photos, images, action]);
  useEffect(() => {
    if (!here || !online || !at || elapsed < 3.17 || elapsed >= 6 || handled.current === at || !villagePhoto.capture) return;
    handled.current = at;
    try {
      playActivitySound("shutter");
      void outingThumbnail(villagePhoto.capture()).then((image) => {
        if (image && useVisitsStore.getState().outing?.id === winner) action("upload", undefined, { at, image });
        else if (!image) setNotice("This photo could not be kept. Try another shot.");
      }).catch(() => setNotice("This photo could not be kept. Try another shot."));
    } catch { setNotice("This photo could not be kept. Try another shot."); }
  }, [here, online, at, elapsed, winner, action]);

  function close() {
    if (role && outing?.ready[role]) action("unready");
    useVillageMotion.getState().stop();
    useOutingUI.setState({ open: false, placing: false });
  }

  if (!role) return null;
  const host = role === "host";
  const photoCue = capturing ? elapsed < 3 ? `Photo in ${Math.min(3, Math.max(1, Math.ceil(3 - elapsed)))}…` : "Hold that pose." : "";
  const needsWalk = !!spot && !here && outing?.phase !== "saved";
  return <section className="village-food village-outing" aria-label="Picnic outing" data-outing-phase={outing?.phase}>
    <div className="village-food-heading">
      <h2>Picnic outing</h2>
      <button type="button" disabled={capturing} onClick={close}>Leave outing</button>
    </div>
    {photoCue && <StageCaption>{photoCue}</StageCaption>}
    <ActivitySheet>
      {!online && <p role="status">Wait for your partner to return to keep planning.</p>}
      {outing?.phase === "plan" && <>
        <p>Pick food and a place. Then both walk to the picnic.</p>
        {host ? <OutingChoices title="Nancy’s food" options={OUTING_FOOD} selected={outing.food} disabled={!online}
          action={(value) => action("food", value)} /> : <OutingChoices title="Melody’s picnic spot"
          options={Object.fromEntries(Object.entries(OUTING_SPOTS).map(([key, loc]) => [key, loc.name]))}
          selected={outing.spot} disabled={!online} action={(value) => action("spot", value)} />}
        <p role="status">{host ? outing.spot ? OUTING_SPOTS[outing.spot].name : "Waiting for Melody to pick a spot."
          : outing.food ? OUTING_FOOD[outing.food] : "Waiting for Nancy to pick the food."}</p>
      </>}
      {spot && outing?.food && outing.phase !== "plan" && <p className="outing-picks">
        <strong>{spot.name}</strong><span>{OUTING_FOOD[outing.food]}</span>
        {outing.flowers && <span>{OUTING_FLOWERS[outing.flowers]}</span>}
        {outing.music && <span>{OUTING_MUSIC[outing.music]}</span>}
      </p>}
      {outing?.phase === "setup" && here && !host && <>
        <OutingChoices title="Flowers" options={OUTING_FLOWERS} selected={outing.flowers} disabled={!online}
          action={(value) => action("flowers", value)} />
        <OutingChoices title="Picnic music" options={OUTING_MUSIC} selected={outing.music} disabled={!online}
          action={(value) => action("music", value)} />
      </>}
      {outing?.phase === "setup" && here && host && <p role="status">{outing.served
        ? "Food is ready. Melody chooses flowers and music." : "Set out the food when you reach your spot."}</p>}
      {outing?.phase === "photo" && <>
        <PhotoCrew host={outing.ready.host ? "Ready" : atSeat("host") ? "In position" : "Walking to the picnic"}
          guest={outing.ready.guest ? "Ready" : atSeat("guest") ? "In position" : "Walking to the picnic"} />
        {here && outing.photos.length < 3 && <OutingChoices title="Photo pose"
          options={OUTING_POSES} selected={outing.pose} disabled={!online || capturing}
          action={(value) => action("pose", value)} />}
        {!!outing.photos.length && <div className="outing-photo-choices" role="group" aria-label="Choose a favorite picnic photo">
          {outing.photos.map((stamp, index) => <button type="button" key={stamp} disabled={!online || capturing}
            aria-pressed={outing.favorite === stamp} onClick={() => action("favorite", stamp)}>
            {images[stamp] && <img src={images[stamp]} alt="" />}
            {outing.favorite === stamp && "✓ "}Photo {index + 1}
          </button>)}
        </div>}
      </>}
      {!capturing && <MeetupControls />}
      {(notice || error) && <p role="status">{notice || error}</p>}
    </ActivitySheet>
    <ActivityDock cue={photoCue || (walking ? "Walking to the picnic…" : undefined)}>
      {needsWalk && <button type="button" className="primary" disabled={!online || walking} onClick={walkToOuting}>Walk to my picnic spot</button>}
      {here && outing?.phase === "setup" && host && !outing.served && <button type="button" className="primary" disabled={!online}
        onClick={() => action("serve")}>Set out the food</button>}
      {here && outing?.phase === "photo" && <>
        {outing.photos.length < 3 && <button type="button" disabled={!online || capturing || !atSeat(host ? "guest" : "host")}
          className={outing.photos.length ? "" : "primary"} onClick={() => {
            setNotice("");
            useVillageMotion.getState().stop();
            action(outing.ready[role] ? "unready" : "ready");
          }}>{outing.ready[role] ? "Cancel ready" : outing.photos.length ? "Ready for another photo" : "Ready for picnic photo"}</button>}
        {!!outing.photos.length && <button type="button" className="primary" disabled={!online || capturing}
          onClick={() => action("save")}>Save to our journal</button>}
      </>}
      {outing?.saved && <button type="button" className="primary" onClick={() => { close(); openPanel("outing-journal"); }}>
        Open our journal
      </button>}
    </ActivityDock>
  </section>;
}
