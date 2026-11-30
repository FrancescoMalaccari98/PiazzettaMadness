// STUB — owner: 3d-environment-artist (sostituire)
import type { QualityLevel } from "../state/store";
export function PiazzettaVerde(_props: { quality: QualityLevel }) {
  return (
    <group>
      <color attach="background" args={["#0b1020"]} />
      <ambientLight intensity={0.5} />
      <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[28, 15]} /><meshStandardMaterial color="#d8743f" /></mesh>
    </group>
  );
}
