import { ProjectPrimary } from "./VillageProjectControls";
import { useVillageMotion } from "../game/village-motion";
import { useVillageProjects } from "../game/village-projects";

export function walkToProjectPoint(point: { x: number; z: number }, label: string) {
  if (!useVillageMotion.getState().walkTo(point)) return false;
  useVillageProjects.setState({ error: "", route: { ...point, label, walkedAt: performance.now() } });
  document.getElementById("world")?.scrollIntoView({ block: "nearest" });
  return true;
}

export function Walk({ point, children, landmark }: { point: { x: number; z: number }; children: string; landmark?: string }) {
  const moving = useVillageMotion((s) => s.path.length > 0);
  return <ProjectPrimary disabled={moving}
    onClick={() => {
      if (!walkToProjectPoint(point, landmark ?? children.replace(/^Walk to /, ""))) {
        useVillageProjects.setState({ error: "Couldn’t find a path from here. Move onto the path and try again." });
      }
    }}>
    {moving ? "Walking…" : children}
  </ProjectPrimary>;
}
