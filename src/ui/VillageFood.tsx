import { CafeCameraButton } from "./PicnicOuting";
import { ActivityDock, ActivityProgress, ActivitySheet, StageCaption } from "./ActivityDock";
import { RoundOptions } from "./PlayTogether";
import { clearTogetherActivity } from "../game/together-checkpoint";
import { playActivitySound } from "../game/cozy-audio";
import { useEffect, useState, type ReactNode } from "react";
import {
  CAFE_ACTIONS,
  CAFE_COOKIES,
  CAFE_OVEN_MS,
  isCafeAction,
  useCafeWorkshop,
  type CafePhase,
} from "../game/cafe-workshop";
import { useGameStore } from "../game/store";
import {
  atVillageBakingSpot,
  atVillagePicnicSeat,
  openVillageBaking,
  useVillageMotion,
  villageBakingSpot,
} from "../game/village-motion";
import { VILLAGE_PICNIC } from "../game/village";
import { togetherDuration } from "../game/village-together";
import { visitTime } from "../game/visit-clock";
import { useVisitsStore, villagePartner } from "../game/visits";

function useDeadline(end: number) {
  const [now, setNow] = useState(visitTime);
  useEffect(() => {
    const current = visitTime();
    setNow(current);
    if (end <= current) return;
    const timer = setTimeout(() => setNow(visitTime()), end - current + 30);
    return () => clearTimeout(timer);
  }, [end]);
  return end > now;
}

function useTogetherMoment() {
  const moment = useVisitsStore((s) => s.together);
  const offset = useVisitsStore((s) => s.clockOffset);
  const busy = useDeadline(moment && moment.action !== "cancel" && moment.at
    ? moment.at - offset + togetherDuration(moment.action) * 1000
    : 0);
  return { moment, busy };
}

