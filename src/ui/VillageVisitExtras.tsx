import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BUTTON_OWNER, BUTTON_SPOTS, atRainSeat, rainSeatFor, RAIN_BLANKETS, RAIN_DRINKS,
  RAIN_DURATION, RHYTHMS, sameExtraVisit, TUNE_DURATION, TUNE_INSTRUMENTS,
} from "../../shared/village-visit-extras.mjs";
import { visitTime } from "../game/visit-clock";
import { useVillageMotion, type VillagePoint } from "../game/village-motion";
import { useVillageProjects, type Project, type ProjectAction, type Seat, type VisitExtras } from "../game/village-projects";
import { useVisitsStore } from "../game/visits";
import { ProjectPrimary } from "./VillageProjectControls";
import { Walk } from "./VillageProjectWalk";

const other = (role: Seat) => role === "host" ? "guest" : "host";
const names = { host: "Nancy", guest: "Melody" };
const save = (input: ProjectAction) => useVillageProjects.getState().save(input);
const near = (p: VillagePoint, point: VillagePoint, radius: number) => Math.hypot(p.x - point.x, p.z - point.z) < radius;

function useClock(until: number) {
  const offset = useVisitsStore((s) => s.clockOffset);
  const [now, setNow] = useState(visitTime);
  useEffect(() => {
    if (!until || visitTime() + offset >= until) return;
    setNow(visitTime());
    const interval = window.setInterval(() => {
      const time = visitTime();
      setNow(time);
      if (time + offset >= until) window.clearInterval(interval);
    }, 150);
    return () => window.clearInterval(interval);
  }, [until, offset]);
  return Math.max(now, visitTime()) + offset;
}

function Choices({ label, options, value, disabled, onPick }: {
  label: string; options: Record<string, string>; value?: string | null; disabled: boolean;
  onPick(id: string): void;
}) {
  return <fieldset disabled={disabled}>
    <legend>{label}</legend>
    <div className="project-buttons">{Object.entries(options).map(([id, title]) =>
      <button type="button" key={id} aria-pressed={value === id} onClick={() => onPick(id)}>{title}</button>)}</div>
  </fieldset>;
}
function useStation(point: VillagePoint, radius: number, serverRadius = radius) {
  const local = useVillageMotion((s) => !s.path.length && near(s.position, point, radius));
  const accepted = useVisitsStore((s) => s.players.some((player) => player.id === s.role && player.area === "village" &&
    player.connected && near(player, point, serverRadius)));
  return local && accepted;
}

function station(point: VillagePoint, label: string, here: boolean, controls: ReactNode) {
  return here ? controls : <Walk point={point}>{label}</Walk>;
}

function Tune({ extras, role, busy, visit }: Props) {
  const tune = sameExtraVisit(extras.tune, visit) ? extras.tune : null;
  const instrument = TUNE_INSTRUMENTS[role];
  const there = useStation(instrument, 1.18, 1.38);
  const buddy = other(role);
  const partnerHere = useVisitsStore((s) => s.players.some((p) => p.id === buddy && p.connected &&
    p.area === "village" && near(p, TUNE_INSTRUMENTS[buddy], 1.38)));
  const now = useClock(tune?.playAt ? tune.playAt + TUNE_DURATION : 0);
  const playing = !!tune?.playAt && now < tune.playAt + TUNE_DURATION;
  return <>
    <p>{names[role]} plays the {instrument.label.toLowerCase()}. {names[buddy]} plays the {TUNE_INSTRUMENTS[buddy].label.toLowerCase()}.</p>
    {station(instrument, `Walk to the ${instrument.label.toLowerCase()}`, there, <>
      <Choices label="Your rhythm" options={Object.fromEntries(Object.entries(RHYTHMS).map(([id, rhythm]) => [id, rhythm.label]))}
        value={tune?.rhythms[role]} disabled={busy || playing} onPick={(value) => void save({ action: "tune-pick", value })} />
      <p role="status">{playing ? now < tune!.playAt ? "Get ready to play…" : "Bell and chimes are playing together."
        : tune?.rhythms[buddy] ? partnerHere ? `${names[buddy]} picked ${RHYTHMS[tune.rhythms[buddy]].label.toLowerCase()}.`
          : `Waiting for ${names[buddy]} at the ${TUNE_INSTRUMENTS[buddy].label.toLowerCase()}.`
          : `Waiting for ${names[buddy]} to pick a rhythm.`}</p>
      <ProjectPrimary disabled={busy || playing || !partnerHere || !tune?.rhythms.host || !tune.rhythms.guest}
        onClick={() => void save({ action: "tune-play" })}>Play together</ProjectPrimary>
      <p className="project-note">Turn on sound on both devices to hear the tune.</p>
    </>)}
  </>;
}

