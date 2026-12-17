import { cafeMenuStep } from "./CafeMenu";
import { useVillageProjects } from "../game/village-projects";
import { CAFE_ENDINGS } from "../../shared/cafe-menu.mjs";
import { RoomBreakButton } from "./ActivityBreak";
import { CafeCameraButton } from "./PicnicOuting";
import { ActivityDock, ActivitySheet, StageCaption } from "./ActivityDock";
import { PlayTogetherCard, RoundOptions, SelectedLabel } from "./PlayTogether";
import { useEffect, useRef, useState } from "react";
import {
  atServiceSpot, BAKING_ICINGS, BAKING_ORDERS, banquetAtCounter, carrierStop, COOKIES, DARK_AT, GOLD_AT, INGREDIENTS,
  banquetSeat, isBakeActive, ovenBaker, ovenHeat, recipeBaker, trayDecorator, recoverySpot, serviceCounter, TEAS,
} from "../../shared/bake-carry.mjs";
import { useGameStore } from "../game/store";
import { useVillageMotion } from "../game/village-motion";
import { VILLAGE_ACTIONS, VILLAGE_PICNIC, villageApproach } from "../game/village";
import { visitTime } from "../game/visit-clock";
import { useWorkCaption, WORK_CAPTION_MS, type VillageWork } from "../game/village-work";
import { useVisitsStore, visitPartnerName } from "../game/visits";
import "./bake-carry.css";

const icons: Record<string, string> = {
  Heart: "♥", Star: "✦", Flower: "✿", "Mint tea": "🌿", "Berry tea": "🍓", "Honey tea": "🍯",
};
const pipApproach = villageApproach(VILLAGE_ACTIONS.find(({ id }) => id === "pip")!);

export function BakeCarryEntry({ onStart }: { onStart?: () => void }) {
  const show = useVisitsStore((s) => s.bakeCarry?.available && s.bakeCarry.phase === "idle" &&
    s.players.every((player) => player.area === "village") && !s.hideDash?.endAt && (!s.keepsakeBox || ["idle", "open"].includes(s.keepsakeBox.phase)));
  const seated = useVisitsStore((s) => !!(s.benchTea?.seated.host || s.benchTea?.seated.guest));
  const canChoose = useVisitsStore((s) => s.bakeCarry?.jobsAvailable);
  const canPlan = useVisitsStore((s) => s.bakeCarry?.menuAvailable);
  const [lead, setLead] = useState<"host" | "guest">("host");
  if (!show) return null;
  return <details name="village-activity" className="bake-carry-entry">
    <summary data-pace="Multi-step"><span><strong>Bake, Carry &amp; Serve</strong>
      <small>Time the bake and balance the tray together.</small></span></summary>
    <p>Choose an order to invite your partner. Read the recipe, balance the tray, and serve a picnic together.</p>
    {canChoose && <fieldset className="banquet-job-picker">
      <legend>Who runs the oven?</legend>
      <div className="banquet-actions">
        <button type="button" aria-pressed={lead === "host"} onClick={() => setLead("host")}>Nancy</button>
        <button type="button" aria-pressed={lead === "guest"} onClick={() => setLead("guest")}>Melody</button>
      </div>
      <small>{lead === "host" ? "Melody" : "Nancy"} sets up the cooling tray and chooses the icing.</small>
    </fieldset>}
    <div className="banquet-orders">
      {canPlan && <button className="banquet-primary" disabled={seated} onClick={() => {
        useVisitsStore.getState().bakeCarryAction("plan-menu", undefined, undefined, lead);
        onStart?.();
      }}>Plan our picnic menu</button>}
      {BAKING_ORDERS.map((order) => (
        <button key={order.id} disabled={seated} onClick={() => {
          useVisitsStore.getState().bakeCarryAction("invite", order.id, undefined, lead);
          onStart?.();
        }}>
          {order.name}
        </button>
      ))}
    </div>
    {seated && <p>Stand up from the tea bench to begin.</p>}
  </details>;
}

