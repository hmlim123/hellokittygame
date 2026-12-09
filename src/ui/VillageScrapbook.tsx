import { useEffect, useState } from "react";
import { loadMemoryPhoto, useVillageProjects, type ProjectsView, type ScrapbookMemory } from "../game/village-projects";

const kinds = { festival: "Festival", harvest: "Garden picnic", route: "Delivery" };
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

export function VillageScrapbook({ view, busy }: { view: ProjectsView; busy: boolean }) {
  const [filter, setFilter] = useState<"all" | ScrapbookMemory["kind"]>("all");
  const [open, setOpen] = useState<string | null>(null);
  const memories = (view.memories ?? []).filter((memory) => filter === "all" || memory.kind === filter);
  return <>
    <div className="scrapbook-filters" role="group" aria-label="Filter scrapbook">
      {(["all", "festival", "harvest", "route"] as const).map((kind) =>
        <button type="button" key={kind} aria-pressed={filter === kind} onClick={() => { setFilter(kind); setOpen(null); }}>
          {kind === "all" ? "All memories" : kinds[kind]}
        </button>)}
    </div>
    {!view.corner.site && <button type="button" onClick={() => useVillageProjects.getState().open("corner")}>Choose a Together Corner to pin memories</button>}
    {!memories.length && <p>{filter === "all" ? "Finish a festival, garden picnic, or delivery to save your first memory." : "No memories in this group yet."}</p>}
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
          {open === memory.id && <MemoryPhoto key={memory.id} memory={memory} />}
        </li>;
      })}
    </ol>
  </>;
}
