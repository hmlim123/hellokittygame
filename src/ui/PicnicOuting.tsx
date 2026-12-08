import { useEffect, useRef, useState } from "react";
import {
  atOutingSeat, MEETUP_DURATION, MEETUP_REPLIES, OUTING_FLOWERS, OUTING_FOOD, OUTING_FRAMES, OUTING_MUSIC,
  OUTING_PHOTO_LIMIT, OUTING_POSES, OUTING_SPOTS, validOutingPhoto,
} from "../../shared/picnic-outing.mjs";
import { useVisitsStore, villagePartner, visitPartnerName } from "../game/visits";
import { openPicnicOuting, useOutingUI, walkToOuting } from "../game/picnic-outing";
import { atVillagePicnicSeat, useVillageMotion, walkToPicnicChair } from "../game/village-motion";
import { clearTogetherActivity, rememberTogetherActivity } from "../game/together-checkpoint";
import { useGameStore } from "../game/store";
import { useWorkCaption } from "../game/village-work";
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

type Choice = "food" | "spot" | "flowers" | "music" | "expression" | "framing" | "favorite";
type Pick = { id: string; field: Choice; value: string | number };

function OutingChoices({ title, options, selected, disabled, action }: {
  title: string;
  options: Record<string, string>;
  selected: string | number | null;
  disabled: boolean;
  action(value: string): void;
}) {
  return <fieldset className="outing-choices">
    <legend>{title}</legend>
    {Object.entries(options).map(([value, label]) => <button type="button" key={value} disabled={disabled} aria-disabled={value === selected || undefined}
      onClick={() => { if (value !== selected) action(value); }} aria-pressed={value === selected}>{value === selected && "✓ "}{label}</button>)}
  </fieldset>;
}