export function BakeCarryHUD() {
  const round = useVisitsStore((s) => s.bakeCarry);
  const role = useVisitsStore((s) => s.role);
  const own = useVisitsStore((s) => s.players.find((p) => p.id === s.role));
  const friend = useVisitsStore((s) => s.players.find((p) => p.id !== s.role));
  const online = useVisitsStore((s) => s.status === "online");
  const offset = useVisitsStore((s) => s.clockOffset);
  const pause = useVisitsStore((s) => s.activityBreak?.kind === "bake-carry" ? s.activityBreak : null);
  const action = useVisitsStore((s) => s.bakeCarryAction);
  const village = useGameStore((s) => s.mode === "village");
  const ready = useGameStore((s) => s.sceneReady);
  const [now, setNow] = useState(0);
  const [cookie, setCookie] = useState("");
  const [tea, setTea] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [caption, setCaption] = useState("");
  const partner = role === "host" ? "guest" : "host";
  const friendName = friend?.name ?? (role === "host" ? "My Melody" : "Nancy");
  const work = round?.work?.[partner] as VillageWork | undefined;
  const workCaption = useWorkCaption(online ? work : null, friendName, undefined, WORK_CAPTION_MS);
  const previousRound = useRef<typeof round>(null);
  useEffect(() => {
    const previous = previousRound.current;
    previousRound.current = round;
    if (!round || !previous || previous.round !== round.round || !online || !role) return;
    const other = role === "host" ? "guest" : "host";
    const caption = round.grip[other] && !previous.grip[other] ? `${friendName} took their side of the tray.`
      : !round.guided && round.work?.[other]?.kind !== "serve" && round.served[other] && !previous.served[other]
        ? `${friendName} set their place.` : "";
    if (caption) setCaption(caption);
  }, [round, role, online, friend?.name]);
  useEffect(() => {
    if (!caption) return;
    const timer = setTimeout(() => setCaption(""), 4200);
    return () => clearTimeout(timer);
  }, [caption]);
  useEffect(() => {
    if (!(round?.ovenAt || round?.phase === "finish-tray") || pause) return;
    const timer = setInterval(() => setNow(visitTime()), 125);
    return () => clearInterval(timer);
  }, [round?.ovenAt, round?.phase, pause]);
  useEffect(() => {
    setCookie("");
    setTea("");
    setConfirmEnd(false);
  }, [round?.round]);
  useEffect(() => {
    if (pause || !round?.walkAt || !role || !online || !village || !ready) return;
    const target = carrierStop(round, role);
    const start = setTimeout(() => {
      useGameStore.getState().closePanel();
      useVillageMotion.getState().walkTo(target);
    }, Math.max(0, round.walkAt - visitTime() - offset));
    return () => clearTimeout(start);
  }, [round?.walkAt, round?.leg, role, online, village, ready, pause]);
  useEffect(() => {
    if (!round?.dropped || !online) {
      setRecovering(false);
      return;
    }
    if (pause || !recovering || !role || !round.available || !village || !ready) return;
    const dropped = round.dropped;
    const target = recoverySpot(dropped, role);
    const moveToCookie = () => {
      const motion = useVillageMotion.getState();
      if (motion.path.length || useGameStore.getState().panel) return;
      const own = useVisitsStore.getState().players.find((p) => p.id === role);
      if (atServiceSpot(own, dropped, 0.79)) {
        setRecovering(false);
        return;
      }
      motion.walkTo(target);
    };
    const offInput = useVillageMotion.subscribe((motion) => {
      if (motion.input.x || motion.input.z) setRecovering(false);
    });
    const retry = setInterval(moveToCookie, 480);
    return () => {
      clearInterval(retry);
      offInput();
    };
  }, [round?.dropped?.x, round?.dropped?.z, round?.available, online, recovering, role, village, ready, pause]);
  if (!round || !role || round.phase === "idle" || (!village && round.phase === "done")) return null;

  const available = online && round.available && village && friend?.area === "village";
  const ownCafe = atServiceSpot(own, serviceCounter(role), 0.64);
  const bothCafe = available && ownCafe && atServiceSpot(friend, serviceCounter(partner), 0.64);
  const ownTableSpot = banquetSeat(round, role);
  const ownSeat = atServiceSpot(own, ownTableSpot, 0.46);
  const bothSeats = available && ownSeat && atServiceSpot(friend, banquetSeat(round, partner), 0.46);
  const ovenRole = ovenBaker(round);
  const decorates = trayDecorator(round) === role;
  const baker = recipeBaker(round.step, ovenRole);
  const icingName = round.icing && BAKING_ICINGS[round.icing as keyof typeof BAKING_ICINGS];
  const bakingRole = baker === role;
  const time = pause?.at ?? Math.max(now, visitTime()) + offset;
  const heat = ovenHeat(round, time);
  const bakeText = !round.ovenAt ? round.heat > 0 ? "Too pale. Put the tray back to finish the bake." : "Get the tray ready for the oven."
    : heat < GOLD_AT ? "Edges still pale" : heat <= DARK_AT ? "Golden edges · pull now" : "Dark edges · still good to serve";
  const dropped = round.dropped;
  const pickup = dropped && atServiceSpot(own, dropped, 0.85) && atServiceSpot(friend, dropped, 1.85);
  const stage: Record<string, string> = {
    invite: "Invitation", menu: "Pick the menu", recipe: "Recipe", oven: "Oven", "finish-tray": "Finish the tray",
    lift: "Lift", carry: "Carry", serve: "Set the table", toast: "Toast", "close-picnic": "Pack up", done: "Order served",
  };
  function walk(point: { x: number; z: number }) {
    useGameStore.getState().closePanel();
    useVillageMotion.getState().walkTo(point);
  }

  const nearCounterStep = banquetAtCounter(round);
  const nearSeatStep = ["serve", "toast", "close-picnic"].includes(round.phase);
  const menuStep = cafeMenuStep({ round, baking: !decorates, role, friendName, available, atCounter: bothCafe, atTable: ownSeat, time });
  const bakingTime = Math.max(0, GOLD_AT - heat);
  const ovenCue = round.phase === "oven" && round.ovenAt
    ? heat < GOLD_AT ? `Golden in ${Math.ceil(bakingTime / 1000)}s`
      : heat <= DARK_AT ? "Golden edges · Pull now" : "Dark edges · Ready to serve"
    : "";
  const pullNow = !!ovenCue && heat >= GOLD_AT && heat <= DARK_AT;
  const shelter = round.shelter && !round.shelter.underCover ? round.shelter : null;
  const movingMeal = !!(shelter?.packed.host && shelter.packed.guest);
  const showerCue = shelter && (movingMeal ? bothSeats ? "You’re both under the awning. Set the same picnic back down."
    : ownSeat ? `Waiting for ${friendName} under the awning.` : "Bring your part of the picnic under the café awning."
    : shelter.packed[role] ? `Waiting for ${friendName} to pick up their part.`
      : decorates ? "Rain is falling. Gather the cups while your partner takes the tray." : "Rain is falling. Pick up the tray while your partner gathers the cups.");
  const primary =
    shelter ? movingMeal ? bothSeats ? <button className="banquet-primary" onClick={() => action("unpack-picnic")}>Set the picnic back down</button>
      : !ownSeat ? <button className="banquet-primary" disabled={!available || !ready}
        onClick={() => walk(ownTableSpot)}>Walk under the café awning</button> : null
      : shelter.packed[role] ? null : !ownSeat ? <button className="banquet-primary" disabled={!available || !ready}
        onClick={() => walk(ownTableSpot)}>Walk to the picnic table</button>
        : <button className="banquet-primary" disabled={!available} onClick={() => action("collect-picnic")}>{decorates ? "Gather the cups" : "Pick up the tray"}</button>
    : nearCounterStep && !ownCafe && village ? <button className="banquet-primary" disabled={!available || !ready}
      onClick={() => walk(serviceCounter(role))}>Walk to my café spot</button>
    : nearSeatStep && !ownSeat ? <button className="banquet-primary" disabled={!available || !ready}
      onClick={() => walk(ownTableSpot)}>Walk to my place setting</button>
    : round.guided && round.phase === "invite" && round.inviter !== role ? <button className="banquet-primary" disabled={!available}
      onClick={() => action("accept")}>Join {friend ? visitPartnerName(friend) : friendName}</button>
    : ["menu", "finish-tray", "close-picnic"].includes(round.phase) ? menuStep.primary
    : round.phase === "recipe" && !bakingRole ? <button className="banquet-primary" disabled={!bothCafe || round.shared}
      onClick={() => action("share")}>{round.shared ? "Card shared" : "Share recipe card"}</button>
    : round.phase === "recipe" ? <div className="banquet-actions banquet-ingredients" role="group" aria-label="Ingredients">
      {INGREDIENTS.map((item) => <button key={item} aria-label={`Add ${item}`} disabled={!bothCafe} onClick={() => action("add", item)}>
        <span className="banquet-add-label">Add </span>{item}
      </button>)}
    </div>
    : round.phase === "oven" && decorates && !round.trayReady ? <button className="banquet-primary" disabled={!bothCafe}
      onClick={() => action("tray")}>Get the cooling tray ready</button>
    : round.phase === "oven" && decorates && round.jobsAvailable && !round.menu ? <div className="banquet-actions banquet-icing" role="group" aria-label="Choose the icing">
      {Object.entries(BAKING_ICINGS).map(([id, name]) => <button key={id} disabled={!bothCafe || round.icing === id}
        aria-pressed={round.icing === id} onClick={() => action("icing", id)}>{name}</button>)}
    </div>
    : round.phase === "oven" && decorates ? null
    : round.phase === "oven" && round.ovenAt ? <button className="banquet-primary" disabled={!bothCafe || !round.trayReady}
      onClick={() => action("pull")}>Pull the cookies</button>
    : round.phase === "oven" ? <button className="banquet-primary" disabled={!bothCafe}
      onClick={() => action("oven")}>{round.heat ? "Return cookies to the oven" : "Put cookies in the oven"}</button>
    : round.phase === "lift" ? <button className="banquet-primary" disabled={!bothCafe || round.grip[role]} onClick={() => action("grip")}>
      {round.grip[role] ? `Waiting for ${friendName}${round.guided ? "" : " to grip"}`
        : round.guided ? "Carry to the picnic" : "Grip my side"}
    </button>
    : round.phase === "carry" && dropped && pickup ? <button className="banquet-primary" disabled={!available}
      onClick={() => action("pickup")}>Pick up cookie</button>
    : round.phase === "carry" && dropped ? <button className="banquet-primary" disabled={!available || !ready}
      onClick={() => { walk(recoverySpot(dropped, role)); setRecovering(true); }}>Walk to fallen cookie</button>
    : round.guided && round.phase === "carry" && round.walkAt
      ? round.steady[role] ? null : <button className="banquet-primary" disabled={!available} onClick={() => action("steady")}>Steady my side</button>
    : round.phase === "carry" ? <button className="banquet-primary" disabled={!available || !ready || round.walk[role]}
      onClick={() => action("walk")}>{round.walkAt ? `Walking to ${round.stop.name}`
        : round.walk[role] ? `Waiting for ${friendName} to walk` : round.guided ? "Continue to the picnic" : `Walk to ${round.stop.name}`}</button>
    : round.phase === "serve" && !round.served[role] ? <button className="banquet-primary" disabled={!available || (round.guided ? !bothSeats : !round.menu && (!cookie || !tea))}
      onClick={() => action("serve", cookie, tea)}>{round.guided ? "Serve our picnic" : round.menu ? "Serve my dessert and tea" : "Serve my setting"}</button>
    : round.phase === "toast" ? <button className="banquet-primary" disabled={!bothSeats || round.cheers[role]}
      onClick={() => action("cheers")}>Ready to toast</button>
    : round.phase === "done" ? <button className="banquet-primary" disabled={!available}
      onClick={() => round.menu ? action("plan-menu", undefined, undefined, ovenRole) : action("invite", round.order, undefined, ovenRole)}>
      {round.menu ? "Plan another picnic" : "Play again"}</button> : null;

  const otherAtCounter = !ownCafe ? "Meet at Momo’s counter." : `Waiting for ${friendName} at the counter.`;
  const guidedCue = !round.guided ? undefined
    : !online ? "Reconnecting to your village…"
    : !available ? `Waiting for ${friendName} to return.`
    : showerCue || (round.phase === "invite" ? round.inviter === role ? `Invitation sent to ${friendName}.` : `${friendName} invited you to a picnic.`
    : nearCounterStep && !bothCafe ? otherAtCounter
    : round.phase === "recipe" ? bakingRole ? `Add the next ingredient · ${round.step} of 6 added` : `Read the recipe to ${friendName}, or share the card.`
    : round.phase === "oven" && decorates && round.trayReady ? `${friendName} is watching the oven.`
    : round.phase === "lift" && round.grip[role] ? `${friendName} takes the other side.`
    : round.phase === "carry" && round.walkAt && !dropped ? round.steadiedAt ? "You steadied the tray together."
      : round.steady[role] ? `${friendName} can steady the other side.` : "Carrying together to the picnic."
    : round.phase === "serve" && ownSeat && !bothSeats ? `Waiting for ${friendName} to sit down.`
    : round.phase === "toast" && round.cheers[role] ? `Waiting for ${friendName} to raise a cup.` : undefined);
  const phases = round.menu ? ["menu", "recipe", "oven", "finish-tray", "lift", "carry", "serve", "toast", "close-picnic", "done"]
    : ["recipe", "oven", "lift", "carry", "serve", "toast", "done"];

  return (
    <section className="bake-carry" tabIndex={-1} aria-label="Bake, Carry & Serve round" data-banquet-phase={round.phase} data-active-dock={isBakeActive(round) || round.guided && round.phase === "invite" || undefined}>
      <header className="banquet-header">
        <strong>{round.name}</strong>
        <span>{stage[round.phase]}</span>
      </header>
      <ActivitySheet key={round.phase}>
      {menuStep.details}
      {isBakeActive(round) && !["menu", "finish-tray", "close-picnic"].includes(round.phase) && <ol className="banquet-progress" aria-label="Round progress">
        {["Recipe", "Oven", "Carry", "Set the table", "Toast"].map((label, index, labels) => {
          const step = stage[round.phase === "lift" ? "carry" : round.phase];
          return <li key={label} aria-current={label === step ? "step" : undefined}
            data-complete={index < labels.indexOf(step)}>{label === "Set the table" ? "Serve" : label}</li>;
        })}
      </ol>}
      {!available && round.phase !== "done" && <p role="status">Meet {friendName} in the village to continue.</p>}
      {round.phase === "invite" && <PlayTogetherCard>
        {round.menu?.replay && <p>Make the saved menu again · {round.name} and {round.menu.tea}</p>}
        {!round.guided && <p role="status">{round.inviter === role ? `Waiting for ${friendName} to accept the café order.` : `${friendName} invited you to take a café order.`}</p>}
        {round.jobsAvailable && <p>{ovenRole === "host" ? "Nancy" : "Melody"} · Oven lead<br />
          {ovenRole === "host" ? "Melody" : "Nancy"} · Cooling tray and icing</p>}
        {round.inviter !== role && <>
          {!round.guided && <button className="banquet-primary" disabled={!available} onClick={() => action("accept")}>Accept café challenge</button>}
          {round.jobsAvailable && <button disabled={!available} onClick={() => action("accept", "swap")}>Swap jobs and accept</button>}
        </>}
      </PlayTogetherCard>}
      {["recipe", "oven", "lift"].includes(round.phase) && !bothCafe && available &&
        <p role="status">{ownCafe ? `Waiting for ${friendName} at the counter.` : "Both players need to be at the café counter."}</p>}
      {round.phase === "recipe" && <>
        {round.jobsAvailable && <small>{decorates ? "Your job · Cooling tray and icing" : "Your job · Run the oven"}</small>}
        <p role="status">{bakingRole ? `Your turn to add ingredients. Ask ${friendName} for the recipe order.`
          : `${friendName} adds the ingredients. Read them out or share the recipe card.`} <strong>{round.step} of 6 added</strong></p>
        {!!round.recipe.length && <ol className="banquet-recipe" aria-label="Recipe card">
          {round.recipe.map((ingredient: string, i: number) => <li key={i} data-used={i < round.step % 3}>{ingredient}</li>)}
        </ol>}
        {round.recipeMisses > 0 && <small role="status">Recipe corrections {round.recipeMisses}</small>}
      </>}
      {round.phase === "oven" && <>
        <p role="status">{bakeText}</p>
        <div className="banquet-heat" aria-label="Oven heat">
          <progress max={DARK_AT + 3200} value={heat} aria-label="Baking progress" />
          <span style={{ left: `${GOLD_AT / (DARK_AT + 3200) * 100}%`, width: `${(DARK_AT - GOLD_AT) / (DARK_AT + 3200) * 100}%` }} />
        </div>
        <CafeCameraButton />
        {role === ovenRole && !round.trayReady && <small>{friendName} gets the cooling tray ready.</small>}
        {decorates && round.trayReady && !icingName && !round.menu && <small>Cooling tray ready. Choose the icing while the cookies bake.</small>}
        {icingName && <small role="status">{icingName} selected for this batch.</small>}
      </>}
      {round.phase === "lift" && <>
        <p role="status">{round.ovenResult === "golden" ? "Golden cookies! Each player takes one side of the tray." : "Toasty cookies! Take both sides of the tray to bring them along."}</p>
        {icingName && <small>{icingName} on the cookies.</small>}
      </>}
      {round.phase === "carry" && <>
        <p role="status">{dropped ? "A cookie fell! Meet at the dropped cookie to pick it up."
          : round.strain > 54 ? "Tray tilting! Pause together or catch up gently."
          : round.guided ? "Keep the tray level as you walk to the table."
            : `Next stop is ${round.stop.name}. Move together and keep the tray level.`}</p>
        <meter min={0} max={100} low={35} high={70} optimum={0} value={round.strain} aria-label="Tray tilt" />
        <div className="banquet-actions">
          {!round.guided && !dropped && <button disabled={!available} onClick={() => {
            useVillageMotion.getState().stop();
            action("hold");
          }}>Steady my side</button>}
          <small>{round.spills} {round.spills === 1 ? "spill" : "spills"}</small>
        </div>
      </>}
      {round.phase === "serve" && <>
        <p role="status">{round.served[role] ? `Your setting is ready. ${friendName} is finishing theirs.` : round.menu ? "Set out your chosen dessert and tea." : "Match your setting card at your side of the picnic table."}</p>
        <div className="banquet-setting" aria-label="Picture setting card">
          <span>{round.menu?.batch === "sundae" ? "Cookie crumble sundae"
            : round.menu ? round.name : `${icons[round.setting.cookie]} ${round.setting.cookie} cookie`}</span>
          <span>{icons[round.setting.tea]} {round.setting.tea}</span>
        </div>
        {!round.menu && ownSeat && !round.served[role] && <div className="banquet-place-options">
          <SettingChoices label="Cookie" choices={COOKIES} value={cookie} onChoose={setCookie} />
          <SettingChoices label="Tea" choices={TEAS} value={tea} onChoose={setTea} />
        </div>}
        {round.tableMisses[role] > 0 && !round.served[role] && <small role="status">Try again with the picture setting card. Corrections {round.tableMisses[role]}</small>}
      </>}
      {round.phase === "toast" && !shelter && <>
        <p role="status">{round.cheers[role] ? `Cup ready. Waiting for ${friendName}.`
          : round.shelter?.underCover ? `${round.name} and ${round.setting.tea} are ready under the awning. Raise your cups together.`
            : "Both place settings are ready. Raise your cups together."}</p>
      </>}
      {round.phase === "done" && <>
        <button disabled={!available || !ready} onClick={() => {
          action("cancel");
          useVillageMotion.getState().walkTo(VILLAGE_PICNIC, "picnic");
        }}>Stay for a picnic</button>
        {round.menu?.ending ? <>
          <p role="status">{CAFE_ENDINGS[round.menu.ending as keyof typeof CAFE_ENDINGS]?.result}</p>
          {round.menu.ending === "pip" && <button type="button" disabled={!ready || !online}
            onClick={() => walk(pipApproach)}>Walk to Pip</button>}
          <button type="button" onClick={() => useVillageProjects.getState().open("scrapbook")}>Open the shared scrapbook</button>
        </> : <p role="status">Cheers! You served the picnic together.</p>}
        <button disabled={!available || !ownSeat || !!round.tasted?.[role]} onClick={() => action("taste")}>
          {round.tasted?.[role] ? "Cookie tasted ✓" : "Taste your cookie"}
        </button>
        <dl className="banquet-score">
          {Object.entries(round.scores).map(([label, score]) => <div key={label}><dt>{label}</dt><dd>{Number(score)}/100</dd></div>)}
        </dl>
      </>}
      {isBakeActive(round) ? <RoundOptions>{!pause && <RoomBreakButton kind="bake-carry" round={round.round} />}
      {round.guided && round.shelterAvailable && !round.shelter && ["serve", "toast"].includes(round.phase) &&
        !round.cheers.host && !round.cheers.guest && <button disabled={!!pause || !bothSeats} onClick={() => action("rain")}>Invite a rain shower</button>}
      {confirmEnd ? <div className="banquet-confirm">
        <p role="status">End this order for both players?</p>
        <div className="banquet-actions">
          <button onClick={() => setConfirmEnd(false)}>Keep playing</button>
          <button disabled={!online} onClick={() => action("cancel")}>End the order</button>
        </div>
      </div> : <button className="banquet-end" disabled={!online} onClick={() => setConfirmEnd(true)}>End order</button>}
      </RoundOptions> : <button className="banquet-end" disabled={!online} onClick={() => action("cancel")}>
        {round.phase === "done" ? "Choose another order" : round.inviter !== role ? "Decline order" : "End order"}
      </button>}
      </ActivitySheet>
      {(primary || pause || menuStep.cue || guidedCue) && <ActivityDock
        progress={{ value: Math.max(0, phases.indexOf(round.phase)), total: phases.length - 1, label: "Café challenge progress" }}
        cue={pause ? undefined : guidedCue || menuStep.cue || ovenCue || (round.phase === "recipe" ? `${round.step} of 6 added` : undefined)}>{pause ? <RoomBreakButton kind="bake-carry" round={round.round} /> : primary}</ActivityDock>}
      {village && !pause && isBakeActive(round) && <StageCaption signal={pullNow} work={!!workCaption && !pullNow}>{pullNow ? ovenCue : caption || workCaption || ovenCue}</StageCaption>}
    </section>
  );
}

export const playingBakeCarry = (s: ReturnType<typeof useVisitsStore.getState>) => isBakeActive(s.bakeCarry);

function SettingChoices({ label, choices, value, onChoose }: {
  label: string;
  choices: string[];
  value: string;
  onChoose(choice: string): void;
}) {
  return (
    <fieldset className="banquet-choices">
      <legend>{label}</legend>
      <div>
        {choices.map((choice) => (
          <label key={choice}>
            <input type="radio" name={`banquet-${label}`} checked={choice === value} onChange={() => onChoose(choice)} />
            <span><i aria-hidden="true">{icons[choice]}</i>{choice}{choice === value && <SelectedLabel />}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
