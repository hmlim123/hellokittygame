import { CAFE_MENU_RECIPES } from "../../shared/cafe-menu.mjs";
import { useVisitsStore } from "../game/visits";
import { useEffect, useState } from "react";
import { loadMemoryPhoto, useVillageProjects, type ProjectsView, type ScrapbookMemory } from "../game/village-projects";

const kinds = { festival: "Festival", harvest: "Garden picnic", route: "Delivery", cafe: "Café picnics" };
function MemoryPhoto({ memory }: { memory: ScrapbookMemory }) {
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    void loadMemoryPhoto(memory.id, abort.signal).then(setImage).catch(() => {
      if (!abort.signal.aborted) setError("Couldn’t load this photo. Close and reopen it to try again.");
    });
    return () => abort.abort();
  }, [memory.id]);
  if (error) return <p role="status">{error}</p>;
  if (!image) return <p role="status">Loading photo…</p>;
  return <div className="village-event-photo">
    <img src={image} alt={`Nancy and Melody at the ${memory.title}`} />
    <a href={image} download={`${memory.id}.jpg`}>Download photo</a>
  </div>;
}

function CafeMemoryActions({ memory, busy }: { memory: ScrapbookMemory; busy: boolean }) {
  const canReplay = useVisitsStore((s) => s.status === "online" && s.bakeCarry?.available &&
    s.bakeCarry.menuAvailable && ["idle", "done"].includes(s.bakeCarry.phase) &&
    s.players.every((player) => player.area === "village") && !s.hideDash?.endAt &&
    !s.benchTea?.seated.host && !s.benchTea?.seated.guest &&
    (!s.keepsakeBox || ["idle", "open"].includes(s.keepsakeBox.phase)));
  if (!memory.recipe) return null;
  const recipe = CAFE_MENU_RECIPES[memory.recipe];
  if (memory.ending === "take") return <button type="button" disabled={busy || memory.eaten}
    onClick={() => void useVillageProjects.getState().save({ action: "cafe-taste-saved", id: memory.id })}>
    {memory.eaten ? "Leftover shared" : "Taste the saved treat"}
  </button>;
  if (memory.ending === "pip") return <small>Left a plate for Pip in the garden</small>;
  return <details className="project-details">
    <summary>Read or make this recipe again</summary>
    <div>
      <ol>
        {recipe.parts.map((part, index) => <li key={index}>{part.join(" → ")}</li>)}
        <li>{recipe.hint}</li>
      </ol>
      <button type="button" disabled={!canReplay} onClick={() => {
        useVisitsStore.getState().bakeCarryAction("plan-menu", memory.recipe, memory.tea);
        useVillageProjects.getState().open(null);
      }}>Invite my partner to make it again</button>
      {!canReplay && <small>Meet your partner in the village to bake this menu again.</small>}
    </div>
  </details>;
}

export function VillageScrapbook({ view, busy }: { view: ProjectsView; busy: boolean }) {
  const [filter, setFilter] = useState<"all" | ScrapbookMemory["kind"]>("all");
  const [open, setOpen] = useState<string | null>(null);
  const memories = (view.memories ?? []).filter((memory) => filter === "all" || memory.kind === filter);
  return <>
    <div className="scrapbook-filters" role="group" aria-label="Filter scrapbook">
      {(["all", "festival", "harvest", "route", "cafe"] as const).map((kind) =>
        <button type="button" key={kind} aria-pressed={filter === kind} onClick={() => { setFilter(kind); setOpen(null); }}>
          {kind === "all" ? "All memories" : kinds[kind]}
        </button>)}
    </div>
    {!view.corner.site && <button type="button" onClick={() => useVillageProjects.getState().open("corner")}>Choose a Together Corner to pin memories</button>}
    {!memories.length && <p>{filter === "all" ? "Finish a shared picnic, festival, or delivery to save your first memory." : "No memories in this group yet."}</p>}
    <ol className="scrapbook-timeline">
      {memories.map((memory) => {
        const pinned = view.pinnedMemory?.id === memory.id;
        return <li key={memory.id}>
          <small>{kinds[memory.kind]} · {memory.at ? new Date(memory.at).toLocaleDateString(undefined, { dateStyle: "medium" }) : "Earlier visit"}</small>
          <h3>{memory.title}</h3>
          <p>{memory.summary}</p>
          <div className="project-buttons">
            {memory.hasImage && <button type="button" aria-expanded={open === memory.id} onClick={() => setOpen(open === memory.id ? null : memory.id)}>
              {open === memory.id ? "Hide photo" : "View photo"}
            </button>}
            {view.corner.site && <button type="button" aria-pressed={pinned} disabled={busy}
              onClick={() => void useVillageProjects.getState().save({ action: "scrapbook-pin", value: pinned ? null : memory.id })}>
              {pinned ? "Unpin from Together Corner" : "Pin to Together Corner"}
            </button>}
          </div>
          {memory.kind === "cafe" && <CafeMemoryActions memory={memory} busy={busy} />}
          {open === memory.id && <MemoryPhoto key={memory.id} memory={memory} />}
        </li>;
      })}
    </ol>
  </>;
}
