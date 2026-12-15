import { BreakButton } from "./ActivityBreak";
import { ProjectDetails, ProjectPrimary } from "./VillageProjectControls";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  CROPS, DELIVERY_ROUTES, EVENT_PLACES, FESTIVAL_LIGHTS, FESTIVAL_SIGNS, FESTIVALS, festivalPhotoPlace,
  gardenCropName, gardenFlavor, gardenRecipeName, PLANTING_BEDS, PLANTING_CARD,
  GARDEN_RECIPES, ROUTE_LIMIT, deliveryElapsed,
} from "../../shared/village-events.mjs";
import { nearProject, projectStand } from "../../shared/village-projects.mjs";
import type { DeliveryRoute, EventPoint, Festival, FestivalTheme, Harvest, VillageEvents } from "../game/village-event-types";
import { visitTime } from "../game/visit-clock";
import { useVisitsStore, villagePartner } from "../game/visits";
import { useVillageMotion } from "../game/village-motion";
import { useVillageProjects, type ProjectAction, type Seat } from "../game/village-projects";
import { outingThumbnail, villagePhoto } from "../game/village-together";
import { StageCaption } from "./ActivityDock";
import { Walk } from "./VillageProjectWalk";
import { playActivitySound } from "../game/cozy-audio";
import { useGameStore } from "../game/store";

type Props = { view: VillageEvents; role: Seat; busy: boolean };
const name = (role: Seat) => role === "host" ? "Nancy" : "Melody";
const other = (role: Seat) => role === "host" ? "guest" : "host";
const save = (input: ProjectAction) => useVillageProjects.getState().save(input);

function useEventTime(active: boolean) {
  const offset = useVisitsStore((s) => s.clockOffset);
  const [clock, setClock] = useState(visitTime);
  useEffect(() => {
    if (!active) return;
    const tick = () => setClock(visitTime());
    tick();
    const interval = window.setInterval(tick, 200);
    return () => window.clearInterval(interval);
  }, [active]);
  return clock + offset;
}

function Station({ place, role, children }: { place: EventPoint; role: Seat; children: ReactNode }) {
  const here = useVillageMotion((s) => nearProject(s.position, place, 1.43));
  return here ? children : <Walk point={projectStand(place, role)}>{`Walk to ${place.label}`}</Walk>;
}

