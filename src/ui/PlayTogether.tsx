import type { ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";
import { isBakeActive } from "../../shared/bake-carry.mjs";
import { isHideDashActive } from "../../shared/hide-dash.mjs";
import { useGameStore } from "../game/store";
import { openPicnicOuting, useOutingUI } from "../game/picnic-outing";
import { savedOutingId, useTogetherCheckpoint } from "../game/together-checkpoint";
import { openVillageAlbum } from "../game/village-album-entry";
import { useVillageAlbum } from "../game/village-album";
import { openVillageBaking, useVillageMotion } from "../game/village-motion";
import { VILLAGE_PICNIC } from "../game/village";
import { useVisitsStore, villagePartner } from "../game/visits";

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

export function ResumeTogether({ inVisitPanel = false }: { inVisitPanel?: boolean }) {
  const visit = useVisitsStore(useShallow((s) => ({
    server: s.server, roomId: s.roomId, role: s.role, status: s.status,
    bakeCarry: s.bakeCarry, hideDash: s.hideDash, keepsakeBox: s.keepsakeBox,
    picnic: s.picnic, together: s.together,
    available: s.togetherAvailable, outing: s.outing, outingsAvailable: s.outingsAvailable,
    benchOccupied: !!(s.benchTea?.seated.host || s.benchTea?.seated.guest),
    partnerInVillage: !!villagePartner(s),
    partnerName: s.players.find((p) => p.id !== s.role)?.name || "your partner",
  })));
  const checkpoint = useTogetherCheckpoint(visit);
  const { status, bakeCarry, hideDash, keepsakeBox, picnic, together, partnerName } = visit;
  const panel = useGameStore((s) => s.panel);
  const ready = useGameStore((s) => s.sceneReady && (inVisitPanel || s.mode === "village"));
  const current = useVillageMotion((s) => s.picnic || s.pending === "picnic" ? "picnic" : s.baking ? "cafe" : null);
  const outingOpen = useOutingUI((s) => s.open);
  const albumOpen = useVillageAlbum((s) => !!s.active);
  const round = bakeCarry && isBakeActive(bakeCarry) ? {
    name: "café order", selector: ".bake-carry",
    hint: {
      menu: "Agree on the cookies and tea.",
      "finish-tray": "Finish the tray with your partner.",
      "close-picnic": "Pack the leftovers and finish the picnic.",
      recipe: "Return to the counter and finish the recipe.",
      oven: "Your recipe is ready for the oven.",
      lift: "Return to the counter and lift the tray together.",
      carry: "Meet at the tray and finish carrying it to the picnic.",
      serve: "Match your place settings to the picture card.",
      toast: "Your place settings are ready. Raise your cups together.",
    }[bakeCarry.phase as "menu" | "recipe" | "oven" | "finish-tray" | "lift" | "carry" | "serve" | "toast" | "close-picnic"],
  } : isHideDashActive(hideDash) ? {
    name: "Hide & Dash", selector: ".hide-dash",
    hint: hideDash?.phase === "chase" ? "The ribbon chase is underway." :
      hideDash?.hider === visit.role ? "You’re the hider." : "You’re the seeker.",
  } : keepsakeBox && ["locks", "cords", "opening"].includes(keepsakeBox.phase) ? {
    name: "keepsake box", selector: ".keepsake-box",
    hint: keepsakeBox.phase === "locks" ? "Return to your clue and lock." : "Return to the cords together.",
  } : null;
  if (round) {
    if (!inVisitPanel || status !== "online") return null;
    return <PlayTogetherCard>
      <p>{round.hint}</p>
      <button className="primary" disabled={!ready} onClick={() => {
        useGameStore.getState().closePanel();
        requestAnimationFrame(() => document.querySelector<HTMLElement>(`.visit-rounds > ${round.selector}, main > ${round.selector}`)?.focus());
      }}>Resume {round.name}</button>
    </PlayTogetherCard>;
  }
  if ([bakeCarry?.phase, hideDash?.phase, keepsakeBox?.phase].includes("invite")) return null;
  if (checkpoint === "outing" && (!visit.outing || visit.outing.id !== savedOutingId(visit) || (!inVisitPanel && outingOpen))) return null;
  if (!checkpoint || (!inVisitPanel && (panel || checkpoint === current || (checkpoint === "album" && albumOpen)))) return null;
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
        : visit.outing?.phase === "setup" ? visit.role === "guest" ? "Choose flowers and music at your spot." : "Set out the food at your spot."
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
        useGameStore.getState().closePanel();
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
  </>;
  return inVisitPanel ? <PlayTogetherCard>{body}</PlayTogetherCard> : <div className="play-together-resume">{body}</div>;
}