export function VillagePicnic() {
  const practice = useVillageMotion((s) => s.picnic === "practice");
  const status = useVisitsStore((s) => s.status);
  const slots = useVisitsStore((s) => s.picnic);
  const practiceSlots = useCafeWorkshop((s) => s.practiceSlots);
  const practiceTasted = useCafeWorkshop((s) => s.practiceTasted);
  const tasted = useVisitsStore((s) => !!(s.role && s.picnicTasted[s.role]));
  const ate = practice ? practiceTasted : tasted;
  const laid = practice ? practiceSlots : slots;
  const partnerOnline = useVisitsStore((s) => !!villagePartner(s));
  const bothSeated = useVisitsStore((s) => s.togetherAvailable &&
    s.players.length === 2 && s.players.every(atVillagePicnicSeat));
  const { moment, busy } = useTogetherMoment();
  const arriving = useVillageMotion((s) => s.path.length > 0);
  const together = !practice && bothSeated;
  const toasting = together && busy && moment?.action === "highfive";
  const [sippingUntil, sip] = useState(0);
  const sipping = useDeadline(sippingUntil);
  useEffect(() => {
    if (toasting) playActivitySound("cheers");
    else if (sipping) playActivitySound("sip");
  }, [toasting, sipping]);
  const complete = laid.every(Boolean);
  const next = laid.indexOf(false);
  const canSet = !arriving && (practice || (status === "online" && partnerOnline));

  function raiseCup() {
    if (together) useVisitsStore.getState().togetherAction("highfive");
    else {
      useGameStore.getState().react("sip");
      sip(visitTime() + 2200);
    }
  }
  const tableLabels = ["Lay the cloth", "Bring the cookies", "Pour the tea"];
  function contribution(i: number) {
    return <button key={i} className={next === i ? "primary" : undefined} aria-pressed={laid[i]} disabled={!canSet || laid[i]}
      onClick={() => {
        if (practice) {
          useCafeWorkshop.getState().setPracticeSlot(i);
          playActivitySound(i === 2 ? "pour" : "plate");
        }
        else useVisitsStore.getState().placePicnic(i);
      }}>{laid[i] ? "✓ " : ""}{tableLabels[i]}</button>;
  }
  return (
    <section className="village-food village-food-picnic" aria-label="At the picnic table">
      <div className="village-food-heading">
        <h2>Picnic table</h2>
      </div>
      <ActivitySheet>
        <RoundOptions><button onClick={() => {
          useVillageMotion.getState().stop();
          useVillageMotion.setState({ picnic: null });
          if (!practice) clearTogetherActivity(useVisitsStore.getState(), "picnic");
        }}>Leave the table</button></RoundOptions>
      <p className="village-food-cue" role="status">
        {toasting ? "Kitty and Melody raise their cups." : sipping ? "Taking a sip of tea."
          : !practice && status !== "online" ? "Waiting for your visit to reconnect."
          : !practice && !partnerOnline && !complete ? "Your partner can join you to set the table."
          : !laid[0] ? "Set the table." : !laid[1] ? "Set out the cookies."
          : !laid[2] ? "Pour a cup of tea."
          : !practice && !together ? "Tea is ready. Your partner can tap Picnic to sit with you."
          : together ? "Tap Cheers to raise your cups." : "The tea is ready."}
      </p>
      <div className="picnic-contributions" aria-label="Set the picnic table" role="group">
        {tableLabels.map((_, i) => i !== next && contribution(i))}
      </div>
      {complete && <button className="picnic-taste" disabled={arriving || ate || (!practice && status !== "online")}
        onClick={() => {
          if (!practice) {
            useVisitsStore.getState().tastePicnicCookie();
            return;
          }
          useCafeWorkshop.setState({ practiceTasted: true });
          useGameStore.getState().react("softHappy");
          playActivitySound("crunch");
        }}>{ate ? "Cookie tasted ✓" : "Taste a cookie"}</button>}
      {complete && <h3>{practice ? "Your practice picnic is ready." : "A little picnic, made together ♡"}</h3>}
      </ActivitySheet>
      <ActivityDock progress={{ value: laid.filter(Boolean).length, total: 3, label: "Picnic table progress" }}>
        {next >= 0 && contribution(next)}
        <button className={complete ? "primary" : undefined} disabled={arriving || !laid[2] || sipping || (!practice && (status !== "online" || busy))}
          onClick={raiseCup}>{together ? "Cheers" : "Raise your cup"}</button>
      </ActivityDock>
    </section>
  );
}

const STEPS = { mix: "Mix", decorate: "Cut & ice", ready: "Bake", served: "Picnic" } as const;
const ACTIVE_TEXT = {
  stir: "mixing the dough.", decorate: "finishing the cookie tray.", present: "bringing the baked cookies.",
};
const YOUR_TURN = { mix: "Mix the dough", decorate: "Decorate the cookies", ready: "Bake the tray" };
const WAIT_FOR = {
  mix: "Waiting for Nancy to mix the dough.",
  decorate: "Waiting for Melody to decorate.",
  ready: "Waiting for Nancy to bake the cookies.",
};
const SERVED = "Your cookies are on the picnic table.";
const PRACTICE_TEXT = {
  mix: "Prepare the dough.",
  decorate: "Cut and ice three cookies.",
  ready: "Bake the tray of cookies.",
  served: SERVED,
};

