import { atRainSeat } from "../../shared/village-visit-extras.mjs";
import { useVisitRainSeat } from "../game/village-visit-extras";
import { ProjectDetails, ProjectPrimary, VillageProjectControls } from "./VillageProjectControls";
import { VillageScrapbook } from "./VillageScrapbook";
import { useEffect, useRef, useState } from "react";
import { OUTING_SPOTS } from "../../shared/picnic-outing.mjs";
import { atMarketSpot, marketSpot } from "../../shared/village-market.mjs";
import {
  CAFE_WINDOW_DOOR, CORNER_ITEMS, CORNER_SITES, DRINKS, GIFT_COOKIES, nearProject,
  otherPlayer, PASTRIES, PROJECT_DOORS, projectStand, WINDOW_LIGHTS, WRAPS,
} from "../../shared/village-projects.mjs";
import { useAccounts } from "../game/accounts";
import { useGameStore } from "../game/store";
import { useOutingUI } from "../game/picnic-outing";
import { useVillageAlbum } from "../game/village-album";
import { useVillageMotion } from "../game/village-motion";
import { useVisitsStore, villagePartner } from "../game/visits";
import {
  useVillageProjects, type Cookie, type Drink, type Light, type Parcel, type Pastry,
  type Placement, type Project, type ProjectsView, type Seat, type WindowDisplay, type Wrap,
} from "../game/village-projects";
import { Dialog } from "./Dialog";
import { Walk } from "./VillageProjectWalk";
import { VillageEventPanel } from "./VillageEvents";
import { villageEventSuggestion } from "../../shared/village-events.mjs";
import { ActivityAction, ActivityTimeTabs, type ActivityTime } from "./ActivityPicker";
import { playingBakeCarry } from "./BakeCarry";
import { isHideDashActive } from "../../shared/hide-dash.mjs";
import { VillageVisitExtras } from "./VillageVisitExtras";
import { sameExtraVisit } from "../../shared/village-visit-extras.mjs";
import "./village-projects.css";

const projects = {
  scrapbook: { title: "Shared scrapbook", description: "Browse festival photos, garden menus, and delivery records." },
  corner: { title: "Together Corner", description: "Decorate a village spot and frame a favorite picnic photo." },
  mail: { title: "Surprise delivery", description: "Wrap a cookie and leave a note at your partner’s door." },
  market: { title: "Market visitor orders", description: "Interview a visitor, then work together to pack their order." },
  festival: { title: "Village festival", description: "Host guests, serve their orders, and take a group photo." },
  harvest: { title: "Garden-to-table picnic", description: "Grow your ingredients, make a dish and a drink, and share them at the picnic." },
  route: { title: "Two-player delivery route", description: "Read the map, guide the basket around a puddle, and unpack it together." },
  window: { title: "Rainy café window", description: "Arrange pastries, lights, and a handwritten sign for the café window." },
  tune: { title: "Bell and chimes", description: "Pick two rhythms and hear them play together." },
  button: { title: "Find Pip’s lost button", description: "Match a picture with your partner’s landmark clue." },
  "rain-seat": { title: "Café window seat", description: "Choose a blanket and drinks, then watch the rain together." },
};
const projectJobs: Record<Project, { estimate: string; jobs: string; time: "quick" | "evening" }> = {
  festival: { estimate: "8–12 min", jobs: "Café cook and festival host", time: "evening" },
  harvest: { estimate: "5–8 min", jobs: "Berry baker and tea maker", time: "evening" },
  route: { estimate: "2–4 min", jobs: "Navigator and basket carrier", time: "quick" },
  corner: { estimate: "2–5 min", jobs: "Choose a spot and arrange décor", time: "quick" },
  mail: { estimate: "1–2 min", jobs: "Wrap a parcel or collect one", time: "quick" },
  market: { estimate: "2–4 min per order", jobs: "Take the order and pack the tray", time: "quick" },
  window: { estimate: "4–6 min", jobs: "Arrange pastries and write the sign", time: "evening" },
  scrapbook: { estimate: "Browse at your own pace", jobs: "Find and pin a memory together", time: "quick" },
  tune: { estimate: "1–2 min", jobs: "Plaza bell and café chimes", time: "quick" },
  button: { estimate: "2–3 min", jobs: "Picture clue and landmark clue", time: "quick" },
  "rain-seat": { estimate: "1 min or longer", jobs: "Pick a blanket and your drinks", time: "quick" },
};
const pendingProjects = (view: ProjectsView, roomId: string | null): Project[] => [
  ...(view.festival && view.festival.stage !== "done" ? ["festival" as const] : []),
  ...(view.harvest && view.harvest.stage !== "done" ? ["harvest" as const] : []),
  ...(view.route && view.route.stage !== "done" ? ["route" as const] : []),
  ...(view.market.order ? ["market" as const] : []),
  ...(view.window.draft ? ["window" as const] : []),
  ...(view.mailbox.inbox ? ["mail" as const] : []),
  ...(sameExtraVisit(view.extras?.buttonHunt, roomId) && view.extras?.buttonHunt?.stage !== "done" ? ["button" as const] : []),
  ...(sameExtraVisit(view.extras?.rainSeat, roomId) && Object.values(view.extras?.rainSeat?.seated ?? {}).some(Boolean) ? ["rain-seat" as const] : []),
];
const positions = { left: "Left", middle: "Middle", right: "Right" };
const name = (role: Seat) => role === "host" ? "Nancy" : "Melody";
const save = (action: Parameters<ReturnType<typeof useVillageProjects.getState>["save"]>[0]) =>
  useVillageProjects.getState().save(action);