const pictures: Record<string, { label: string; colors: string[]; blocks: number[][] }> = {
  garden: { label: "Three flower pots beside a wooden garden bed", colors: ["#a8be86", "#ba7b63", "#ead798"], blocks: [[16, 64, 118, 17], [23, 39, 21, 25], [65, 32, 22, 34], [110, 45, 21, 23]] },
  plaza: { label: "A lantern and the edge of a paved square", colors: ["#c9adb8", "#956f59", "#f9d48b"], blocks: [[8, 69, 138, 16], [68, 18, 8, 53], [59, 17, 28, 26], [40, 74, 81, 14]] },
  picnic: { label: "A low table with a pink checked picnic cloth", colors: ["#a3bc9a", "#bc8d72", "#e49db4"], blocks: [[18, 45, 119, 21], [28, 62, 8, 24], [111, 62, 8, 24], [44, 42, 64, 28]] },
};
function ButtonPicture({ id }: { id: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const picture = pictures[id];
  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c || !picture) return;
    const [ground, wood, accent] = picture.colors;
    c.fillStyle = "#fff1d9";
    c.fillRect(0, 0, 154, 100);
    c.fillStyle = ground;
    c.fillRect(0, 70, 154, 30);
    picture.blocks.forEach(([x, y, width, height], index) => {
      c.fillStyle = index === picture.blocks.length - 1 ? accent : wood;
      c.fillRect(x, y, width, height);
    });
    if (id === "garden") {
      for (const [x, y, color] of [[33, 39, "#d88f9e"], [76, 32, "#f7d889"], [119, 45, "#b49ed8"]] as const) {
        c.fillStyle = "#709667";
        c.fillRect(x - 1, y - 12, 3, 15);
        c.fillRect(x - 7, y - 6, 9, 3);
        c.fillStyle = color;
        c.beginPath();
        c.arc(x, y - 12, 6, 0, Math.PI * 2);
        c.fill();
      }
    } else if (id === "plaza") {
      c.fillStyle = "#795a50";
      c.fillRect(58, 43, 28, 4);
      c.fillRect(59, 15, 26, 4);
      c.fillRect(61, 19, 3, 23);
      c.fillRect(81, 19, 3, 23);
    } else {
      c.fillStyle = "#f8d5df";
      for (let x = 51; x < 108; x += 14) c.fillRect(x, 43, 6, 26);
      for (let y = 48; y < 69; y += 10) c.fillRect(45, y, 62, 4);
    }
    c.fillStyle = "#9c5c86";
    c.beginPath();
    c.ellipse(89, 87, 7, 4, -0.15, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#fae6ed";
    c.fillRect(86, 86, 1.5, 1.4);
    c.fillRect(91, 86, 1.5, 1.4);
  }, [picture]);
  return picture ? <canvas ref={canvas} className="button-hunt-picture" width={154} height={100}
    role="img" aria-label={picture.label} /> : null;
}