export function VillageBaking() {
  const practice = useVillageMotion((s) => s.baking === "practice");
  const menuAvailable = useVisitsStore((s) => !!(s.bakeCarry?.menuAvailable && s.bakeCarry.available && ["idle", "done"].includes(s.bakeCarry.phase)));
  const role = useVisitsStore((s) => s.role);
  const status = useVisitsStore((s) => s.status);
  const { moment, busy } = useTogetherMoment();
  const sharedCookies = useVisitsStore((s) => s.picnic[1]);
  const sharedHere = useVisitsStore((s) => s.players.some((p) => p.id === s.role && atVillageBakingSpot(p)));
  const partner = useVisitsStore((s) => {
    const visitor = villagePartner(s);
    return visitor && atVillageBakingSpot(visitor) ? visitor.name : undefined;
  });
  const route = useVillageMotion((s) => s.path.length > 0);
  const practiceHere = useVillageMotion((s) => {
    const spot = villageBakingSpot(role ?? "host");
    return Math.hypot(s.position.x - spot.x, s.position.z - spot.z) <= 0.3;
  });
  const workshop = useCafeWorkshop();
  const withMomo = practice && workshop.key === "practice:momo";
  const rehearsal = workshop.rehearsal;
  const rehearsing = useDeadline(rehearsal ? rehearsal.at + CAFE_ACTIONS[rehearsal.action].seconds * 1000 : 0);
  const action = practice ? rehearsing ? rehearsal?.action : undefined : busy ? moment?.action : undefined;
  const moving = isCafeAction(action) ? action : undefined;
  const finished = moment?.action === "present" && workshop.restartAt !== moment.at;
  const stage: CafePhase = practice ? workshop.practicePhase : finished ? "served" : moment?.baking ?? "mix";
  const shown = moving ? CAFE_ACTIONS[moving].phase : stage;
  const actor = stage === "decorate" ? "guest" : "host";
  const here = practice ? practiceHere : sharedHere;
  const ownTurn = practice || role === actor;
  const available = here && !route && (practice || (status === "online" && !!partner));
  const momoTurn = withMomo && stage === "decorate";
  useEffect(() => {
    if (!momoTurn || !available || rehearsing) return;
    const timer = setTimeout(() => {
      const cafe = useCafeWorkshop.getState();
      if (cafe.draft.cuts < CAFE_COOKIES.length) cafe.prepare({ cuts: CAFE_COOKIES.length }, "decorate");
      else {
        cafe.prepare({ iced: CAFE_COOKIES.length });
        cafe.rehearse("decorate");
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [momoTurn, available, rehearsing, workshop.draft.cuts]);
  const [pendingUntil, pending] = useState(0);
  const sending = useDeadline(pendingUntil);
  const busyTurn = practice ? rehearsing : busy || sending;
  const toPicnic = () => useVillageMotion.getState().walkTo(VILLAGE_PICNIC, practice ? "practice-picnic" : "picnic");

  function commit() {
    if (!available || !ownTurn || busyTurn || stage === "served") return;
    const kind = stage === "mix" ? "stir" : stage === "decorate" ? "decorate" : "present";
    useVillageMotion.getState().stop();
    if (practice) workshop.rehearse(kind);
    else {
      pending(visitTime() + 1800);
      useVisitsStore.getState().togetherAction(kind);
    }
  }

  const oven = useVisitsStore((s) => s.cafeOven);
  const offset = useVisitsStore((s) => s.clockOffset);
  const warming = useDeadline(oven?.stage === "warming" ? oven.at - offset + CAFE_OVEN_MS : 0);
  const trayJustOut = useDeadline(oven?.stage === "out" ? oven.at - offset + 3500 : 0);
  const caption = !practice && role === "guest" && oven && stage === "ready"
    ? trayJustOut ? "Nancy took the tray out." : oven.stage === "warming"
      ? warming ? "Nancy slid the tray into the oven." : "Golden cookies · Ready to pull" : ""
    : !practice && moving ? `${CAFE_ACTIONS[moving].actor === "host" ? "Nancy is" : "Melody is"} ${ACTIVE_TEXT[moving]}` : "";
  const details = <>
      <RoundOptions>{!practice && menuAvailable && <button disabled={status !== "online"} onClick={() => {
          useVisitsStore.getState().bakeCarryAction("plan-menu");
        }}>Plan our picnic menu</button>}<button onClick={() => {
          if (route) useVillageMotion.getState().stop();
          useVillageMotion.setState({ baking: null });
          if (!practice) clearTogetherActivity(useVisitsStore.getState(), "cafe");
        }}>Leave the counter</button></RoundOptions>
      <ActivityProgress value={Object.keys(STEPS).indexOf(shown)} total={Object.keys(STEPS).length - 1} label="Café recipe progress" />
      <ol className="cafe-steps" aria-label="Recipe progress">
        {(Object.keys(STEPS) as CafePhase[]).map((step, index, steps) => (
          <li key={step} aria-current={shown === step ? "step" : undefined}
            data-done={index < steps.indexOf(shown)}>{STEPS[step]}</li>
        ))}
      </ol>
      <p className="village-food-cue" role="status">
        {!practice && status !== "online" ? "Waiting for your visit to reconnect."
          : route ? "Walking to your café spot."
          : !here ? "Walk to your marked spot to begin."
          : moving ? `${withMomo && moving === "decorate" ? "Momo is" : practice ? "Your character is" : CAFE_ACTIONS[moving].actor === "host" ? "Nancy is" : "Melody is"} ${ACTIVE_TEXT[moving]}`
          : momoTurn ? "Momo is cutting and decorating the cookies. You’ll take over at the oven."
          : stage === "served" ? SERVED
          : !practice && !partner ? "Waiting for your partner at the counter."
          : practice ? PRACTICE_TEXT[stage] : ownTurn ? `Your turn · ${YOUR_TURN[stage]}` : WAIT_FOR[stage]}
      </p>
      {!practice && stage === "mix" && sharedCookies && !moving &&
        <button className="cafe-picnic-link" onClick={toPicnic}>Visit the picnic table</button>}
  </>;

  return (
    <section className="village-food cafe-workshop" aria-label="Bake together at the café" data-phase={shown}>
      <div className="village-food-heading">
        <h2>{withMomo ? "Baking with Momo" : practice ? "Baking practice" : "Bake together"}</h2>
        <CafeCameraButton />
      </div>
      {caption && <StageCaption signal={caption.startsWith("Golden cookies")}>{caption}</StageCaption>}
      {ownTurn && !momoTurn && (available || (stage === "mix" && !practice)) && stage !== "served" && !moving
        ? <CafeRecipeStep key={stage} stage={stage} practice={practice} withMomo={withMomo} details={details}
          disabled={!available || busyTurn} commit={commit} />
        : <>
          <ActivitySheet>
            {details}
            {!practice && !partner && here && stage !== "served" && <button
              onClick={() => openVillageBaking("practice", true)}>Practice with Momo</button>}
          </ActivitySheet>
          <ActivityDock>
            {!here && !route && <button className="primary" disabled={!practice && status !== "online"}
              onClick={() => openVillageBaking(practice ? "practice" : "shared", withMomo)}>Walk to the café counter</button>}
            {stage === "served" && !moving && <>
              {ownTurn && <button onClick={() => workshop.newBatch(practice ? undefined : moment?.at)}>Bake another batch</button>}
              <button className="primary" onClick={toPicnic}>Walk to the picnic</button>
            </>}
          </ActivityDock>
        </>}
    </section>
  );
}

function CafeRecipeStep({ stage, practice, withMomo, disabled, commit, details }: {
  details: ReactNode;
  stage: Exclude<CafePhase, "served">;
  practice: boolean;
  withMomo: boolean;
  disabled: boolean;
  commit(): void;
}) {
  const { draft, prepare } = useCafeWorkshop();
  const [wrongIcing, setWrongIcing] = useState(false);
  const warming = useDeadline(draft.ovenAt === null ? 0 : draft.ovenAt + CAFE_OVEN_MS - draft.ovenHeat);
  useEffect(() => {
    if (stage === "ready" && draft.ovenAt !== null && !warming && !draft.trayOut)
      playActivitySound("oven");
  }, [stage, draft.ovenAt, warming, draft.trayOut]);
  if (stage === "mix") {
    const [instruction, label, action] = draft.ingredients === 0
      ? ["Start with a scoop of flour.", "Add flour", () => prepare({ ingredients: 1 }, "stir")]
      : draft.ingredients === 1
        ? ["Add a piece of soft butter.", "Add butter", () => prepare({ ingredients: 2 }, "stir")]
        : draft.stirs < 3
          ? [`Dough stirred ${draft.stirs} of 3 times.`, "Stir the dough", () => {
            playActivitySound("stir");
            prepare({ stirs: draft.stirs + 1 }, "stir");
          }]
          : ["The dough is smooth.", withMomo ? "Pass the dough to Momo" : practice ? "Pass the dough" : "Pass the dough to Melody", commit];
    return <RecipeAction details={details} instruction={instruction} label={label} action={action} disabled={disabled} />;
  }
  if (stage === "decorate") {
    const cut = CAFE_COOKIES[draft.cuts], ice = CAFE_COOKIES[draft.iced];
    if (cut) return <RecipeAction details={details} instruction={`${draft.cuts} of 3 cookies cut.`}
      label={`Cut a ${cut.name.toLowerCase()}`} action={() => prepare({ cuts: draft.cuts + 1 }, "decorate")}
      disabled={disabled} />;
    if (ice) return <>
      <ActivitySheet>{details}
      <p aria-live="polite">
        {wrongIcing ? `Try ${ice.icing.toLowerCase()} icing for the ${ice.name.toLowerCase()}.`
          : `${draft.iced} of 3 cookies iced. The ${ice.name.toLowerCase()} needs ${ice.icing.toLowerCase()} icing.`}
      </p>
      </ActivitySheet>
      <ActivityDock><div className="cafe-icing" role="group" aria-label="Choose icing">
        {CAFE_COOKIES.map((cookie) => <button key={cookie.icing} disabled={disabled}
          onClick={() => {
            const correct = cookie.icing === ice.icing;
            setWrongIcing(!correct);
            if (correct) prepare({ iced: draft.iced + 1 }, "decorate");
          }}>
          <span aria-hidden="true" style={{ backgroundColor: cookie.color }} />
          {cookie.icing}
        </button>)}
      </div></ActivityDock>
    </>;
    return <RecipeAction details={details} instruction="The cookie tray is ready."
      label={practice ? "Pass the tray" : "Pass the tray to Nancy"} action={commit} disabled={disabled} />;
  }
  if (draft.ovenAt === null && !draft.trayOut) return <RecipeAction details={details}
    instruction={draft.ovenHeat ? "Momo says the edges are still pale. A little longer will turn them golden." : "Put the decorated tray in the oven."}
    label={draft.ovenHeat ? "Put the tray back" : "Slide the tray into the oven"} action={() => {
      prepare({ ovenAt: visitTime() }, "present");
      if (!practice) useVisitsStore.getState().showCafeOven("warming");
    }} disabled={disabled} />;
  if (!draft.trayOut) return <RecipeAction details={details}
    instruction={warming ? withMomo ? "Momo says to watch for golden edges. You can pull the tray to check." : "The oven is warming the cookies." : "The cookies are golden."}
    label="Take the tray out" action={() => {
      const heat = draft.ovenHeat + Math.max(0, visitTime() - (draft.ovenAt ?? visitTime()));
      if (withMomo && heat < CAFE_OVEN_MS) prepare({ ovenAt: null, ovenHeat: Math.max(1, heat) }, "present");
      else {
        prepare({ trayOut: true }, "present");
        if (!practice) useVisitsStore.getState().showCafeOven("out");
      }
    }} disabled={disabled || (warming && !withMomo)} />;
  return <RecipeAction details={details} instruction="The cookies are ready to serve."
    label="Bring cookies to the picnic" action={commit} disabled={disabled} />;
}

function RecipeAction({ details, instruction, label, action, disabled }: {
  details: ReactNode;
  instruction: string;
  label: string;
  action(): void;
  disabled: boolean;
}) {
  return <>
    <ActivitySheet>{details}</ActivitySheet>
    <ActivityDock cue={instruction}><button className="primary" onClick={action} disabled={disabled}>{label}</button></ActivityDock>
  </>;
}