function Select({ label, options, value, onChange }: {
  label: string; options: Record<string, string>; value: string; onChange(value: string): void;
}) {
  return <label>{label}
    <select aria-label={label} value={value} onChange={(e) => onChange(e.currentTarget.value)}>
      {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  </label>;
}

function FestivalPanel({ view, role, busy }: Props) {
  const [theme, setTheme] = useState<FestivalTheme>("lantern");
  const festival = view.festival;
  const partner = useVisitsStore((s) => !!villagePartner(s));
  if (festival && festival.stage !== "done")
    return <FestivalRound key={festival.number} festival={festival} role={role} busy={busy} />;
  return <>
    {view.lastFestival && <figure className="village-event-photo">
      <img src={view.lastFestival.image} alt="Nancy and Melody at their festival" />
      <figcaption>{FESTIVALS[view.lastFestival.theme].title}</figcaption>
      <a href={view.lastFestival.image} download={`nancy-and-melody-festival-${view.lastFestival.number}.jpg`}>Download our photo</a>
    </figure>}
    <ProjectDetails label="Festival theme"><fieldset disabled={busy}>
      <legend>Choose a festival</legend>
      <Select label="Festival theme" options={Object.fromEntries(Object.entries(FESTIVALS).map(([id, f]) => [id, f.title]))}
        value={theme} onChange={(value) => setTheme(value as FestivalTheme)} />
    </fieldset></ProjectDetails>
    <p>One of you prepares the café menu. The other hangs lights, writes the sign, and welcomes the guests.</p>
    <ProjectPrimary disabled={busy || !partner}
      onClick={() => void save({ action: "festival-start", theme })}>{view.lastFestival ? "Plan another festival" : "Start festival setup"}</ProjectPrimary>
  </>;
}

function FestivalRound({ festival: f, role, busy }: { festival: Festival; role: Seat; busy: boolean }) {
  const chef = f.cook === role;
  const config = FESTIVALS[f.theme];
  const [food, setFood] = useState(f.menu?.food ?? Object.keys(config.foods)[0]);
  const [drink, setDrink] = useState(f.menu?.drink ?? Object.keys(config.drinks)[0]);
  const [light, setLight] = useState(f.decor?.light ?? "honey");
  const [style, setStyle] = useState(f.decor?.style ?? "ribbon");
  const [sign, setSign] = useState(f.decor?.sign ?? config.sign);
  const act = (action: string, fields: Record<string, string | number> = {}) => save({ action, number: f.number, ...fields });
  const partner = useVisitsStore((s) => !!villagePartner(s));
  if (f.stage === "photo") return <FestivalPhoto festival={f} busy={busy} role={role} />;
  if (f.stage === "toast") return <>
    <h3>Festival picnic toast</h3>
    {f.reaction && <p role="status">{f.reaction}</p>}
    <p>Bring the festival special to the picnic table. Both players raise a cup before the photo.</p>
    <Station place={EVENT_PLACES.picnic} role={role}>
      {f.toast[role] ? <p role="status">Your cup is raised. Waiting for {name(other(role))}.</p> :
        <ProjectPrimary disabled={busy} onClick={() => void act("festival-toast")}>Raise my festival cup</ProjectPrimary>}
    </Station>
  </>;
  return <>
    <h3>{config.title}</h3>
    {f.stage === "setup" ? <>
      <p>{name(f.cook)} prepares the menu. {name(other(f.cook))} sets up the plaza.</p>
      <p role="status">{f.menu ? "Menu ready" : "Menu pending"} · {f.decor ? "Lights and sign ready" : "Lights and sign pending"}</p>
      {!f.menu && !f.decor && <button type="button" disabled={busy} onClick={() => void act("festival-swap")}>Swap festival jobs</button>}
      {f.menu && f.decor ? <Station place={EVENT_PLACES.stall} role={role}>
        <ProjectPrimary disabled={busy || !partner}
          onClick={() => void act("festival-open")}>Welcome festival guests</ProjectPrimary>
      </Station> : chef ? <Station place={EVENT_PLACES.kitchen} role={role}>
        <ProjectDetails label="Menu choices"><fieldset disabled={busy}><legend>Prepare the festival menu</legend>
          <div className="project-fields">
            <Select label="Festival special" options={config.foods} value={food} onChange={setFood} />
            <Select label="Festival drink" options={config.drinks} value={drink} onChange={setDrink} />
          </div>
          {(!f.menu || f.menu.food !== food || f.menu.drink !== drink) && <ProjectPrimary disabled={busy}
            onClick={() => void act("festival-menu", { food, drink })}>{f.menu ? "Update the menu" : "Set out the first tray"}</ProjectPrimary>}
        </fieldset></ProjectDetails>
      </Station> : <Station place={EVENT_PLACES.lights} role={role}>
        <ProjectDetails label="Lights and sign"><fieldset disabled={busy}><legend>Decorate the plaza</legend>
          <div className="project-fields">
            <Select label="Festival lights" options={FESTIVAL_LIGHTS} value={light} onChange={(value) => setLight(value as keyof typeof FESTIVAL_LIGHTS)} />
            <Select label="Sign style" options={FESTIVAL_SIGNS} value={style} onChange={(value) => setStyle(value as keyof typeof FESTIVAL_SIGNS)} />
          </div>
          <label>Your festival sign<input value={sign} maxLength={36} onChange={(e) => setSign(e.currentTarget.value)} /></label>
          {(!f.decor || f.decor.sign !== sign.trim() || f.decor.style !== style || f.decor.light !== light) &&
            <ProjectPrimary disabled={busy || !sign.trim()} onClick={() => void act("festival-decor", { light, style, sign })}>
              {f.decor ? "Update the decorations" : "Light the lanterns"}
            </ProjectPrimary>}
        </fieldset></ProjectDetails>
      </Station>}
    </> : <>
      {f.reaction && <p role="status">{f.reaction}</p>}
      <p role="status">Guests served {f.served} of {config.guests.length}. {config.guests[f.served].name} is at the stall.</p>
      {f.returning && <p>{config.guests[f.served].name} came back for a favorite.</p>}
      <Station place={EVENT_PLACES.stall} role={role}>
        {f.clue && <p className="project-clues">“{f.clue}”</p>}
        {f.packed ? chef ? <p>Tray ready. {name(other(role))} can serve it.</p> :
          <ProjectPrimary disabled={busy}
            onClick={() => void act("festival-serve", { order: f.served })}>{`Serve ${config.guests[f.served].name}`}</ProjectPrimary> :
          chef ? <ProjectDetails label="Pastry and drink choices"><fieldset disabled={busy}><legend>Pack the guest’s order</legend>
            {!f.clue && <p>Ask {name(other(role))} for the order, or have them share the written clue.</p>}
            <div className="project-fields">
              <Select label="Guest pastry" options={config.foods} value={food} onChange={setFood} />
              <Select label="Guest drink" options={config.drinks} value={drink} onChange={setDrink} />
            </div>
            {f.correction && <p role="status">{f.correction === "both" ? "Check both choices again." : `The ${f.correction} needs a different choice.`}</p>}
            <ProjectPrimary disabled={busy} onClick={() => void act("festival-pack", { food, drink, order: f.served })}>Pack the festival tray</ProjectPrimary>
            {f.returning && <button type="button" disabled={busy} onClick={() => void act("festival-sample", { food, drink, order: f.served })}>Offer a different pairing</button>}
          </fieldset></ProjectDetails> :
          f.clueShared ? null : <ProjectPrimary disabled={busy}
            onClick={() => void act("festival-share", { order: f.served })}>Share this order</ProjectPrimary>}
      </Station>
    </>}
  </>;
}

function FestivalPhoto({ festival: f, role, busy }: { festival: Festival; role: Seat; busy: boolean }) {
  const now = useEventTime(!!f.photoAt);
  const attempt = useRef<number | null>(null);
  const place = festivalPhotoPlace(f);
  const partnerHere = useVisitsStore((s) => nearProject(villagePartner(s), place, 1.45));
  const here = useVillageMotion((s) => nearProject(s.position, place, 1.42));
  const active = !!f.photoAt && now < f.photoAt + 12000;
  const countdown = f.photoAt ? Math.ceil((f.photoAt - now) / 1000) : 0;
  useEffect(() => {
    const at = f.photoAt;
    if (!at || now < at || !active || !here || !partnerHere || busy || attempt.current === at || !villagePhoto.capture) return;
    attempt.current = at;
    void outingThumbnail(villagePhoto.capture(), 1.28).then((image) => {
      if (image) return save({ action: "festival-upload", number: f.number, at, image });
    }).catch(() => { useVillageProjects.setState({ error: "The camera didn’t save the shot. Get ready for another photo." }); });
  }, [now, active, f.photoAt, f.number, here, partnerHere, busy]);
  return <>
    <h3>Closing group photo</h3>
    <p>Stand together at {place.label}. Both players need to be ready for the countdown.</p>
    <Station place={place} role={role}>
      <p role="status">{!partnerHere ? `Waiting for ${name(other(role))} at the photo spot.` :
        active ? countdown > 0 ? `Photo in ${countdown}` : "Taking your photo…" : f.ready[role] && !f.photoAt ? "You’re ready. Waiting for your partner." : "Ready for the closing photo?"}</p>
      {active && <StageCaption>{countdown > 0 ? `Photo in ${countdown}` : "Hold that pose."}</StageCaption>}
      {!active && (!f.ready[role] || !!f.photoAt) && <ProjectPrimary disabled={busy || !partnerHere}
        onClick={() => void save({ action: "festival-ready", number: f.number })}>{f.photoAt ? "Try another photo" : "Ready for our photo"}</ProjectPrimary>}
    </Station>
  </>;
}

function HarvestPanel({ view, role, busy }: Props) {
  const h = view.harvest;
  const partner = useVisitsStore((s) => !!villagePartner(s));
  if (h && h.plan && (h.stage !== "done" || !h.tasted?.[role]))
    return <PairedHarvest key={h.number} h={h} plan={h.plan} role={role} busy={busy} />;
  if (h && h.stage !== "done") return <HarvestRound key={h.number} h={h} role={role} busy={busy} />;
  return <>
    <p>{h ? "Your picnic is served. The food will stay on the table until you start a new one." : "One of you reads Pip’s planting card and the other picks a bed. What grows becomes part of your picnic."}</p>
    {h?.plan && h.tasted?.[role] && <p role="status">{gardenFlavor(h)}</p>}
    {h?.plan && !h.tasted?.[other(role)] && <p>Waiting for {name(other(role))} to taste the picnic.</p>}
    <ProjectPrimary disabled={busy || !partner || (!!h?.plan && !h.tasted?.[other(role)])}
      onClick={() => void save({ action: "harvest-start", format: "paired" })}>{h ? "Plant another picnic" : "Start a garden picnic"}</ProjectPrimary>
  </>;
}

function PairedHarvest({ h, plan, role, busy }: { h: Harvest; plan: NonNullable<Harvest["plan"]>; role: Seat; busy: boolean }) {
  const reads = role === plan.reader;
  const planter = other(plan.reader);
  const ripeAt = h.ripeAt[planter];
  const now = useEventTime(h.stage === "grow" && !!ripeAt);
  const act = (action: string, fields: Record<string, string> = {}) => save({ action, number: h.number, ...fields });
  const card = plan.intent && PLANTING_CARD[plan.intent];
  const kind = role === h.berriesBy ? "berries" : "herbs";
  const recipe = kind === "berries" ? h.crops.berries ? "topping" : "shortbread" : h.crops.herbs ? "hot" : "house";
  const recipeAction = { topping: "Top the shortcake with berries", shortbread: "Plate the butter shortbread", hot: "Brew our garden tea", house: "Pour the house tea" }[recipe];
  if (h.stage === "done") return <Station place={EVENT_PLACES.picnic} role={role}>
    <p>{gardenRecipeName(h, "berries")} and {gardenRecipeName(h, "herbs")}</p>
    <ProjectPrimary disabled={busy} onClick={async () => {
      if (await act("harvest-taste")) {
        playActivitySound(h.crops.berries ? "crunch" : "sip");
        useGameStore.getState().react(h.crops.berries ? "softHappy" : "sip");
      }
    }}>Taste the garden picnic</ProjectPrimary>
  </Station>;
  if (h.stage === "serve") return <Station place={EVENT_PLACES.picnic} role={role}>
    {h.served[role] ? <p role="status">Your part is on the table.</p> :
      <ProjectPrimary disabled={busy} onClick={() => void act("harvest-serve")}>{kind === "berries" ? "Set out the pastry" : "Set out the cups"}</ProjectPrimary>}
  </Station>;
  if (h.stage === "cook") return <Station place={EVENT_PLACES.kitchen} role={role}>
    {card && <p role="status">{gardenCropName(h)} is ready for the picnic.</p>}
    {h.recipes[kind] ? <p role="status">Your recipe is ready. Waiting for {name(other(role))}.</p> :
      <ProjectPrimary disabled={busy} onClick={() => void act("harvest-cook", { recipe })}>{recipeAction}</ProjectPrimary>}
  </Station>;
  const seconds = ripeAt ? Math.max(0, Math.ceil((ripeAt - now) / 1000)) : null;
  return <>
    <p>{name(plan.reader)} reads Pip’s card. {name(planter)} plants and waters.</p>
    <Station place={EVENT_PLACES.garden} role={role}>
      {!card ? reads ? <>
        <p>Pip’s card says mint makes garden tea, and strawberries make a fresh topping. You have room for one crop.</p>
        <button disabled={busy} onClick={() => void act("harvest-plan", { crop: "mint" })}>Mint for tea</button>
        <button disabled={busy} onClick={() => void act("harvest-plan", { crop: "strawberry" })}>Strawberries for topping</button>
      </> : <p role="status">Waiting for {name(plan.reader)} to read Pip’s card.</p> : !plan.bed ? reads
        ? <p role="status">Pip’s card says {card.label.toLowerCase()} grows best in the {PLANTING_BEDS[card.bed as keyof typeof PLANTING_BEDS].toLowerCase()}. Tell {name(planter)} which bed to choose.</p>
        : <><p role="status">{card.label} is picked. Ask {name(plan.reader)} which bed Pip recommends.</p>
          {Object.entries(PLANTING_BEDS).map(([bed, label]) => <button key={bed} disabled={busy}
            onClick={() => void act("harvest-bed", { bed })}>{label}</button>)}</>
      : seconds === null ? reads ? <p role="status">The seeds are planted. {name(planter)} can water the bed.</p> :
        <ProjectPrimary disabled={busy} onClick={() => void act("harvest-water")}>Water my bed</ProjectPrimary>
      : seconds > 0 ? <p role="status">Sprouts are growing · {seconds}s</p> : <>
        <p role="status">{plan.bed !== card.bed ? "A surprise crop grew. You can still use it!" : "Your crop is ripe."} {gardenCropName(h)}</p>
        {reads && <ProjectPrimary disabled={busy} onClick={() => void act("harvest-pick")}>Pick our crop</ProjectPrimary>}
      </>}
    </Station>
  </>;
}

function HarvestRound({ h, role, busy }: { h: Harvest; role: Seat; busy: boolean }) {
  const kind = role === h.berriesBy ? "berries" : "herbs";
  const [crop, setCrop] = useState<string>(h.crops[kind] ?? Object.keys(CROPS[kind])[0]);
  const [recipe, setRecipe] = useState<string>(h.recipes[kind] ?? Object.keys(GARDEN_RECIPES[kind])[0]);
  const ripeAt = h.ripeAt[role];
  const now = useEventTime(h.stage === "grow" && !!ripeAt);
  const seconds = ripeAt ? Math.max(0, Math.ceil((ripeAt - now) / 1000)) : null;
  const act = (action: string, fields: Record<string, string> = {}) => save({ action, number: h.number, ...fields });
  return <>
    <p>{name(h.berriesBy)} handles the berries. {name(other(h.berriesBy))} handles the herbs.</p>
    {h.stage === "grow" ? <Station place={EVENT_PLACES.garden} role={role}>
      {!h.watered[role] ? <ProjectDetails label="Choose seeds"><fieldset disabled={busy}><legend>Your crop</legend>
        <Select label="Choose seeds" options={CROPS[kind]} value={crop} onChange={setCrop} />
        <div className="project-buttons">
          {crop !== h.crops[kind] ? <ProjectPrimary disabled={busy} onClick={() => void act("harvest-plant", { crop })}>Plant the seeds</ProjectPrimary> :
            <ProjectPrimary disabled={busy} onClick={() => void act("harvest-water")}>Water my bed</ProjectPrimary>}
        </div>
      </fieldset></ProjectDetails> : <>
        <p role="status">{h.harvested[role] ? `Your crop is picked. Waiting for ${name(other(role))}.` :
          seconds === null ? "Your bed is watered. Both beds need water." : seconds ? `Crops are growing · ${seconds}s` : "Your crop is ready to pick."}</p>
        {seconds === 0 && !h.harvested[role] &&
          <ProjectPrimary disabled={busy} onClick={() => void act("harvest-pick")}>Pick my crop</ProjectPrimary>}
      </>}
    </Station> : h.stage === "cook" ? <Station place={EVENT_PLACES.kitchen} role={role}>
      {h.recipes[kind] ? <p role="status">Your recipe is ready. Waiting for {name(other(role))}.</p> :
        <ProjectDetails label="Pick a recipe"><fieldset disabled={busy}><legend>Make your recipe at the café</legend>
          <Select label="Picnic recipe" options={kind === "berries" ? { tart: GARDEN_RECIPES.berries.tart, shortcake: GARDEN_RECIPES.berries.shortcake }
            : { hot: GARDEN_RECIPES.herbs.hot, iced: GARDEN_RECIPES.herbs.iced }} value={recipe} onChange={setRecipe} />
          <ProjectPrimary disabled={busy} onClick={() => void act("harvest-cook", { recipe })}>{kind === "berries" ? "Bake our berries" : "Brew our herbs"}</ProjectPrimary>
        </fieldset></ProjectDetails>}
    </Station> : <Station place={EVENT_PLACES.picnic} role={role}>
      {h.served[role] ? <p role="status">Your place is served. Waiting for {name(other(role))}.</p> :
        <ProjectPrimary disabled={busy}
          onClick={() => void act("harvest-serve")}>{kind === "berries" ? "Set our pastry on the table" : "Pour our garden tea"}</ProjectPrimary>}
    </Station>}
  </>;
}

function RouteMap({ map }: { map: NonNullable<DeliveryRoute["map"]> }) {
  const x = (v: number) => (v + 12) * 10;
  const y = (v: number) => (v + 9.5) * 8;
  return <figure className="delivery-map">
    <svg viewBox="0 0 240 152" role="img" aria-label={`Map of ${map.name}. The crossed lane is closed by a puddle.`}>
      <path d="M35 49 Q120 61 205 49 M32 107 Q120 96 207 107 M61 20 Q63 78 61 125 M178 22 Q173 77 182 131"
        fill="none" stroke="#c1a789" strokeWidth="5" strokeLinecap="round" />
      <path d={[map.start, ...map.stops].map((p, i) => `${i ? "L" : "M"}${x(p.x)} ${y(p.z)}`).join(" ")}
        fill="none" stroke="#774e78" strokeWidth="2" strokeDasharray="4 3" />
      <ellipse cx={x(map.closed.x)} cy={y(map.closed.z)} rx="12" ry="7" fill="#adcede" />
      <path d={`M${x(map.closed.x) - 5} ${y(map.closed.z) - 4} l10 8 m0 -8 l-10 8`} stroke="#733d4a" strokeWidth="2" />
      {map.map.map((point, i) => <g key={point.label}>
        <circle cx={x(point.x)} cy={y(point.z)} r="7" fill={map.next?.label === point.label ? "#854c79" : "#55795b"} />
        <text x={x(point.x)} y={y(point.z) + 3} fill="white" fontSize="9" textAnchor="middle">{i + 1}</text>
      </g>)}
    </svg>
    <figcaption>{map.name} · A puddle closes the usual lane.</figcaption>
    <ol>{map.map.map((point) => <li key={point.label}>{point.label}</li>)}</ol>
  </figure>;
}

function DeliveryPanel({ view, role, busy }: Props) {
  const route = view.route;
  const partner = useVisitsStore((s) => !!villagePartner(s));
  const supportsBreak = useVisitsStore((s) => s.activityBreakAvailable);
  const now = useEventTime(!!route?.started && route.stage !== "done" && !route.break);
  if (!route || route.stage === "done") return <>
    {route?.finished && route.started !== null && <p role="status">Delivered and unpacked together in {Math.ceil(deliveryElapsed(route, route.finished) / 1000)} seconds.
      {route.mode === "timed" && route.best[route.variant] ? ` Best on ${DELIVERY_ROUTES[route.variant].name}: ${Math.ceil(route.best[route.variant]! / 1000)}s.` : ""}</p>}
    <p>The navigator reads the route. The carrier follows the pins and walks the basket to the picnic table.</p>
    <div className="project-buttons">
      <ProjectPrimary disabled={busy || !partner} onClick={() => void save({ action: "route-start", mode: "relaxed" })}>Start relaxed delivery</ProjectPrimary>
      <button type="button" disabled={busy || !partner} onClick={() => void save({ action: "route-start", mode: "timed" })}>Start timed delivery</button>
    </div>
  </>;
  const guide = role === route.guide;
  const path = DELIVERY_ROUTES[route.variant];
  const nextPin = route.map?.next;
  const act = (action: string, fields: Record<string, string | number> = {}) => save({ action, number: route.number, ...fields });
  const elapsed = deliveryElapsed(route, now);
  const canBreak = supportsBreak && route.mode === "timed" && route.started !== null;
  return <>
    <p>{name(route.guide)} reads the map. {name(other(route.guide))} carries the basket.</p>
    {route.mode === "timed" && !!route.started && <p>{Math.ceil(elapsed / 1000)}s elapsed · {elapsed <= ROUTE_LIMIT ? "Try to finish within 85s" : "Keep going to finish your delivery"}</p>}
    {guide && route.map && route.stage !== "unpack" && <ProjectDetails label="Route map">
      <RouteMap map={route.map} />
      {!route.break && route.stage === "carry" && !route.waypoint && <div className="project-buttons">
        {route.map.map.map((point) => <button type="button" key={point.label} disabled={busy}
          onClick={() => void act("route-guide", { label: point.label, stop: route.stop })}>Pin {point.label}</button>)}
      </div>}
    </ProjectDetails>}
    {canBreak && (route.break
      ? <ProjectPrimary disabled={busy || !partner || route.break.ready[role]}
        onClick={() => void act("route-ready", { at: route.break!.at })}>
        {route.break.ready[role] ? "Waiting for " + name(other(role)) : "Ready to continue"}
      </ProjectPrimary>
      : <BreakButton online={partner && !busy} onPress={() => void act("route-break")} />)}
    {route.break ? <p role="status">{route.break.by === role ? "Taking a break." : `${name(other(role))} needs a minute.`}
      {" "}Your map and progress are saved.</p> : route.stage === "pickup" ? guide ? <p role="status">Waiting for {name(other(role))} to pick up the basket.</p> :
      <Station place={path.start} role={role}>
        <ProjectPrimary disabled={busy} onClick={() => void act("route-pickup")}>Pick up the delivery basket</ProjectPrimary>
      </Station> :
      route.stage === "unpack" ? <Station place={EVENT_PLACES.picnic} role={role}>
        {route.unpacked[role] ? <p role="status">Your half is unpacked. Waiting for {name(other(role))}.</p> :
          <ProjectPrimary disabled={busy} onClick={() => void act("route-unpack")}>Unpack my half</ProjectPrimary>}
      </Station> : <>
        <p>Stop {route.stop + 1} of {path.stops.length}</p>
        {guide ? route.waypoint ? <p role="status">Pin sent for {route.waypoint.label}. Guide {name(other(role))} around the puddle.</p> :
          nextPin ? <ProjectPrimary disabled={busy}
            aria-description="Send this map pin to your partner"
            onClick={() => void act("route-guide", { label: nextPin.label, stop: route.stop })}>
            {nextPin.label}
          </ProjectPrimary> : null :
          route.waypoint ? <Station place={route.waypoint} role={role}>
            <ProjectPrimary disabled={busy}
              onClick={() => void act("route-arrive", { stop: route.stop })}>Check in at {route.waypoint.label}</ProjectPrimary>
          </Station> : <p role="status">Waiting for {name(other(role))} to send the next map pin.</p>}
      </>}
  </>;
}

export function VillageEventPanel({ project, available, ...props }: Props & {
  project: "festival" | "harvest" | "route"; available: boolean;
}) {
  if (!available) return <p>Meet in a private village visit to play this activity together.</p>;
  if (project === "festival") return <FestivalPanel {...props} />;
  if (project === "harvest") return <HarvestPanel {...props} />;
  return <DeliveryPanel {...props} />;
}
