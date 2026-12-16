import type { ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";
import { banquetSeat, isBakeActive, ovenBaker, serviceCounter, trayDecorator } from "../../shared/bake-carry.mjs";
import { isHideDashActive } from "../../shared/hide-dash.mjs";
import { useGameStore } from "../game/store";
import { openPicnicOuting, useOutingUI } from "../game/picnic-outing";
import { savedOutingId, useTogetherCheckpoint } from "../game/together-checkpoint";
import { openVillageAlbum } from "../game/village-album-entry";
import { useVillageAlbum } from "../game/village-album";
import { openVillageBaking, useVillageMotion } from "../game/village-motion";
import { VILLAGE_PICNIC } from "../game/village";
import { useVisitsStore, villagePartner, visitPartnerName } from "../game/visits";
import { useVillageProjects } from "../game/village-projects";

export function PlayTogetherCard({ children }: { children: ReactNode }) {
  return <div className="play-together-card" role="group" aria-label="Play together">
    <strong>Play together</strong>
    <div className="play-together-actions">{children}</div>
  </div>;
}

export function RoundOptions({ children }: { children: ReactNode }) {
  return <details className="round-options">
    <summary>Round options</summary>
    {children}
  </details>;
}

export function SelectedLabel() {
  return <small className="activity-selected" aria-hidden="true">✓ Selected</small>;
}

const resumeNames = {
  picnic: "picnic",
  cafe: "baking",
  album: "photo album",
  outing: "picnic outing",
};

export function ResumeTogether({ inVisitPanel = false, afterReconnect = false }: { inVisitPanel?: boolean; afterReconnect?: boolean }) {
  const visit = useVisitsStore(useShallow((s) => ({
    server: s.server, roomId: s.roomId, role: s.role, status: s.status,
    bakeCarry: s.bakeCarry, hideDash: s.hideDash, keepsakeBox: s.keepsakeBox,
    showResume: s.showResume,
    pause: s.activityBreak,
    picnic: s.picnic, together: s.together,
    available: s.togetherAvailable, outing: s.outing, outingsAvailable: s.outingsAvailable,
    benchOccupied: !!(s.benchTea?.seated.host || s.benchTea?.seated.guest),
    partnerInVillage: !!villagePartner(s),
    partnerName: s.players.filter((p) => p.id !== s.role).map(visitPartnerName)[0] || "your partner",
  })));
  const checkpoint = useTogetherCheckpoint(visit);
  const { status, bakeCarry, hideDash, keepsakeBox, picnic, together, partnerName } = visit;
  const panel = useGameStore((s) => s.panel);
  const sceneReady = useGameStore((s) => s.sceneReady);
  const mode = useGameStore((s) => s.mode);
  const inVillage = mode === "village";
  const ready = sceneReady && (inVisitPanel || inVillage);
  const current = useVillageMotion((s) => s.picnic || s.pending === "picnic" ? "picnic" : s.baking ? "cafe" : null);
  const outingOpen = useOutingUI((s) => s.open);
  const albumOpen = useVillageAlbum((s) => !!s.active);
  const project = useVillageProjects((s) => s.active);
  const projects = useVillageProjects((s) => s.view);
  if ((afterReconnect && (!visit.showResume || panel)) || (!afterReconnect && !inVisitPanel && visit.showResume)) return null;
  const role = visit.role ?? "host";
  const harvest = projects?.harvest;
  const festival = projects?.festival;
  const route = projects?.route;
  const crop = harvest?.berriesBy === role ? "berries" : "herbs";
  const gardenPlan = harvest?.plan;
  const readsCard = gardenPlan?.reader === role;
  const watered = gardenPlan && harvest.watered[gardenPlan.reader === "host" ? "guest" : "host"];
  const gardenHint = harvest?.stage === "done" ? "Taste the food and tea you made at the picnic table."
    : harvest?.stage === "grow" && gardenPlan ? !gardenPlan.intent
      ? readsCard ? "Read Pip’s card and choose what to grow." : `Wait for ${partnerName} to read Pip’s card.`
      : !gardenPlan.bed ? readsCard ? "Share Pip’s clue about which bed to use." : "Choose a planting bed in Pip’s garden."
        : watered ? "Your crop is growing. Check it with your partner in Pip’s garden." :
          readsCard ? `Your seeds are planted. ${partnerName} can water the bed in Pip’s garden.` : "Your seeds are planted. Water your bed in Pip’s garden."
    : harvest?.stage === "grow"
    ? harvest.harvested[role] ? `Your crop is picked. Wait for ${partnerName}.`
      : harvest.watered[role] ? "Your bed is watered. Check your crop in Pip’s garden."
        : harvest.crops[crop] ? "Your seeds are planted. Water your bed in Pip’s garden."
          : "Choose seeds for your bed in Pip’s garden."
    : harvest?.stage === "cook" ? harvest.recipes[crop] ? `Your recipe is ready. Wait for ${partnerName}.` : "Make your recipe at the café."
      : "Serve your garden menu at the picnic table.";
  const projectResume = festival && festival.stage !== "done" && (project === "festival" || (!project && inVisitPanel && !checkpoint))
    ? { project: "festival" as const, name: "festival", hint: festival.stage === "setup"
      ? festival.menu && festival.decor ? "Your menu and lanterns are ready. Welcome the guests at the stall."
        : festival.cook === role ? "Continue preparing the menu at the café." : "Continue setting up the plaza."
      : festival.stage === "order" ? festival.packed ? "The tray is packed. Meet at the stall to serve the guest." : "Continue the current guest’s order at the stall."
        : festival.stage === "toast" ? "Meet at the picnic table for the festival toast." : "Meet at the photo spot for your closing photo." }
    : harvest && (harvest.stage !== "done" || (harvest.plan && !harvest.tasted?.[role])) && (project === "harvest" || (!project && inVisitPanel && !checkpoint))
      ? { project: "harvest" as const, name: "garden picnic", hint: gardenHint }
      : route && route.stage !== "done" && (project === "route" || (!project && inVisitPanel && !checkpoint))
        ? { project: "route" as const, name: "delivery", hint: route.break ? "Your delivery is on a break. Get ready together to continue."
          : route.stage === "pickup" ? "The basket is waiting at the start of your route."
            : route.stage === "unpack" ? "The basket is at the picnic table. Unpack it together."
              : route.waypoint ? `Continue to ${route.waypoint.label}.` : "Check the map for the next delivery stop." }
        : null;
  const dismiss = () => useVisitsStore.setState({ showResume: false });
  const round = bakeCarry && isBakeActive(bakeCarry) ? {
    name: bakeCarry.guided ? "picnic" : "café order", selector: ".bake-carry",
    point: ["recipe", "oven", "finish-tray", "lift"].includes(bakeCarry.phase) ? serviceCounter(role) :
      ["serve", "toast", "close-picnic"].includes(bakeCarry.phase) ? banquetSeat(bakeCarry, role) : null,
    hint: bakeCarry.shelter && !bakeCarry.shelter.underCover
      ? bakeCarry.shelter.packed.host && bakeCarry.shelter.packed.guest ? "Bring your part of the picnic under the café awning."
        : bakeCarry.shelter.packed[role] ? `Your part is packed. Wait for ${partnerName}.`
          : trayDecorator(bakeCarry) === role ? "Gather the cups from the picnic table." : "Pick up the tray from the picnic table."
      : {
      menu: bakeCarry.menu?.ready?.[role] ? `Your menu choice is saved. Wait for ${partnerName} to choose.` : "Choose the cookies and tea together.",
      "finish-tray": role === trayDecorator(bakeCarry) ? "Finish the cookies on the cooling tray." : `The tray is cooling. Wait for ${partnerName} to finish the cookies.`,
      "close-picnic": bakeCarry.menu?.packed ? "The leftovers are packed. Finish the picnic together." : "Pack the leftovers at the picnic table.",
      recipe: "Your recipe progress is saved at the café counter.",
      oven: bakeCarry.ovenAt ? "Your cookies are in the oven at the café."
        : role === ovenBaker(bakeCarry) ? "Your dough is ready. Put the tray in the café oven." : "Get the cooling tray ready at the café.",
      lift: "Your tray is ready at the café. Take your side of it.",
      carry: bakeCarry.dropped ? "Pick up the tray where it tipped." : "Continue carrying the tray from where you stopped.",
      serve: bakeCarry.guided ? "Take your seats and serve the cookies and tea." : "Match your place settings to the picture card.",
      toast: bakeCarry.cheers[role] ? `Your cup is raised. Wait for ${partnerName}.` : "Your tea is ready. Raise your cup at the picnic table.",
    }[bakeCarry.phase as "menu" | "recipe" | "oven" | "finish-tray" | "lift" | "carry" | "serve" | "toast" | "close-picnic"],
  } : isHideDashActive(hideDash) ? {
    name: "Hide & Dash", selector: ".hide-dash", point: null,
    hint: hideDash?.phase === "chase" ? "The ribbon chase is underway." :
      hideDash?.hider === visit.role ? "You’re the hider." : "You’re the seeker.",
  } : keepsakeBox && ["locks", "cords", "opening"].includes(keepsakeBox.phase) ? {
    name: "keepsake box", selector: ".keepsake-box", point: null,
    hint: keepsakeBox.phase === "locks" ? keepsakeBox.solved[role] ? `Your lock is open. Wait for ${partnerName}.`
      : keepsakeBox.read[role] ? "Your clue is saved. Return to your lock." : "Find the note with your partner’s clue." : "Return to the cords together.",
  } : null;
  if (round) {
    if (!(inVisitPanel || afterReconnect) || status !== "online") return null;
    const roundReady = sceneReady && (inVisitPanel || (round.selector === ".keepsake-box" ? mode === "room" : inVillage));
    const summary = <>
      <p>{visit.pause ? "Your activity is on a break. Get ready together to continue." : round.hint}</p>
      <button className="primary" disabled={!roundReady} onClick={() => {
        dismiss();
        useGameStore.getState().closePanel();
        if (round.point && !visit.pause) useVillageMotion.getState().walkTo(round.point);
        requestAnimationFrame(() => document.querySelector<HTMLElement>(`.visit-rounds > ${round.selector}, main > ${round.selector}`)?.focus());
      }}>Resume {round.name}</button>
      {afterReconnect && <button className="resume-dismiss" onClick={dismiss}>Dismiss</button>}
    </>;
    return inVisitPanel ? <PlayTogetherCard>{summary}</PlayTogetherCard> : <div className="visit-resume-notice">{summary}</div>;
  }
  if (projectResume && (inVisitPanel || afterReconnect) && status === "online" && inVillage) {
    const summary = <>
      <p>{projectResume.hint}</p>
      <button className="primary" disabled={!ready} onClick={() => {
        dismiss();
        useGameStore.getState().closePanel();
        if (project !== projectResume.project) useVillageProjects.getState().open(projectResume.project);
        requestAnimationFrame(() => document.querySelector<HTMLElement>(".village-projects h2")?.focus());
      }}>Resume {projectResume.name}</button>
      {afterReconnect && <button className="resume-dismiss" onClick={dismiss}>Dismiss</button>}
    </>;
    return inVisitPanel ? <PlayTogetherCard>{summary}</PlayTogetherCard> : <div className="visit-resume-notice">{summary}</div>;
  }
  if ([bakeCarry?.phase, hideDash?.phase, keepsakeBox?.phase].includes("invite")) return null;
  if (checkpoint === "outing" && (!visit.outing || visit.outing.id !== savedOutingId(visit) || (!inVisitPanel && outingOpen))) return null;
  if (!checkpoint || (!inVisitPanel && (panel || (!afterReconnect && (checkpoint === current || (checkpoint === "album" && albumOpen)))))) return null;
  const hint = status !== "online" ? "Reconnecting to your village…" : checkpoint === "picnic"
    ? picnic.every(Boolean) ? `Tea is ready. Sit with ${partnerName}, then tap Cheers.`
      : !picnic[0] ? "The table is ready for a cloth."
      : !picnic[1] ? "Bring the cookies to the table." : "The cookies are out. Pour the tea."
    : checkpoint === "cafe" ? together?.action === "present" ? "Your cookies are ready to take to the picnic."
      : together?.baking === "decorate" ? "The dough is mixed. It’s Melody’s turn to decorate."
      : together?.baking === "ready" ? "The cookies are decorated. It’s Nancy’s turn to bake."
      : "Nancy can mix the dough when you’re both at the counter."
    : checkpoint === "outing" ? (
      visit.outing?.phase === "saved" ? "Your picnic page is ready to read."
        : visit.outing?.phase === "photo" ? "Return to your spot for the picnic photo."
        : visit.outing?.phase === "setup" ? visit.role === (visit.outing.picnicHost ?? "guest") ? "Choose flowers and music at your spot." : "Set out the food at your spot."
        : "Finish choosing your food and picnic spot."
    ) : "Your photos are saved in this album.";
  const needsPartner = checkpoint === "album" && !visit.partnerInVillage;
  const pendingBench = checkpoint !== "picnic" && visit.benchOccupied;
  const available = checkpoint === "outing" ? visit.outingsAvailable || !!visit.outing?.saved : visit.available;
  const body = <>
    <p>{status === "online" && pendingBench ? "Stand up from the tea bench to resume."
      : status === "online" && needsPartner ? `Wait for ${partnerName} to return to the village.` : hint}</p>
    <button className="activity-resume primary" disabled={status !== "online" || !available || !ready || pendingBench || needsPartner}
      onClick={() => {
        dismiss();
        useGameStore.getState().closePanel();
        if (afterReconnect && checkpoint === current) return;
        const resume = () => {
          if (checkpoint === "cafe") openVillageBaking();
          if (checkpoint === "picnic") useVillageMotion.getState().walkTo(VILLAGE_PICNIC, "picnic");
          if (checkpoint === "album") openVillageAlbum("shared");
          if (checkpoint === "outing") {
            if (visit.outing?.saved) useGameStore.getState().openPanel("outing-journal");
            else openPicnicOuting();
          }
        };
        const game = useGameStore.getState();
        if (game.mode === "village") {
          resume();
          return;
        }
        const unsubscribe = useGameStore.subscribe((state) => {
          if (state.mode !== "village") { unsubscribe(); return; }
          if (!state.sceneReady) return;
          unsubscribe();
          resume();
        });
        game.setMode("village");
      }}>Resume {resumeNames[checkpoint]}</button>
    {afterReconnect && <button className="resume-dismiss" onClick={dismiss}>Dismiss</button>}
  </>;
  return inVisitPanel ? <PlayTogetherCard>{body}</PlayTogetherCard> : <div className={afterReconnect ? "visit-resume-notice" : "play-together-resume"}>{body}</div>;
}
