import { JoinPicnicInProgress, MeetupControls } from "./PicnicOuting";
import { openPicnicOuting, useOutingUI } from "../game/picnic-outing";
import { PhotoCrew, StageCaption } from "./ActivityDock";
import { PlayTogetherCard, ResumeTogether } from "./PlayTogether";
import { ActivityAction, ActivityPicker } from "./ActivityPicker";
import { BakeCarryEntry } from "./BakeCarry";
import { HideDashEntry } from "./HideDash";
import { playActivitySound } from "../game/cozy-audio";
import { useEffect, useRef, useState } from "react";
import { togetherDuration, villagePhoto } from "../game/village-together";
import { atVillageBakingSpot, openVillageBaking, useVillageMotion, walkToVillageCompanion } from "../game/village-motion";
import { useVisitsStore, villagePartner, type TogetherMoment } from "../game/visits";
import type { PostcardMemory } from "../game/cozy";
import { PostcardRoute, PostcardWalk } from "./PostcardWalk";
import { LanternEvening } from "./LanternEvening";
import { ClueTrail, ClueTrailRoute } from "./ClueTrail";
import { PetalMatch } from "./PetalMatch";
import { BenchTea } from "./BenchTea";
import { VillageMarket } from "./VillageMarket";
import { VillageEventResume, VillageProjectEntries } from "./VillageProjects";
import { useVillageProjects } from "../game/village-projects";
import { useVillageAlbum } from "../game/village-album";
import { openVillageAlbum } from "../game/village-album-entry";
import { useGameStore } from "../game/store";
import { visitTime } from "../game/visit-clock";
import { inVillagePhotoRange } from "../../shared/village-world.mjs";
import { atMarketSpot } from "../../shared/village-market.mjs";
import { VILLAGE_PICNIC } from "../game/village";

type SharedPhoto = Omit<PostcardMemory, "image" | "place"> & {
  png: string;
};