export function PicnicOuting() {
  const outing = useVisitsStore((s) => s.outing);
  const role = useVisitsStore((s) => s.role);
  const players = useVisitsStore((s) => s.players);
  const status = useVisitsStore((s) => s.status);
  const online = useVisitsStore((s) => s.status === "online" && s.outingsAvailable);
  const action = useVisitsStore((s) => s.outingAction);
  const offset = useVisitsStore((s) => s.clockOffset);
  const moment = useVisitsStore((s) => s.together);
  const error = useVisitsStore((s) => s.error);
  const images = useVisitsStore((s) => s.outingImages);
  const walking = useVillageMotion((s) => s.path.length > 0);
  const [now, setNow] = useState(visitTime);
  const [notice, setNotice] = useState("");
  const [pick, setPick] = useState<Pick | null>(null);
  const queued = useRef<Pick | null>(null);
  const retry = useRef(false);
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
  const partner = players.find((player) => player.id !== role);
  const partnerRole = role === "host" ? "guest" : "host";
  const name = partner ? visitPartnerName(partner) : role === "host" ? "Melody" : "Nancy";
  const partnerWork = outing?.work?.[partnerRole];
  const flowerCaption = partnerWork?.kind === "flowers" && outing?.flowers
    ? `${name} placed ${OUTING_FLOWERS[outing.flowers].toLowerCase()} on the table.` : undefined;
  const workCaption = useWorkCaption(online ? partnerWork : null, name, flowerCaption);
  const serverChoice = (field: Choice) => field === "expression" ? (role && outing?.expressions?.[role]) ?? outing?.pose
    : field === "framing" ? outing?.framing ?? "portrait" : outing?.[field];
  const pending = pick && outing?.id === pick.id && serverChoice(pick.field) !== pick.value ? pick : null;
  const selected = (field: Choice) => (pending?.field === field ? pending.value : serverChoice(field)) ?? null;
  const pause = status === "reconnecting" ? "Reconnecting to your picnic…"
    : partner && !partner.connected ? `${visitPartnerName(partner)} is reconnecting…`
    : !online ? "Meet back in the village to continue your picnic." : "";

  useEffect(() => {
    if (!outing?.id) return;
    rememberTogetherActivity(useVisitsStore.getState(), "outing", outing.id);
  }, [outing?.id]);

  useEffect(() => {
    if (!pick) return;
    if (!pending) {
      queued.current = null;
      retry.current = false;
      setPick(null);
      return;
    }
    // Only replay choices that are assigned to one player. Photo choices
    // are shared and the other player may have changed them since the tap.
    const planning = pending.field === "food" || pending.field === "spot";
    const decorating = pending.field === "flowers" || pending.field === "music";
    if (!online) {
      retry.current = planning || decorating;
      return;
    }
    if (retry.current && ((planning && outing?.phase === "plan") || (decorating && here && outing?.phase === "setup"))) {
      retry.current = false;
      action(pending.field, pending.value);
    }
    const timer = setTimeout(() => {
      queued.current = null;
      retry.current = false;
      setPick(null);
      setNotice("That choice hasn’t saved. Try it again.");
    }, 7000);
    return () => clearTimeout(timer);
  }, [pick, pending, online, here, outing?.phase, action]);

  function choose(field: Choice, value: string | number) {
    if (!outing || !online || queued.current || serverChoice(field) === value) return;
    if (!action(field, value)) {
      setNotice("Your connection paused. Try this choice when you’re back.");
      return;
    }
    const next = { id: outing.id, field, value };
    queued.current = next;
    setPick(next);
    setNotice("");
  }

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
    clearTogetherActivity(useVisitsStore.getState(), "outing");
    useVillageMotion.getState().stop();
    useOutingUI.setState({ open: false, placing: false });
  }

  if (!role) return null;
  const host = role === "host";
  const photoCue = capturing ? elapsed < 3 ? `Photo in ${Math.min(3, Math.max(1, Math.ceil(3 - elapsed)))}…` : "Hold that pose." : "";
  const needsWalk = !!spot && !here && outing?.phase !== "saved";
  const retakeIndex = outing?.retake ? outing.photos.indexOf(outing.retake.at) : -1;
  const takingAnother = retakeIndex >= 0 || (outing?.photos.length ?? 0) < 3;
  const photosReady = here && atSeat(partnerRole);
  const sharedPreview = outing?.phase === "photo" && photosReady;
  const photoControlsDisabled = !online || capturing || !!pending;
  return <section className="village-food village-outing" aria-label="Picnic outing" data-outing-phase={outing?.phase}>
    <div className="village-food-heading">
      <h2>Picnic outing</h2>
      <button type="button" disabled={capturing} onClick={close}>Leave outing</button>
    </div>
    {(photoCue || workCaption) && <StageCaption work={!photoCue}>{photoCue || workCaption}</StageCaption>}
    <ActivitySheet>

      {outing?.phase === "plan" && <>
        <p>Pick food and a place. Then both walk to the picnic.</p>
        {host ? <OutingChoices title="Nancy’s food" options={OUTING_FOOD} selected={selected("food")} disabled={!online || !!pending}
          action={(value) => choose("food", value)} /> : <OutingChoices title="Melody’s picnic spot"
          options={Object.fromEntries(Object.entries(OUTING_SPOTS).map(([key, loc]) => [key, loc.name]))}
          selected={selected("spot")} disabled={!online || !!pending} action={(value) => choose("spot", value)} />}
        <p role="status">{host ? outing.spot ? OUTING_SPOTS[outing.spot].name : "Waiting for Melody to pick a spot."
          : outing.food ? OUTING_FOOD[outing.food] : "Waiting for Nancy to pick the food."}</p>
      </>}
      {spot && outing?.food && outing.phase !== "plan" && <p className="outing-picks">
        <strong>{spot.name}</strong><span>{OUTING_FOOD[outing.food]}</span>
        {outing.flowers && <span>{OUTING_FLOWERS[outing.flowers]}</span>}
        {outing.music && <span>{OUTING_MUSIC[outing.music]}</span>}
      </p>}
      {outing?.phase === "setup" && here && !host && <>
        <OutingChoices title="Flowers" options={OUTING_FLOWERS} selected={selected("flowers")} disabled={!online || !!pending}
          action={(value) => choose("flowers", value)} />
        <OutingChoices title="Picnic music" options={OUTING_MUSIC} selected={selected("music")} disabled={!online || !!pending}
          action={(value) => choose("music", value)} />
      </>}
      {outing?.phase === "setup" && here && host && <p role="status">{outing.served
        ? "Food is ready. Melody chooses flowers and music." : "Set out the food when you reach your spot."}</p>}
      {outing?.phase === "photo" && <>
        <PhotoCrew host={outing.ready.host ? "Ready" : atSeat("host") ? "In position" : "Walking to the picnic"}
          guest={outing.ready.guest ? "Ready" : atSeat("guest") ? "In position" : "Walking to the picnic"} />
        {here && takingAnother && <>
          <p>{sharedPreview ? "Preview both players in the village above." : "Preview the full shot when you’re both in position."}</p>
          <OutingChoices title="Shared framing" options={OUTING_FRAMES} selected={selected("framing")}
            disabled={photoControlsDisabled || !outing.framing} action={(value) => choose("framing", value)} />
          <OutingChoices title={outing.expressions ? "My expression" : "Shared pose"} options={outing.expressions ? OUTING_POSES : {
            wave: OUTING_POSES.wave, lean: OUTING_POSES.lean, still: OUTING_POSES.still,
          }} selected={selected("expression")}
            disabled={photoControlsDisabled} action={(value) => {
              if (outing.expressions) choose("expression", value);
              else action("pose", value);
            }} />
          <p className="outing-partner-pose">{name} · {OUTING_POSES[outing.expressions?.[partnerRole] ?? outing.pose]}</p>
        </>}
        {!!outing.photos.length && <>
          <div className="outing-photo-choices" role="group" aria-label="Choose a favorite picnic photo">
            {outing.photos.map((stamp, index) => <button type="button" key={stamp} disabled={photoControlsDisabled || !here}
              aria-pressed={selected("favorite") === stamp} onClick={() => choose("favorite", stamp)}>
              {images[stamp] && <img src={images[stamp]} alt="" />}
              {selected("favorite") === stamp && "✓ "}Photo {index + 1}
            </button>)}
          </div>
          {retakeIndex >= 0 ? <div className="outing-retake">
            <p role="status">{outing.retake?.by === role ? "You suggested" : `${name} suggested`} retaking photo {retakeIndex + 1}.
              {" "}The current shot stays until a new one is saved.</p>
            <button type="button" disabled={photoControlsDisabled || !here} onClick={() => action("keep-photo")}>Keep the current shot</button>
          </div> : outing.favorite && outing.framing && <button type="button" disabled={photoControlsDisabled || !here}
            onClick={() => action("retake", outing.favorite!)}>Suggest a retake</button>}
        </>}
      </>}
      {!capturing && <MeetupControls />}
      {(notice || error) && <p role="status">{notice || error}</p>}
    </ActivitySheet>
    <ActivityDock cue={pause || (pending ? "Saving…" : photoCue) || (walking ? "Walking to the picnic…" : undefined)}>
      {!pause && outing?.phase === "plan" && !pending && <span className="outing-dock-hint">
        {host ? outing.food ? "Waiting for Melody to choose a spot." : "Your turn · Choose the food."
          : outing.spot ? "Waiting for Nancy to choose the food." : "Your turn · Choose the picnic spot."}
      </span>}
      {!pause && here && outing?.phase === "setup" && !host && !pending
        && <span className="outing-dock-hint">{!outing.flowers ? "Choose flowers." : !outing.music ? "Choose music." : "Waiting for Nancy to set out the food."}</span>}
      {needsWalk && <button type="button" className="primary" disabled={!online || walking} onClick={walkToOuting}>Walk to my picnic spot</button>}
      {here && outing?.phase === "setup" && host && !outing.served && <button type="button" className="primary" disabled={!online}
        onClick={() => action("serve")}>Set out the food</button>}
      {here && outing?.phase === "photo" && <>
        {takingAnother && <button type="button" disabled={photoControlsDisabled || !photosReady}
          className={!outing.photos.length || retakeIndex >= 0 ? "primary" : ""} onClick={() => {
            setNotice("");
            useVillageMotion.getState().stop();
            action(outing.ready[role] ? "unready" : "ready");
          }}>{outing.ready[role] ? "Cancel ready" : retakeIndex >= 0 ? "Ready to retake" : outing.photos.length ? "Ready for another photo" : "Ready for picnic photo"}</button>}
        {!!outing.photos.length && retakeIndex < 0 && <button type="button" className="primary" disabled={photoControlsDisabled}
          onClick={() => action("save")}>Save to our journal</button>}
      </>}
      {outing?.saved && <button type="button" className="primary" onClick={() => { close(); openPanel("outing-journal"); }}>
        Open our journal
      </button>}
    </ActivityDock>
  </section>;
}
