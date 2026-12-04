import { PlayTogetherCard, RoundOptions, SelectedLabel } from "./PlayTogether";
import { useEffect, useState } from "react";
import {
  atServiceSpot, BAKING_ORDERS, carrierStop, COOKIES, DARK_AT, GOLD_AT, INGREDIENTS,
  isBakeActive, ovenHeat, recipeBaker, recoverySpot, serviceCounter, serviceSeat, TEAS,
} from "../../shared/bake-carry.mjs";
import { useGameStore } from "../game/store";
import { useVillageMotion } from "../game/village-motion";
import { visitTime } from "../game/visit-clock";
import { useVisitsStore } from "../game/visits";
import "./bake-carry.css";

const icons: Record<string, string> = {
  Heart: "♥", Star: "✦", Flower: "✿", "Mint tea": "🌿", "Berry tea": "🍓", "Honey tea": "🍯",
};

export function BakeCarryEntry({ onStart }: { onStart?: () => void }) {
  const show = useVisitsStore((s) => s.bakeCarry?.available && s.bakeCarry.phase === "idle" &&
    s.players.every((player) => player.area === "village") && !s.hideDash?.endAt && (!s.keepsakeBox || ["idle", "open"].includes(s.keepsakeBox.phase)));
  const seated = useVisitsStore((s) => !!(s.benchTea?.seated.host || s.benchTea?.seated.guest));
  if (!show) return null;
  return <details name="village-activity" className="bake-carry-entry">
    <summary data-pace="Multi-step"><span><strong>Bake, Carry &amp; Serve</strong>
      <small>Time the bake and balance the tray together.</small></span></summary>
    <p>Choose an order to invite your partner. Read the recipe, balance the tray, and serve a picnic together.</p>
    <div className="banquet-orders">
      {BAKING_ORDERS.map((order) => (
        <button key={order.id} disabled={seated} onClick={() => {
          useVisitsStore.getState().bakeCarryAction("invite", order.id);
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
  const action = useVisitsStore((s) => s.bakeCarryAction);
  const village = useGameStore((s) => s.mode === "village");
  const ready = useGameStore((s) => s.sceneReady);
  const [now, setNow] = useState(0);
  const [cookie, setCookie] = useState("");
  const [tea, setTea] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  useEffect(() => {
    if (!round?.ovenAt) return;
    const timer = setInterval(() => setNow(visitTime()), 125);
    return () => clearInterval(timer);
  }, [round?.ovenAt]);
  useEffect(() => {
    setCookie("");
    setTea("");
    setConfirmEnd(false);
  }, [round?.round]);
  useEffect(() => {
    if (!round?.walkAt || !role || !online || !village || !ready) return;
    const target = carrierStop(round, role);
    const start = setTimeout(() => {
      useGameStore.getState().closePanel();
      useVillageMotion.getState().walkTo(target);
    }, Math.max(0, round.walkAt - visitTime() - offset));
    return () => clearTimeout(start);
  }, [round?.walkAt, round?.leg, role, online, village, ready]);
  useEffect(() => {
    if (!round?.dropped || !online) {
      setRecovering(false);
      return;
    }
    if (!recovering || !role || !round.available || !village || !ready) return;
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
  }, [round?.dropped?.x, round?.dropped?.z, round?.available, online, recovering, role, village, ready]);
  if (!round || !role || round.phase === "idle" || (!village && round.phase === "done")) return null;

  const partner = role === "host" ? "guest" : "host";
  const friendName = friend?.name ?? (role === "host" ? "My Melody" : "Nancy");
  const available = online && round.available && village && friend?.area === "village";
  const ownCafe = atServiceSpot(own, serviceCounter(role), 0.64);
  const bothCafe = available && ownCafe && atServiceSpot(friend, serviceCounter(partner), 0.64);
  const ownSeat = atServiceSpot(own, serviceSeat(role), 0.46);
  const bothSeats = available && ownSeat && atServiceSpot(friend, serviceSeat(partner), 0.46);
  const baker = recipeBaker(round.step);
  const bakingRole = baker === role;
  const heat = ovenHeat(round, Math.max(now, visitTime()) + offset);
  const bakeText = !round.ovenAt ? round.heat > 0 ? "Too pale. Put the tray back to finish the bake." : "Get the tray ready for the oven."
    : heat < GOLD_AT ? "Edges still pale" : heat <= DARK_AT ? "Golden edges · pull now" : "Dark edges · still good to serve";
  const dropped = round.dropped;
  const pickup = dropped && atServiceSpot(own, dropped, 0.85) && atServiceSpot(friend, dropped, 1.85);
  const stage: Record<string, string> = {
    invite: "Invitation", recipe: "Recipe", oven: "Oven", lift: "Lift", carry: "Carry",
    serve: "Set the table", toast: "Toast", done: "Order served",
  };
  function walk(point: { x: number; z: number }) {
    useGameStore.getState().closePanel();
    useVillageMotion.getState().walkTo(point);
  }

  return (
    <section className="bake-carry" tabIndex={-1} aria-label="Bake, Carry & Serve round" data-banquet-phase={round.phase}>
      <header className="banquet-header">
        <strong>{round.name}</strong>
        <span>{stage[round.phase]}</span>
      </header>
      {isBakeActive(round) && <ol className="banquet-progress" aria-label="Round progress">
        {["Recipe", "Oven", "Carry", "Set the table", "Toast"].map((label, index, labels) => {
          const step = stage[round.phase === "lift" ? "carry" : round.phase];
          return <li key={label} aria-current={label === step ? "step" : undefined}
            data-complete={index < labels.indexOf(step)}>{label === "Set the table" ? "Serve" : label}</li>;
        })}
      </ol>}
      {!available && round.phase !== "done" && <p role="status">Meet {friendName} in the village to continue.</p>}
      {round.phase === "invite" && <PlayTogetherCard>
        <p role="status">{round.inviter === role ? `Waiting for ${friendName} to accept the café order.` : `${friendName} invited you to take a café order.`}</p>
        {round.inviter !== role && <button className="banquet-primary" disabled={!available} onClick={() => action("accept")}>Accept café challenge</button>}
      </PlayTogetherCard>}
      {["recipe", "oven", "lift"].includes(round.phase) && !bothCafe && available &&
        <p role="status">{ownCafe ? `Waiting for ${friendName} at the counter.` : "Both players need to be at the café counter."}</p>}
      {["recipe", "oven", "lift"].includes(round.phase) && !ownCafe && village &&
        <button className="banquet-primary" disabled={!available || !ready} onClick={() => walk(serviceCounter(role))}>Walk to my café spot</button>}
      {round.phase === "recipe" && <>
        <p role="status">{bakingRole ? `Your turn to add ingredients. Ask ${friendName} for the recipe order.`
          : `${friendName} adds the ingredients. Read them out or share the recipe card.`} <strong>{round.step} of 6 added</strong></p>
        {!!round.recipe.length && <ol className="banquet-recipe" aria-label="Recipe card">
          {round.recipe.map((ingredient: string, i: number) => <li key={i} data-used={i < round.step % 3}>{ingredient}</li>)}
        </ol>}
        {!bakingRole && <button className="banquet-primary" disabled={!bothCafe || round.shared} onClick={() => action("share")}>{round.shared ? "Card shared" : "Share recipe card"}</button>}
        {bakingRole && ownCafe && <div className="banquet-actions banquet-ingredients" role="group" aria-label="Ingredients">
          {INGREDIENTS.map((item) => <button key={item} aria-label={`Add ${item}`} disabled={!bothCafe} onClick={() => action("add", item)}>
            <span className="banquet-add-label">Add </span>{item}
          </button>)}
        </div>}
        {round.recipeMisses > 0 && <small role="status">Recipe corrections {round.recipeMisses}</small>}
      </>}
      {round.phase === "oven" && <>
        <p role="status">{bakeText}</p>
        <div className="banquet-heat" aria-label="Oven heat">
          <progress max={DARK_AT + 3200} value={heat} aria-label="Baking progress" />
          <span style={{ left: `${GOLD_AT / (DARK_AT + 3200) * 100}%`, width: `${(DARK_AT - GOLD_AT) / (DARK_AT + 3200) * 100}%` }} />
        </div>
        <div className="banquet-actions">
          {role === "guest" && <button className="banquet-primary" disabled={!bothCafe || round.trayReady} onClick={() => action("tray")}>
            {round.trayReady ? "Cooling tray ready" : "Get the cooling tray ready"}
          </button>}
          {role === "host" && (round.ovenAt
            ? <button className="banquet-primary" disabled={!bothCafe || !round.trayReady} onClick={() => action("pull")}>Pull the cookies</button>
            : <button className="banquet-primary" disabled={!bothCafe} onClick={() => action("oven")}>{round.heat ? "Return cookies to the oven" : "Put cookies in the oven"}</button>)}
        </div>
        {role === "host" && !round.trayReady && <small>{friendName} gets the cooling tray ready.</small>}
      </>}
      {round.phase === "lift" && <>
        <p role="status">{round.ovenResult === "golden" ? "Golden cookies! Each player takes one side of the tray." : "Toasty cookies! Take both sides of the tray to bring them along."}</p>
        <button className="banquet-primary" disabled={!bothCafe || round.grip[role]} onClick={() => action("grip")}>
          {round.grip[role] ? `Waiting for ${friendName} to grip` : "Grip my side"}
        </button>
      </>}
      {round.phase === "carry" && <>
        <p role="status">{dropped ? "A cookie fell! Meet at the dropped cookie to pick it up."
          : round.strain > 54 ? "Tray tilting! Pause together or catch up gently."
          : `Next stop is ${round.stop.name}. Move together and keep the tray level.`}</p>
        <meter min={0} max={100} low={35} high={70} optimum={0} value={round.strain} aria-label="Tray tilt" />
        <div className="banquet-actions">
          {dropped ? <>
            <button disabled={!available || !ready} onClick={() => {
              walk(recoverySpot(dropped, role));
              setRecovering(true);
            }}>Walk to fallen cookie</button>
            <button className="banquet-primary" disabled={!available || !pickup} onClick={() => action("pickup")}>Pick up cookie</button>
          </> : <>
            <button className="banquet-primary" disabled={!available || !ready || round.walk[role]} onClick={() => action("walk")}>
              {round.walkAt ? `Walking to ${round.stop.name}`
                : round.walk[role] ? `Waiting for ${friendName} to walk` : `Walk to ${round.stop.name}`}
            </button>
            <button disabled={!available} onClick={() => { useVillageMotion.getState().stop(); action("hold"); }}>Steady my side</button>
          </>}
          <small>{round.spills} {round.spills === 1 ? "spill" : "spills"}</small>
        </div>
      </>}
      {round.phase === "serve" && <>
        <p role="status">{round.served[role] ? `Your setting is ready. ${friendName} is finishing theirs.` : "Match your setting card at your side of the picnic table."}</p>
        <div className="banquet-setting" aria-label="Picture setting card">
          <span>{icons[round.setting.cookie]} {round.setting.cookie} cookie</span>
          <span>{icons[round.setting.tea]} {round.setting.tea}</span>
        </div>
        {!ownSeat && <button disabled={!available || !ready} onClick={() => walk(serviceSeat(role))}>Walk to my place setting</button>}
        {ownSeat && !round.served[role] && <div className="banquet-place-options">
          <SettingChoices label="Cookie" choices={COOKIES} value={cookie} onChoose={setCookie} />
          <SettingChoices label="Tea" choices={TEAS} value={tea} onChoose={setTea} />
          <button className="banquet-primary" disabled={!available || !cookie || !tea}
            onClick={() => action("serve", cookie, tea)}>Serve my setting</button>
        </div>}
        {round.tableMisses[role] > 0 && !round.served[role] && <small role="status">Try again with the picture setting card. Corrections {round.tableMisses[role]}</small>}
      </>}
      {round.phase === "toast" && <>
        <p role="status">{round.cheers[role] ? `Cup ready. Waiting for ${friendName}.` : "Both place settings are ready. Raise your cups together."}</p>
        {!ownSeat && <button disabled={!available || !ready} onClick={() => walk(serviceSeat(role))}>Walk to my place setting</button>}
        <button className="banquet-primary" disabled={!bothSeats || round.cheers[role]} onClick={() => action("cheers")}>Ready to toast</button>
      </>}
      {round.phase === "done" && <>
        <p role="status">Cheers! You served the picnic together.</p>
        <dl className="banquet-score">
          {Object.entries(round.scores).map(([label, score]) => <div key={label}><dt>{label}</dt><dd>{Number(score)}/100</dd></div>)}
        </dl>
      </>}
      {isBakeActive(round) ? <RoundOptions>{confirmEnd ? <div className="banquet-confirm">
        <p role="status">End this order for both players?</p>
        <div className="banquet-actions">
          <button onClick={() => setConfirmEnd(false)}>Keep playing</button>
          <button disabled={!online} onClick={() => action("cancel")}>End the order</button>
        </div>
      </div> : <button className="banquet-end" disabled={!online} onClick={() => setConfirmEnd(true)}>End order</button>}
      </RoundOptions> : <button className="banquet-end" disabled={!online} onClick={() => action("cancel")}>
        {round.phase === "done" ? "Choose another order" : round.inviter !== role ? "Decline order" : "End order"}
      </button>}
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
