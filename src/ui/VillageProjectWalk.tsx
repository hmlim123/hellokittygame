import { ProjectPrimary } from "./VillageProjectControls";
import { useVillageMotion } from "../game/village-motion";
import { useVillageProjects } from "../game/village-projects";

export function Walk({ point, children }: { point: { x: number; z: number }; children: string }) {
  const moving = useVillageMotion((s) => s.path.length > 0);
  return <ProjectPrimary disabled={moving}
    onClick={() => {
      if (useVillageMotion.getState().walkTo(point)) {
        useVillageProjects.setState({ error: "", route: { ...point, label: children.replace(/^Walk to /, ""), walkedAt: performance.now() } });
        document.getElementById("world")?.scrollIntoView({ block: "nearest" });
      } else {
        useVillageProjects.setState({ error: "Couldn’t find a path from here. Move onto the path and try again." });
      }
    }}>
    {moving ? "Walking…" : children}
  </ProjectPrimary>;
}
