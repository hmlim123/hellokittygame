import type { OutingView } from "../game/picnic-outing";

const bouquetColors = { roses: "#d6769e", daisies: "#fff2b4", lavender: "#a282c6" };

export function PicnicBouquet({ flowers }: { flowers: NonNullable<OutingView["flowers"]> }) {
  return <>
    <mesh>
      <cylinderGeometry args={[0.12, 0.095, 0.25, 14]} />
      <meshStandardMaterial color="#f3d9df" />
    </mesh>
    {[-0.12, 0, 0.12].map((x, i) => <group key={x} position={[x, 0.24 + i % 2 * 0.075, 0]}>
      <mesh position-y={-0.11}>
        <cylinderGeometry args={[0.012, 0.015, 0.22, 7]} />
        <meshStandardMaterial color="#7d9e72" />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.086, 10, 7]} />
        <meshStandardMaterial color={bouquetColors[flowers]} />
      </mesh>
    </group>)}
  </>;
}