export function VillageProjectEntries({ onOpen, only, time }: { onOpen: () => void; only?: Project[]; time?: ActivityTime | null }) {
  const view = useVillageProjects((s) => s.unavailable ? null : s.view);
  const roomId = useVisitsStore((s) => s.roomId);
  if (!view) return null;
  const pending = pendingProjects(view, roomId);
  const entries = (only ?? Object.keys(projects) as Project[])
    .filter((project) => project !== "scrapbook" || view.memories)
    .filter((project) => !["tune", "button", "rain-seat"].includes(project) || (view.extras && roomId))
    .filter((project) => time === "resume" ? pending.includes(project) : !time || time === projectJobs[project].time);
  if (time === "resume" && !entries.length) return <p>No unfinished village projects yet.</p>;
  return <>{entries.map((project) => {
    const { estimate, jobs, time } = projectJobs[project];
    return <ActivityAction key={project} pace={time === "quick" ? "Quick" : "Multi-step"} estimate={estimate} jobs={jobs}
      {...projects[project]} onClick={() => {
        onOpen();
        requestAnimationFrame(() => useVillageProjects.getState().open(project));
      }} />;
  })}</>;
}

function Options({ options }: { options: Record<string, string> }) {
  return <>{Object.entries(options).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</>;
}


function Corner({ view, busy, role }: { view: ProjectsView; busy: boolean; role: Seat }) {
  const { site, items, photo, image, photoPosition } = view.corner;
  const spot = site && CORNER_SITES[site];
  const dusk = useVisitsStore((s) => s.together?.weather === "sunset");
  const canSetDusk = useVisitsStore((s) => s.togetherAvailable && s.status === "online" && !!villagePartner(s));
  const here = useVillageMotion((s) => !!spot && nearProject(s.position, { x: spot.x, z: spot.z + 1 }, 1.5));
  return <>
    <div className="project-fields">
      <label>Our spot
        <select aria-label="Our spot" value={site ?? ""} disabled={busy} onChange={(e) => void save({ action: "corner-site", value: e.currentTarget.value })}>
          <option value="" disabled>Pick a spot</option>
          <Options options={Object.fromEntries(Object.entries(CORNER_SITES).map(([key, point]) => [key, point.label]))} />
        </select>
      </label>
      {spot && !here && <Walk point={projectStand({ x: spot.x, z: spot.z + 1 }, role)}>Walk to our corner</Walk>}
    </div>
    {spot && !here && <p>Visit your corner to see and change the decorations.</p>}
    {spot && here && <>
      <fieldset disabled={busy}>
        <legend>Decorate together</legend>
        <div className="project-decor">
          {(Object.keys(CORNER_ITEMS) as (keyof typeof CORNER_ITEMS)[]).map((item) => {
            const decoration = items[item];
            const title = item[0].toUpperCase() + item.slice(1);
            return <div key={item} className="project-fields">
              <label>{title}
                <select aria-label={title} value={decoration?.value ?? ""} onChange={(e) => void save({
                  action: "corner-item", item, value: e.currentTarget.value || null,
                })}>
                  <option value="">None</option>
                  <Options options={CORNER_ITEMS[item]} />
                </select>
              </label>
              <label>{title} position
                <select aria-label={title + " position"} value={decoration?.position ?? ""} disabled={!decoration} onChange={(e) => void save({
                  action: "corner-move", item, position: e.currentTarget.value as Placement,
                })}>
                  <option value="" disabled>Choose a side</option>
                  <Options options={positions} />
                </select>
              </label>
            </div>;
          })}
        </div>
      </fieldset>
      {items.lantern && canSetDusk && <button type="button" aria-pressed={dusk} disabled={busy}
        onClick={() => useVisitsStore.getState().togetherAction(dusk ? "sunshine" : "sunset")}>
        {dusk ? "Return to daylight" : "See our lantern at dusk"}
      </button>}
      <div className="project-photo">
        {image && <img src={image} alt="The picnic photo framed in Together Corner" />}
        {view.photos.length ? <label>Framed picnic photo
          <select aria-label="Framed picnic photo" value={photo ?? ""} disabled={busy}
            onChange={(e) => void save({ action: "corner-photo", value: e.currentTarget.value || null })}>
            <option value="">No photo</option>
            {view.photos.map(({ id, at, spot }) => <option key={id} value={id}>
              {OUTING_SPOTS[spot]?.name ?? "Picnic"} · {new Date(at).toLocaleDateString()}
            </option>)}
          </select>
        </label> : <p>Save a picnic photo to the shared journal to frame it here.</p>}
        {photo && <label>Photo frame position
          <select aria-label="Photo frame position" value={photoPosition ?? "middle"} disabled={busy}
            onChange={(e) => void save({ action: "corner-move", item: "photo", position: e.currentTarget.value })}>
            <Options options={positions} />
          </select>
        </label>}
      </div>
    </>}
  </>;
}

function ParcelPreview({ parcel }: { parcel: Parcel }) {
  return <div className="project-parcel" data-wrap={parcel.wrap}>
    <strong>{GIFT_COOKIES[parcel.cookie]}</strong>
    <span>{WRAPS[parcel.wrap]}</span>
    {parcel.note && <blockquote>{parcel.note}</blockquote>}
  </div>;
}

function Delivery({ view, busy, role }: { view: ProjectsView; busy: boolean; role: Seat }) {
  const partner = otherPlayer(role);
  const [tab, setTab] = useState<"deliver" | "collect">(view.mailbox.inbox ? "collect" : "deliver");
  const [cookie, setCookie] = useState<Cookie>("vanilla");
  const [wrap, setWrap] = useState<Wrap>("rose");
  const [note, setNote] = useState("");
  const [wrapped, setWrapped] = useState("");
  const spot = PROJECT_DOORS[tab === "deliver" ? partner : role];
  const here = useVillageMotion((s) => nearProject(s.position, spot, 1.25));
  const { inbox, opened, outgoing } = view.mailbox;
  return <>
    <div className="project-tabs" role="group" aria-label="Doorstep post">
      <button type="button" aria-pressed={tab === "deliver"} onClick={() => setTab("deliver")}>Leave a parcel</button>
      <button type="button" aria-pressed={tab === "collect"} onClick={() => setTab("collect")}>
        My doorstep{inbox ? " · New parcel" : ""}
      </button>
    </div>
    {tab === "deliver" ? outgoing === "delivered" ? <p role="status">Your parcel is waiting at {name(partner)}’s door.</p> : <>
      <div className="project-fields">
        <label>Cookie<select aria-label="Cookie" value={cookie} disabled={!!wrapped || busy} onChange={(e) => setCookie(e.currentTarget.value as Cookie)}><Options options={GIFT_COOKIES} /></select></label>
        <label>Wrapping<select aria-label="Wrapping" value={wrap} disabled={!!wrapped || busy} onChange={(e) => setWrap(e.currentTarget.value as Wrap)}><Options options={WRAPS} /></select></label>
      </div>
      <label>A note for {name(partner)}
        <textarea value={note} rows={2} maxLength={120} disabled={!!wrapped || busy}
          onChange={(e) => setNote(e.currentTarget.value)} />
      </label>
      {wrapped ? <>
        <p role="status">{GIFT_COOKIES[cookie]} wrapped with {WRAPS[wrap].toLowerCase()}.</p>
        <div className="project-buttons">
          {!here ? <Walk point={spot}>{`Walk to ${name(partner)}’s door`}</Walk> :
            <ProjectPrimary disabled={busy} onClick={async () => {
              if (await save({ action: "mail-send", id: wrapped, cookie, wrap, note })) {
                setWrapped("");
                setNote("");
              }
            }}>Leave parcel at the door</ProjectPrimary>}
          <button type="button" disabled={busy} onClick={() => setWrapped("")}>Edit parcel</button>
        </div>
      </> : <ProjectPrimary disabled={busy} onClick={() => setWrapped(crypto.randomUUID())}>Wrap cookie</ProjectPrimary>}
      {outgoing === "opened" && <p>{name(partner)} opened your previous parcel.</p>}
    </> : inbox ? <>
      <p role="status">{name(partner)} left a parcel for you.</p>
      {here ? <ProjectPrimary disabled={busy}
        onClick={() => void save({ action: "mail-open", id: inbox.id })}>Open my parcel</ProjectPrimary> :
        <Walk point={spot}>Walk to my door</Walk>}
    </> : opened ? <ParcelPreview parcel={opened} /> : <p>There’s no parcel waiting at your doorstep.</p>}
  </>;
}

function Market({ view, role, busy, available }: { view: ProjectsView; role: Seat; busy: boolean; available: boolean }) {
  const partner = useVisitsStore((s) => !!villagePartner(s));
  const here = useVillageMotion((s) => atMarketSpot({ ...s.position, area: "village" }, role));
  const { order, served, last, nextTalker } = view.market;
  return <>
    {!!served && <p role="status">{last} enjoyed their order. {served} {served === 1 ? "visitor served" : "visitors served"}.</p>}
    {!available ? <p>Join a private visit with {name(otherPlayer(role))} to run the stall.</p> :
      !here ? <Walk point={marketSpot(role)}>Walk to the market stall</Walk> :
      !order ? <>
        <p>{nextTalker ? `${name(nextTalker)} takes the order. ${name(otherPlayer(nextTalker))} packs it.` : "One of you takes the order. The other packs it. You switch jobs after each visitor."}</p>
        <ProjectPrimary disabled={busy || !partner}
          onClick={() => void save({ action: "market-start" })}>Welcome the next visitor</ProjectPrimary>
        {!partner && <p>Waiting for {name(otherPlayer(role))} to join.</p>}
      </> : <MarketOrder key={order.number} order={order} role={role} busy={busy} />}
  </>;
}

function MarketOrder({ order, role, busy }: { order: NonNullable<ProjectsView["market"]["order"]>; role: Seat; busy: boolean }) {
  const [food, setFood] = useState<Pastry | "">("");
  const [drink, setDrink] = useState<Drink | "">("");
  const talker = order.talker === role;
  const { number, visitor } = order;
  return <>
    <p><strong>{order.returning ? `${visitor} is back for their favorite.` : `${visitor} is at the stall.`}</strong> {talker ? "Your job is to take the order and serve the visitor." : "Your job is to pack the order."}</p>

    {order.clues.some(Boolean) && <div className="project-clues">
      {order.clues.map((clue, i) => clue && <p key={i}>“{clue}”</p>)}
    </div>}
    {order.stage === "ask" ? talker ? <>
      <p>Tell {name(otherPlayer(role))} what {visitor} likes over voice or chat. You can pin the clues if you prefer.</p>
      <div className="project-buttons">
        {!order.asked.every(Boolean) ? <ProjectPrimary disabled={busy}
          onClick={() => void save({ action: "market-ask", number, question: order.asked[0] ? 1 : 0 })}>
          {order.asked[0] ? "Ask about a drink" : "Ask about a pastry"}
        </ProjectPrimary> : <ProjectPrimary disabled={busy}
          onClick={() => void save({ action: "market-pass", number })}>Pass the order to {name(otherPlayer(role))}</ProjectPrimary>}
        {!order.asked.some(Boolean) && <button type="button" disabled={busy}
          onClick={() => void save({ action: "market-ask", number, question: 1 })}>Ask about a drink</button>}
        <button type="button" disabled={busy || order.pinned || !order.asked.every(Boolean)}
          onClick={() => void save({ action: "market-pin", number })}>{order.pinned ? "Clues shared ✓" : "Share written clues"}</button>
      </div>
    </> : <p role="status">Waiting for {name(order.talker)} to pass you the order.</p> :
      order.stage === "pack" ? talker ? <>
        <p role="status">{name(otherPlayer(role))} is packing the order.</p>
        {!order.pinned && <button type="button" disabled={busy}
          onClick={() => void save({ action: "market-pin", number })}>Share written clues</button>}
      </> : <>
        <ProjectDetails label="Order choices" initiallyOpen>
        <div className="project-fields">
          <label>Pastry<select aria-label="Pastry" value={food} onChange={(e) => setFood(e.currentTarget.value as Pastry)}>
            <option value="">Choose a pastry</option><Options options={PASTRIES} />
          </select></label>
          <label>Drink<select aria-label="Drink" value={drink} onChange={(e) => setDrink(e.currentTarget.value as Drink)}>
            <option value="">Choose a drink</option><Options options={DRINKS} />
          </select></label>
        </div>
        </ProjectDetails>
        {order.correction && <p role="status">{order.correction === "both" ? "Check both choices with your partner and try again." :
          order.correction === "food" ? "The drink is right. Check the pastry clue." : "The pastry is right. Check the drink clue."}</p>}
        <ProjectPrimary disabled={busy || !food || !drink}
          onClick={() => void save({ action: "market-pack", number, food, drink })}>Pack the order</ProjectPrimary>
      </> : <>
        <p role="status">{order.basket && `${PASTRIES[order.basket.food]} and ${DRINKS[order.basket.drink].toLowerCase()} are ready.`}</p>
        {talker ? <ProjectPrimary disabled={busy}
          onClick={() => void save({ action: "market-serve", number })}>Serve {visitor}</ProjectPrimary> :
          <p>{name(order.talker)} will serve the visitor.</p>}
      </>}
  </>;
}

function WindowWorkshop({ view, role, available, busy }: {
  view: ProjectsView; role: Seat; available: boolean; busy: boolean;
}) {
  const rainy = useVisitsStore((s) => s.together?.weather === "rain");
  const partner = useVisitsStore((s) => !!villagePartner(s));
  const inside = useVillageProjects((s) => s.inside);
  const { draft, display } = view.window;
  const here = useVillageMotion((s) => nearProject(s.position, CAFE_WINDOW_DOOR));
  useEffect(() => {
    if (!here || !available) useVillageProjects.setState({ inside: false });
  }, [here, available]);
  if (!available) return <p>{display ? "Your finished display is still in the café window." : "Join a private visit to open the workshop together."}</p>;
  if (!here) return <Walk point={projectStand(CAFE_WINDOW_DOOR, role)}>Walk to the café door</Walk>;
  if (!inside) return <>
    {display && <p>In the window now: “{display.sign}”</p>}
    {rainy ? <ProjectPrimary onClick={() => {
      useVillageMotion.getState().stop();
      useVillageProjects.setState({ inside: true });
    }}>Step inside the café</ProjectPrimary> : <>
      <p>The workshop opens when it rains.</p>
      <ProjectPrimary disabled={busy} onClick={() => useVisitsStore.getState().togetherAction("rain")}>Make it rain</ProjectPrimary>
    </>}
  </>;
  return <>
    <div className="project-buttons">
      <button type="button" onClick={() => useVillageProjects.setState({ inside: false })}>Step outside</button>
    </div>
    {!rainy ? <p role="status">The rain stopped. Your work is saved until the next shower.</p> :
      draft ? <WindowJobs key={draft.number} draft={draft} role={role} busy={busy} /> :
      <>
        <p>{display ? "Your display is glowing outside. Start a new one to switch jobs." : "One of you arranges three pastry stands. The other sets the lights and writes the sign."}</p>
        <ProjectPrimary disabled={busy || !partner}
          onClick={() => void save({ action: "window-start" })}>{display ? "Plan a new display" : "Start the window display"}</ProjectPrimary>
        {!partner && <p>Waiting for {name(otherPlayer(role))} to join.</p>}
      </>}
  </>;
}

function WindowJobs({ draft, role, busy }: { draft: WindowDisplay; role: Seat; busy: boolean }) {
  const [light, setLight] = useState<Light>(draft.light ?? "honey");
  const [sign, setSign] = useState(draft.sign);
  const ready = draft.pastries.every(Boolean) && draft.light && draft.sign;
  const edited = draft.sign !== sign.trim() || draft.light !== light;
  return <>
    {role === draft.baker ? <fieldset disabled={busy}>
      <legend>Arrange the pastry stands</legend>
      <div className="project-fields project-pastries">
        {draft.pastries.map((pastry, slot) => <label key={slot}>{["Left stand", "Middle stand", "Right stand"][slot]}
          <select aria-label={["Left stand", "Middle stand", "Right stand"][slot]} value={pastry ?? ""} onChange={(e) => void save({
            action: "window-pastry", number: draft.number, slot, value: e.currentTarget.value || null,
          })}><option value="">Empty</option><Options options={PASTRIES} /></select>
        </label>)}
      </div>
    </fieldset> : <div>
      <fieldset disabled={busy}>
        <legend>Pick the lights and write the sign</legend>
        <div className="project-fields">
          <label>Window lights<select aria-label="Window lights" value={light} onChange={(e) => setLight(e.currentTarget.value as Light)}>
            <Options options={WINDOW_LIGHTS} />
          </select></label>
          <label>Handwritten sign<input className="project-sign" value={sign} maxLength={42}
            onChange={(e) => setSign(e.currentTarget.value)} /></label>
        </div>
      </fieldset>
      {ready && edited && <button type="button" disabled={busy || !sign.trim()}
        onClick={() => void save({ action: "window-sign", number: draft.number, light, sign })}>Update lights and sign</button>}
      {!ready && edited && <ProjectPrimary disabled={busy || !sign.trim()}
        onClick={() => void save({ action: "window-sign", number: draft.number, light, sign })}>Save lights and sign</ProjectPrimary>}
    </div>}
    <p role="status">{draft.pastries.filter(Boolean).length} of 3 pastry stands ready · {draft.light ? "Lights and sign ready" : `Waiting for ${name(otherPlayer(draft.baker))}’s lights and sign`}</p>
    {ready && <ProjectPrimary disabled={busy}
      onClick={() => void save({ action: "window-publish", number: draft.number })}>Open the shutters</ProjectPrimary>}
  </>;
}

export function VillageEventResume({ disabled }: { disabled?: boolean }) {
  const active = useVillageProjects((s) => s.active);
  const view = useVillageProjects((s) => s.view);
  const suggestion = villageEventSuggestion(view);
  if (active || !suggestion) return null;
  return <button type="button" className="activity-turn project-suggestion" disabled={disabled}
    onClick={() => useVillageProjects.getState().open(suggestion.project)}>{suggestion.label}</button>;
}

export function VillageProjectsDock() {
  const session = useAccounts((s) => s.session);
  const status = useVisitsStore((s) => s.status);
  const roomId = useVisitsStore((s) => s.roomId);
  const seat = useVisitRainSeat();
  const visitRole = useVisitsStore((s) => s.role);
  const atWindow = useVillageMotion((s) => !!visitRole && atRainSeat({ ...s.position, area: "village" }, visitRole));
  const leftWindow = useRef(false);
  const changed = useVisitsStore((s) => s.projectsChange);
  const journal = useVisitsStore((s) => s.journalChange);
  const available = useVisitsStore((s) => !!s.role && (s.status === "online" || s.status === "reconnecting"));
  const playing = useVisitsStore((s) => playingBakeCarry(s) || isHideDashActive(s.hideDash));
  const outing = useOutingUI((s) => s.open);
  const album = useVillageAlbum((s) => !!s.active);
  const food = useVillageMotion((s) => !!s.baking || !!s.picnic);
  const ready = useGameStore((s) => s.sceneReady && !s.dialogue && !s.panel && !s.viewOnly);
  const { active, view, sending, error, unavailable } = useVillageProjects();
  const [menu, setMenu] = useState(false);
  const [time, setTime] = useState<ActivityTime | null>(null);
  const summary = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const seated = !!visitRole && !!seat?.seated[visitRole];
  useEffect(() => {
    if (atWindow || !seated) leftWindow.current = false;
    else if (!sending && status === "online" && !leftWindow.current) {
      leftWindow.current = true;
      void useVillageProjects.getState().save({ action: "seat-stand" });
    }
  }, [atWindow, seated, sending, status]);
  useEffect(() => {
    if (active) title.current?.focus();
  }, [active]);
  useEffect(() => {
    if (!session) return;
    void useVillageProjects.getState().refresh();
  }, [session, status, changed, journal]);
  useEffect(() => {
    if (!session) return;
    const refresh = () => {
      if (document.visibilityState === "visible") void useVillageProjects.getState().refresh();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [session]);
  useEffect(() => () => useVillageProjects.getState().open(null), []);
  useEffect(() => {
    if (playing || outing || album || food) useVillageProjects.getState().open(null);
  }, [playing, outing, album, food]);
  if (!session || unavailable || playing || outing || album || food) return null;
  const role = session.profile.role;
  const partner = role === "host" ? "guest" : "host";
  const extras = view?.extras;
  const duet = sameExtraVisit(extras?.tune, roomId) ? extras?.tune : null;
  const hunt = sameExtraVisit(extras?.buttonHunt, roomId) ? extras?.buttonHunt : null;
  const extraShortcut: { project: Project; label: string } | null = !available ? null :
    seat?.seated[partner] && !seat.seated[role] ? { project: "rain-seat", label: "Join at the window seat" } :
    duet?.rhythms[partner] && !duet.rhythms[role] ? { project: "tune", label: "Join bell and chimes" } :
    hunt && hunt.stage !== "done" ? { project: "button", label: "Find the lost button together" } : null;
  const reconnecting = status === "reconnecting" && !!active && active !== "corner" && active !== "mail" && active !== "scrapbook";
  return <section className="village-projects" aria-label="Village projects" data-open={!!active}>
    {active && view ? <>
      <header>
        <h2 ref={title} tabIndex={-1}>{projects[active].title}</h2>
        <button type="button" onClick={() => {
          useVillageProjects.getState().open(null);
          requestAnimationFrame(() => summary.current?.focus({ preventScroll: true }));
        }}>Close project</button>
      </header>
      <VillageProjectControls key={active} project={active} view={view} role={role}>
      <div className="project-body" aria-busy={sending}>
        {active === "scrapbook" && <VillageScrapbook view={view} busy={sending} />}
        {active === "corner" && <Corner view={view} busy={sending} role={role} />}
        {active === "mail" && <Delivery view={view} role={role} busy={sending} />}
        {active === "market" && <Market view={view} role={role} busy={sending || reconnecting} available={available} />}
        {active === "window" && <WindowWorkshop view={view} role={role} busy={sending || reconnecting} available={available} />}
        {(active === "festival" || active === "harvest" || active === "route") &&
          <VillageEventPanel key={active} project={active} view={view} role={role} busy={sending || reconnecting} available={available} />}
        {["tune", "button", "rain-seat"].includes(active) && view.extras && roomId &&
          <VillageVisitExtras key={active} project={active} extras={view.extras} role={role}
            busy={sending || status !== "online"} visit={roomId} />}
      </div>
      </VillageProjectControls>
      {reconnecting && <p className="project-feedback" role="status">Reconnecting to your visit…</p>}
      {sending && <p className="project-feedback" role="status">Saving…</p>}
      {error && <p className="project-feedback" role="alert">{error}</p>}
    </> : <>
      <button type="button" ref={summary} disabled={!ready} aria-haspopup="dialog" aria-expanded={menu}
        onClick={() => {
          useVillageMotion.getState().stop();
          if (view) { setTime(null); setMenu(true); }
          else void useVillageProjects.getState().refresh();
        }}>Village projects</button>
      {extraShortcut && <button type="button" className="primary" disabled={!ready}
        onClick={() => useVillageProjects.getState().open(extraShortcut.project)}>{extraShortcut.label}</button>}
      {view?.memories && <button type="button" disabled={!ready} onClick={() => useVillageProjects.getState().open("scrapbook")}>Shared scrapbook</button>}
      {view?.mailbox.inbox && <button type="button" className="primary" disabled={!ready}
        onClick={() => useVillageProjects.getState().open("mail")}>Parcel at your door</button>}
      {available && view?.market.order && <button type="button" disabled={!ready}
        onClick={() => useVillageProjects.getState().open("market")}>Resume visitor order</button>}
      {available && view?.window.draft && <button type="button" disabled={!ready}
        onClick={() => useVillageProjects.getState().open("window")}>Resume café window</button>}
      {!view && error && <p role="status">{error}</p>}
    </>}
    {menu && <Dialog title="Village projects" onClose={() => {
      setMenu(false);
      requestAnimationFrame(() => summary.current?.focus({ preventScroll: true }));
    }} className="activity-picker">
      <div className="activity-picker-head"><h2>Village projects</h2><ActivityTimeTabs value={time} onChange={setTime} /></div>
      <div className="activity-picker-body"><div className="activity-grid">
        <VillageProjectEntries time={time} onOpen={() => setMenu(false)} />
      </div></div>
    </Dialog>}
  </section>;
}
