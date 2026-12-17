import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { DoubleSide, Group, MathUtils, Mesh } from "three";
import { visitTime } from "../game/visit-clock";
import { useReducedMotion } from "./use-reduced-motion";

type Props = {
  at?: number;
  offset?: number;
  liftAt?: number;
  color?: string;
  position?: [number, number, number];
};

export function PicnicTea({ at = 0, offset = 0, liftAt = 0, color = "#bb8250", position }: Props) {
  const setting = useRef<Group>(null);
  const liquid = useRef<Mesh>(null);
  const kettle = useRef<Group>(null);
  const stream = useRef<Mesh>(null);
  const reduced = useReducedMotion();

  useFrame(() => {
    if (!liquid.current || !kettle.current || !stream.current) return;
    const time = visitTime() + offset;
    const elapsed = at ? time - at : Infinity;
    if (setting.current) setting.current.visible = !liftAt || time < liftAt + 350 || time >= liftAt + 3200;
    const fill = reduced || !at ? 1 : MathUtils.smoothstep(elapsed, 160, 900);
    liquid.current.position.y = 0.063 + 0.068 * fill;
    liquid.current.visible = fill > 0.05;
    liquid.current.scale.set(0.78 + 0.22 * fill, 1, 0.78 + 0.22 * fill);
    kettle.current.visible = !reduced && elapsed >= 0 && elapsed < 1040;
    kettle.current.rotation.z = MathUtils.smoothstep(elapsed, 0, 210) *
      (1 - MathUtils.smoothstep(elapsed, 800, 1040)) * -0.56;
    stream.current.visible = !reduced && elapsed > 160 && elapsed < 900;
    stream.current.scale.y = 1.05 - fill * 0.28;
  });

  const ceramic = "#fff4df";
  return <group ref={setting} position={position}>
    <mesh position={[0, 0.018, 0]}>
      <cylinderGeometry args={[0.135, 0.111, 0.025, 24]} />
      <meshStandardMaterial color="#eecfbc" />
    </mesh>
    <mesh position={[0, 0.079, 0]}>
      <cylinderGeometry args={[0.096, 0.068, 0.106, 24, 1, true]} />
      <meshStandardMaterial color={ceramic} side={DoubleSide} roughness={0.42} />
    </mesh>
    <mesh position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.092, 0.009, 8, 24]} />
      <meshStandardMaterial color={ceramic} roughness={0.42} />
    </mesh>
    <mesh ref={liquid} position={[0, 0.131, 0]}>
      <cylinderGeometry args={[0.082, 0.082, 0.005, 24]} />
      <meshStandardMaterial color={color} roughness={0.27} />
    </mesh>
    <mesh position={[0.106, 0.082, 0]}>
      <torusGeometry args={[0.042, 0.011, 8, 18]} />
      <meshStandardMaterial color={ceramic} />
    </mesh>
    <group ref={kettle} position={[-0.25, 0.30, 0]} visible={false}>
      <mesh scale={[1.16, 0.84, 0.92]}>
        <sphereGeometry args={[0.136, 16, 12]} />
        <meshStandardMaterial color="#ce92b1" roughness={0.43} />
      </mesh>
      <mesh position={[-0.117, 0.022, 0]}>
        <torusGeometry args={[0.078, 0.013, 8, 16]} />
        <meshStandardMaterial color="#ce92b1" />
      </mesh>
      <mesh position={[0.165, 0.015, 0]} rotation={[0, 0, -Math.PI / 2.7]}>
        <cylinderGeometry args={[0.025, 0.049, 0.164, 12]} />
        <meshStandardMaterial color="#ce92b1" />
      </mesh>
      <mesh position={[0, 0.117, 0]}>
        <sphereGeometry args={[0.029, 10, 8]} />
        <meshStandardMaterial color="#e3b56e" />
      </mesh>
    </group>
    <mesh ref={stream} visible={false} position={[0, 0.181, 0]}>
      <cylinderGeometry args={[0.014, 0.01, 0.115, 10]} />
      <meshStandardMaterial color={color} roughness={0.22} />
    </mesh>
  </group>;
}

const crumbs: [number, number, number][] = [
  [-0.07, 0.021, 0.04], [-0.033, 0.023, -0.061], [0.02, 0.021, 0.029], [0.068, 0.017, 0.062], [0.085, 0.02, -0.036],
];

export function CookieCrumbs({ icing = "#cc8b51", dough = "#b67d40" }: { icing?: string; dough?: string }) {
  return <group>
    {crumbs.map((point, index) => <mesh key={index} position={point}>
      <dodecahedronGeometry args={[index % 2 ? 0.019 : 0.026, 0]} />
      <meshStandardMaterial color={index % 2 ? icing : dough} roughness={0.92} />
    </mesh>)}
  </group>;
}
