import { HOUSE_EXIT } from "../../shared/home-geometry.mjs";
import { hideDashBell } from "../../shared/hide-dash.mjs";
import { useVisitsStore } from "../game/visits";
import { SceneHtml as Html } from "./SceneHtml";

export function DashBell({ indoors = false }: { indoors?: boolean }) {
  const bell = useVisitsStore((s) =>
    s.hideDash?.phase === "chase" ? hideDashBell(s.hideDash.bell) : undefined,
  );
  if (!bell || (indoors && bell.id !== "home")) return null;
  const place = indoors ? HOUSE_EXIT : bell;
  const radius = indoors ? [0.38, 0.49] as const : [0.91, 1.08] as const;
  return (
    <group position={[place.x, 0.055, place.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[...radius, 36]} />
        <meshBasicMaterial color="#e7af64" />
      </mesh>
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[0.18, 0.38, 0.46, 24]} />
        <meshStandardMaterial color="#f4c67b" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.58, 0]}>
        <sphereGeometry args={[0.11, 12, 8]} />
        <meshStandardMaterial color="#a76640" />
      </mesh>
      <Html center position={[0, 1.48, 0]} zIndexRange={[5, 1]}>
        <span className="hide-dash-bell-marker">{indoors ? "Porch bell" : bell.label}</span>
      </Html>
    </group>
  );
}