function ButtonHunt({ extras, role, busy, visit }: Props) {
  const hunt = sameExtraVisit(extras.buttonHunt, visit) ? extras.buttonHunt : null;
  const candidate = useVillageMotion((s) => s.path.length ? undefined : BUTTON_SPOTS.find((spot) => near(s.position, spot, 0.68)));
  const accepted = useVisitsStore((s) => !!candidate && s.players.some((player) => player.id === s.role && player.connected &&
    player.area === "village" && near(player, candidate, 0.82)));
  const here = accepted ? candidate : undefined;
  const atPip = useStation(BUTTON_OWNER, 1.15, 1.38);
  const [feedback, setFeedback] = useState("");
  if (hunt?.stage !== "find" && hunt?.stage !== "return") return <>
    <p>{hunt ? "Pip says thank you! You earned a button stamp for the guestbook." :
      "Pip lost a button. One of you gets a picture and the other gets a landmark clue."}</p>
    <ProjectPrimary disabled={busy} onClick={() => { setFeedback(""); void save({ action: "button-start" }); }}>
      {hunt ? "Look for another lost button" : "Help Pip find the button"}
    </ProjectPrimary>
  </>;
  if (hunt.stage === "return") return <>
    <p>You found the button together. Bring it back to Pip.</p>
    {station(BUTTON_OWNER, "Walk to Pip", atPip, <ProjectPrimary disabled={busy}
      onClick={() => void save({ action: "button-return", number: hunt.number })}>Give Pip the button</ProjectPrimary>)}
  </>;
  return <>
    {hunt.picture ? <><ButtonPicture id={hunt.picture} /><p>Show or describe the picture to {names[other(role)]}.</p></>
      : <p>{hunt.clue}</p>}
    <p>Compare both clues and pick a place to look.</p>
    <div className="project-buttons">{BUTTON_SPOTS.filter((spot) => here?.id !== spot.id).map((spot) =>
      <Walk key={spot.id} point={spot}>{`Walk to ${spot.label.toLowerCase()}`}</Walk>)}</div>
    {here && <ProjectPrimary disabled={busy} onClick={async () => {
      setFeedback("");
      if (await save({ action: "button-search", number: hunt.number, value: here.id }) &&
          useVillageProjects.getState().view?.extras?.buttonHunt?.stage === "find") setFeedback("No button here. Try another spot.");
    }}>Look for the button</ProjectPrimary>}
    {feedback && <p role="status">{feedback}</p>}
  </>;
}

function WindowSeat({ extras, role, busy, visit }: Props) {
  const seat = sameExtraVisit(extras.rainSeat, visit) ? extras.rainSeat : null;
  const point = rainSeatFor(role);
  const here = useStation(point, 0.43, 0.52);
  const buddy = other(role);
  const partnerHere = useVisitsStore((s) => s.players.some((p) => p.id === buddy && p.connected && atRainSeat(p, buddy)));
  const watching = !!seat?.rainAt && !!seat.seated[role] && !!seat.seated[buddy] && here && partnerHere;
  const now = useClock(watching ? seat!.rainAt + RAIN_DURATION : 0);
  const seconds = watching ? Math.max(0, Math.ceil((seat!.rainAt + RAIN_DURATION - now) / 1000)) : 0;
  return <>
    <p>Share a blanket and a warm drink by the café window.</p>
    {station(point, "Walk to the café window seat", here, <>
      <Choices label="Shared blanket" options={Object.fromEntries(Object.entries(RAIN_BLANKETS).map(([id, item]) => [id, item.label]))}
        value={seat?.blanket ?? "rose"} disabled={busy} onPick={(value) => void save({ action: "seat-blanket", value })} />
      <Choices label="Your drink" options={Object.fromEntries(Object.entries(RAIN_DRINKS).map(([id, item]) => [id, item.label]))}
        value={seat?.drinks[role]} disabled={busy} onPick={(value) => void save({ action: "seat-drink", value })} />
      <ProjectPrimary disabled={busy || !seat?.drinks[role]} onClick={() => {
        useVillageMotion.getState().stop();
        void save({ action: seat?.seated[role] ? "seat-stand" : "seat-sit" });
      }}>{seat?.seated[role] ? "Stand up" : "Sit by the window"}</ProjectPrimary>
      <p role="status">{watching ? seconds > 0 ? `Watch the rain together · ${seconds}s` : "A quiet minute together. Stay as long as you like."
        : seat?.seated[role] ? `Waiting for ${names[buddy]} to sit down.` : "The rain starts when you both sit down."}</p>
      {seat?.seated[role] && <p className="project-note">Use Voice call to talk while you sit.</p>}
    </>)}
  </>;
}

type Props = { extras: VisitExtras; role: Seat; busy: boolean; visit: string };
export function VillageVisitExtras({ project, ...props }: Props & { project: Project }) {
  if (project === "tune") return <Tune {...props} />;
  if (project === "button") return <ButtonHunt {...props} />;
  return <WindowSeat {...props} />;
}