async function framedPhoto(source: string) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 960;
  const c = canvas.getContext("2d");
  if (!c) throw Error("Photos are unavailable.");
  c.fillStyle = "#fff6e9";
  c.fillRect(0, 0, 800, 960);
  const scale = Math.min(752 / image.width, 760 / image.height);
  c.drawImage(
    image,
    (800 - image.width * scale) / 2,
    24 + (760 - image.height * scale) / 2,
    image.width * scale,
    image.height * scale,
  );
  c.fillStyle = "#935d7b";
  c.font = "italic 38px Georgia";
  c.textAlign = "center";
  c.fillText("A little time together ♡", 400, 860);
  return canvas.toDataURL("image/png");
}
export function TogetherActivities() {
  const moment = useVisitsStore((s) => s.together),
    role = useVisitsStore((s) => s.role),
    roomId = useVisitsStore((s) => s.roomId),
    clockOffset = useVisitsStore((s) => s.clockOffset),
    status = useVisitsStore((s) => s.status),
    available = useVisitsStore((s) => s.togetherAvailable),
    togetherAction = useVisitsStore((s) => s.togetherAction),
    [pose, setPose] = useState<TogetherMoment["pose"]>("wave"),
    [now, setNow] = useState(visitTime),
    [photo, setPhoto] = useState<SharedPhoto | null>(null),
    [notice, setNotice] = useState("");
  const outing = useOutingUI((s) => s.open);
  const windowProjectOpen = useVillageProjects((s) => s.active === "window");
  const outingsAvailable = useVisitsStore((s) => s.outingsAvailable);
  const unfinishedOuting = useVisitsStore((s) => !!s.outing && !s.outing.saved);
  const rainSound = useGameStore((s) => s.cozy.rainSound);
  const benchOccupied = useVisitsStore((s) => !!(s.benchTea?.seated.host || s.benchTea?.seated.guest));
  const picnic = useVillageMotion((s) => !!s.picnic);
  const albumOpen = useVillageAlbum((s) => !!s.active);
  const bakingOpen = useVillageMotion((s) => s.baking);
  const partnerBaking = useVisitsStore((s) => {
    const partner = villagePartner(s);
    return !!partner && atVillageBakingSpot(partner);
  });
  const clueWaiting = useVisitsStore((s) => {
    const trail = s.clueTrail;
    if (!trail?.partnerShared || trail.destination || trail.ownGuess) return null;
    return trail.ownShared ? "Choose a clue trail landmark" : "Read your partner’s clue";
  });
  const petalWaiting = useVisitsStore((s) => !!s.petalMatch?.partnerReady && !s.petalMatch.own);
  const marketAvailable = useVisitsStore((s) => !!s.villageMarket);
  const atStall = useVisitsStore((s) => {
    const player = s.players.find((p) => p.id === s.role);
    return !!player && atMarketSpot(player, player.id);
  });
  const activityButton = useRef<HTMLButtonElement>(null);
  const cluePanel = useRef<HTMLDetailsElement>(null);
  const petalPanel = useRef<HTMLDetailsElement>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [pendingActivity, setPendingActivity] = useState<"clue" | "petal" | null>(null);
  const partnerName = useVisitsStore((s) => villagePartner(s)?.name);
  const photoReady = useVisitsStore((s) => s.photoReady);
  const movingForPhoto = useVisitsStore((s) => !!s.photoReady &&
    (s.players.find((player) => player.id === s.role)?.speed ?? 0) >= 0.25);
  const ownReady = !!role && photoReady?.[role] === "quick";
  const quickInvite = !!role && photoReady?.[role === "host" ? "guest" : "host"] === "quick";
  const ownBench = useVisitsStore((s) => !!s.role && !!s.benchTea?.seated[s.role]);
  const [marketOpen, setMarketOpen] = useState(false);
  const [photoExpanded, setPhotoExpanded] = useState(false);
  const sceneReady = useGameStore((s) => s.sceneReady);
  const photoPartner = useVisitsStore(villagePartner);
  const nearForPhoto = useVisitsStore((s) => {
    const visitor = villagePartner(s);
    const own = s.players.find((p) => p.id === s.role);
    return !!visitor && !!own && inVillagePhotoRange(own, visitor);
  });
  const photoKept = useGameStore((s) =>
    !!photo && s.cozy.postcards.some((p) => p.id === photo.id),
  );
  const captured = useRef<number | null>(null);
  useEffect(() => {
    setNow(visitTime());
    if (!moment) return;
    const end =
      moment.at -
      useVisitsStore.getState().clockOffset +
      togetherDuration(moment.action) * 1000 +
      150;
    if (visitTime() >= end) return;
    const timer = setInterval(() => {
      const current = visitTime();
      setNow(current);
      if (current >= end) clearInterval(timer);
    }, 100);
    return () => clearInterval(timer);
  }, [moment?.at, moment?.action]);
  const elapsed = moment ? (now + clockOffset - moment.at) / 1000 : Infinity;
  const countdown =
    moment?.action === "photo" && elapsed < 3
      ? Math.min(3, Math.max(1, Math.ceil(3 - elapsed)))
      : 0;
  const busy =
    !!moment &&
    moment.action !== "cancel" &&
    elapsed < togetherDuration(moment.action);
  const quickCapture = moment?.shot === "quick" && busy;
  useEffect(() => {
    if (quickCapture) setOptionsOpen(false);
  }, [quickCapture]);
  const picnicToast = picnic && busy && moment?.action === "highfive";
  useEffect(() => {
    if (picnic || bakingOpen || picnicToast || albumOpen || ownBench || outing) setOptionsOpen(false);
  }, [picnic, bakingOpen, picnicToast, albumOpen, ownBench, outing]);
  useEffect(() => {
    if (!optionsOpen || !pendingActivity) return;
    const frame = requestAnimationFrame(() => {
      const panel = pendingActivity === "clue" ? cluePanel.current : petalPanel.current;
      const summary = panel?.querySelector("summary");
      summary?.scrollIntoView({ block: "nearest" });
      summary?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [optionsOpen, pendingActivity]);
  const disabled = status !== "online";
  useEffect(() => {
    if (
      albumOpen ||
      (moment?.shot && moment.shot !== "quick") ||
      moment?.action !== "photo" ||
      !roomId ||
      elapsed < 3 ||
      elapsed >= 6 ||
      captured.current === moment.at ||
      !villagePhoto.capture
    )
      return;
    const capturePhoto = villagePhoto.capture;
    captured.current = moment.at;
    setPose(moment.pose);
    const { at, pose: framePose, weather } = moment;
    const { outfit, plush } = useGameStore.getState().equipment;
    const frame: Omit<SharedPhoto, "png"> = {
      id: `village-photo-${roomId}-${at}`,
      outfit,
      ...(plush ? { plush } : {}),
      background: weather,
      pose: framePose,
      createdAt: new Date().toISOString(),
    };
    async function capture() {
      try {
        playActivitySound("shutter");
        const png = await framedPhoto(capturePhoto());
        if (captured.current !== at) return;
        setPhoto({ ...frame, png });
        setNotice(
          role === "host"
            ? "Your photo is ready to download or keep on Nancy’s wall."
            : "Your photo is ready to download.",
        );
      } catch {
        if (captured.current === at)
          setNotice("The photo could not be made. Please try again.");
      }
    }
    void capture();
  }, [albumOpen, moment, elapsed, role, roomId]);
  const action = (kind: string) => {
    useVillageMotion.getState().stop();
    togetherAction(kind, pose);
  };
  function markQuickPhoto() {
    const visit = useVisitsStore.getState();
    useVillageMotion.getState().stop();
    if (photoReady) visit.checkPhoto(ownReady ? "cancel" : "ready", "quick", pose);
    else togetherAction("photo", pose);
  }

  const keep = async () => {
    if (!photo || photoKept || role !== "host") return;
    const { png, ...frame } = photo;
    const image = new Image();
    image.src = png;
    try {
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 150;
      canvas.height = 180;
      const c = canvas.getContext("2d");
      if (!c) throw Error("Photo unavailable");
      c.fillStyle = "#fff6e9";
      c.fillRect(0, 0, 150, 180);
      const crop = Math.min(image.width, image.height);
      c.drawImage(
        image,
        (image.width - crop) / 2,
        (image.height - crop) / 2,
        crop,
        crop,
        5,
        5,
        140,
        140,
      );
      c.fillStyle = "#935d7b";
      c.font = "12px Georgia";
      c.fillText("A little time together ♡", 10, 165);
      const game = useGameStore.getState();
      game.keepPostcard({
        ...frame,
        image: canvas.toDataURL("image/jpeg", 0.7),
        place: "Together in Nancy’s village",
      });
      if (!useGameStore.getState().cozy.postcards.some((p) => p.id === frame.id))
        throw Error("Photo could not be saved");
      setNotice("Kept on Nancy’s wall ♡");
    } catch {
      setNotice("This photo could not be kept. Please try again.");
    }
  };
  function goBake() {
    setOptionsOpen(false);
    openVillageBaking();
  }
  function openPendingActivity() {
    useVillageMotion.getState().stop();
    setPhotoExpanded(false);
    setPendingActivity(clueWaiting ? "clue" : "petal");
    setOptionsOpen(true);
  }
  const unavailable = disabled || !sceneReady || benchOccupied;
  const atmosphere = (
    <div className="activity-preferences">
      <label>
        Our atmosphere
        <select aria-label="Our atmosphere" value={moment?.weather || "sunshine"} disabled={disabled}
          onChange={(e) => togetherAction(e.target.value)}>
          <option value="sunshine">Sunshine</option>
          <option value="sunset">Sunset</option>
          <option value="rain">Gentle rain</option>
        </select>
      </label>
      <label>
        <input type="checkbox" checked={rainSound} onChange={(e) => {
          const g = useGameStore.getState();
          g.setWeather(g.cozy.weather, e.target.checked);
        }} />
        Gentle rain sounds
      </label>
    </div>
  );
  const closeActivities = () => setOptionsOpen(false);
  const quickPicnic = <ActivityAction pace="Quick" title="Picnic" estimate="2–4 min"
    jobs="Set the table and pour tea" description="Set the table, share cookies, and raise your cups."
    disabled={disabled || !sceneReady || picnic}
    onClick={() => { closeActivities(); useVillageMotion.getState().walkTo(VILLAGE_PICNIC, VILLAGE_PICNIC.id); }} />;
  const outingEntry = outingsAvailable && <ActivityAction pace="Multi-step" title={unfinishedOuting ? "Resume picnic outing" : "Plan a picnic"}
    estimate="6–10 min" jobs="Choose food and style the picnic"
    description="Pick a spot and food together, set up, and keep a photo in your journal."
    disabled={unavailable} onClick={() => { closeActivities(); openPicnicOuting(); }} />;
  return (
    <section className="together-activities" aria-label="Time together">
      <PlayTogetherCard>
        <button type="button" ref={activityButton} className="activity-launch" aria-haspopup="dialog" aria-expanded={optionsOpen}
          onClick={() => {
            useVillageMotion.getState().stop();
            setPhotoExpanded(false);
            setPendingActivity(null);
            setOptionsOpen(true);
          }}>
          Activities
        </button>
        {available && !optionsOpen && !picnic && !bakingOpen && !albumOpen && !benchOccupied && <VillageEventResume disabled={disabled || !sceneReady} />}
        {partnerBaking && !windowProjectOpen && available && !picnic && !bakingOpen && !benchOccupied && !optionsOpen && (
          <button className="activity-turn primary" disabled={disabled || !sceneReady} onClick={goBake}>Join at the café</button>
        )}
        {available && !optionsOpen && (clueWaiting || petalWaiting) && (
          <button className="activity-turn" disabled={disabled} onClick={openPendingActivity}>
            {clueWaiting || "Pick your petal"}
          </button>
        )}
        {available && !optionsOpen && quickInvite && !ownReady && <button className="activity-turn primary"
          disabled={disabled || busy || !nearForPhoto || movingForPhoto || benchOccupied}
          onClick={markQuickPhoto}>Ready for their photo</button>}
        {available && !optionsOpen && !busy && photo && <button className="activity-turn" onClick={() => {
          setPendingActivity(null);
          setPhotoExpanded(true);
          setOptionsOpen(true);
        }}>Review our photo</button>}
        {available && !optionsOpen && <ResumeTogether />}
        {outingsAvailable && !optionsOpen && <JoinPicnicInProgress />}
      </PlayTogetherCard>
      <div className="village-social-buttons">
        <button
          disabled={disabled || busy || !available || benchOccupied || picnic}
          aria-label="Dance together"
          onClick={() => action("celebrate")}
        >
          Dance
        </button>
        {busy && (
          <button disabled={disabled} onClick={() => action("cancel")}>
            Stop
          </button>
        )}
      </div>
      {marketAvailable && atStall && !optionsOpen && (
        <button className="activity-turn" onClick={() => setMarketOpen(true)}>Open market stall</button>
      )}
      {marketOpen && <VillageMarket onClose={() => setMarketOpen(false)} />}
      {busy && moment?.action === "highfive" && !picnic && (
        <span className="village-social-status" role="status">
          High-five!
        </span>
      )}
      {quickCapture && <StageCaption>{countdown > 0 ? `Photo in ${countdown}…` : "Hold that pose."}</StageCaption>}
      {!quickCapture && countdown > 0 && <span className="village-social-status" role="status">Photo in {countdown}…</span>}
      {!outing && !optionsOpen && !picnic && !bakingOpen && !albumOpen && <MeetupControls />}
      <PostcardRoute />
      <ClueTrailRoute />
      {optionsOpen && <ActivityPicker
        initial={pendingActivity ? "games" : photoExpanded ? "photos" : "all"}
        returnFocus={activityButton.current}
        onClose={() => setOptionsOpen(false)}
        onFilter={() => setPhotoExpanded(false)}
        byTime={available ? {
          quick: <>{quickPicnic}<BenchTea busy={busy} /><PetalMatch panelRef={petalPanel} /><VillageProjectEntries time="quick" onOpen={closeActivities} /></>,
          evening: <>{outingEntry}<BakeCarryEntry onStart={closeActivities} /><HideDashEntry onStart={closeActivities} />
            <PostcardWalk /><LanternEvening /><VillageProjectEntries time="evening" onOpen={closeActivities} /></>,
          resume: <>{unfinishedOuting ? outingEntry : <ResumeTogether />}<VillageProjectEntries time="resume" onOpen={closeActivities} /></>,
        } : undefined}
        description={available ? `Choose something to play with ${partnerName ?? "your friend"}.` : "Shared activities are unavailable on this village service."}
        groups={available ? {
          food: <>
            {outingEntry}
            <BakeCarryEntry onStart={() => setOptionsOpen(false)} />
            <ActivityAction pace="Multi-step" title="Bake together" estimate="3–5 min" jobs="Mix and decorate the tray" description="Mix, decorate, and bake one tray of cookies."
              disabled={unavailable} onClick={goBake} />
            {quickPicnic}
            <BenchTea busy={busy} />
            {benchOccupied && <p>Stand up from the bench together to bake or take a photo.</p>}
          </>,
          photos: <>
            <ActivityAction pace="Multi-step" title="Village photo album" estimate="5–8 min" jobs="Stage each scene and take turns with the camera" description="Set up, pose for, and save three village photos."
              disabled={unavailable} onClick={() => {
                setOptionsOpen(false);
                openVillageAlbum("shared");
              }} />
            <details name="village-activity" open={photoExpanded || undefined} onToggle={(e) => setPhotoExpanded(e.currentTarget.open)}>
              <summary data-pace="Quick">A photo together</summary>
              <p>About 2 minutes. Get into frame together and both get ready to take a photo.</p>
              {photoExpanded && atmosphere}
              <div className="photo-preview-actions">
                {!nearForPhoto && photoPartner && <button disabled={unavailable || busy}
                  onClick={() => walkToVillageCompanion(photoPartner)}>
                  Walk to {photoPartner.name} for the photo
                </button>}
                <label>Our pose
                  <select aria-label="Our pose" value={pose} disabled={busy} onChange={(e) => {
                    useVisitsStore.getState().checkPhoto("cancel", "quick");
                    setPose(e.target.value as TogetherMoment["pose"]);
                  }}>
                    <option value="wave">Wave</option>
                    <option value="lean">Lean together</option>
                    <option value="still">Stand together</option>
                  </select>
                </label>
                <button className="primary" disabled={disabled || busy || !nearForPhoto || movingForPhoto || benchOccupied}
                  onClick={markQuickPhoto}>{photoReady ? ownReady ? "Cancel ready" : "Ready for our photo" : "Take our photo"}</button>
              </div>
              {photoReady && <PhotoCrew host={photoReady.host === "quick" ? "Ready" : nearForPhoto ? "In position" : "Move closer"}
                guest={photoReady.guest === "quick" ? "Ready" : nearForPhoto ? "In position" : "Move closer"} />}
              {countdown > 0 && <p role="status">Photo in {countdown}…</p>}
              {photo && <>
                <a href={photo.png} download="Nancy-and-Melody.png">Download our photo PNG</a>
                {role === "host" && <button disabled={photoKept} onClick={() => void keep()}>Keep on Nancy’s wall</button>}
              </>}
              {notice && <p role="status">{notice}</p>}
            </details>
          </>,
          games: <>
            <HideDashEntry onStart={() => setOptionsOpen(false)} />
            <ClueTrail panelRef={cluePanel} initiallyOpen={pendingActivity === "clue"} />
            <PetalMatch panelRef={petalPanel} initiallyOpen={pendingActivity === "petal"} />
          </>,
          village: <>
            <VillageProjectEntries onOpen={() => setOptionsOpen(false)} />
            {marketAvailable && <ActivityAction pace="Multi-step" title="Little Village Market" estimate="4–6 min" jobs="Order and delivery jobs swap each round" description="Fill your partner’s order and hand over the parcel."
              disabled={disabled} onClick={() => { setOptionsOpen(false); setMarketOpen(true); }} />}
            <PostcardWalk />
            <LanternEvening />
            <div className="activity-reactions">
              <button disabled={disabled || busy || benchOccupied || picnic} onClick={() => action("wave")}>Wave together</button>
              <button disabled={disabled || busy || benchOccupied || picnic} onClick={() => action("highfive")}>High-five ♡</button>
            </div>
            {!photoExpanded && atmosphere}
          </>,
        } : {}}
      />}
    </section>
  );
}
