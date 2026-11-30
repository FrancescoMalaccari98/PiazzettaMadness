// Pubblico cartoon a bordo campo: tutti in un'unica geometria (1 draw call),
// respiro e movimento della testa animati nel vertex shader (un solo uniform per frame).
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshToonMaterial, type BufferGeometry } from "three";
import type { QualityLevel } from "../state/store";
import { Bake, G } from "./bake";
import { TOON_GRADIENT } from "./palette";

type Pose = "sit" | "stand" | "cheer";
type Person = { x: number; z: number; pose: Pose; shirt: string; legs: string; skin: string; hair: string; face?: number };

const SKIN = ["#e9b48c", "#c98f66", "#f1c7a4", "#a56e48"];
const HAIR = ["#2a1c14", "#5b3a1e", "#151515", "#b88a4a", "#8d8d92"];
const SHIRT = ["#ea6324", "#f4f1e8", "#19658c", "#c4333a", "#f2a71e", "#3f8a5c", "#2c3550", "#d86f9a"];

// [x, z, posa] — ordinati per importanza: i livelli bassi tagliano la coda
const SPOTS: [number, number, Pose][] = [
  // dietro il canestro lato strada
  [-17.3, -3.6, "stand"], [-17.4, 3.4, "cheer"],
  // lato bar
  [17.7, -3, "sit"], [17.7, 3.3, "sit"],
  // lati lunghi
  [-3.9, -12.15, "sit"], [3.1, -12.15, "sit"], [-7.6, 12.15, "sit"], [4.1, 12.15, "sit"],
  [-3.2, -12.15, "sit"], [0.2, 12, "stand"],
  // bar e angoli
  [20.5, 4.2, "sit"], [20.2, -1.7, "sit"], [21.2, 8, "stand"], [-8.8, -12.1, "stand"],
  [-8.5, 12.15, "sit"], [9.5, 12, "cheer"], [-17.3, -6.4, "stand"], [8.6, -12, "stand"],
];

const COUNT: Record<QualityLevel, number> = { high: 18, medium: 12, low: 6 };

function build(n: number): BufferGeometry {
  const b = new Bake();
  const people: Person[] = SPOTS.slice(0, n).map(([x, z, pose], i) => ({
    x,
    z,
    pose,
    shirt: SHIRT[(i * 3) % SHIRT.length],
    legs: ["#2b3445", "#4a4f5c", "#6b5844", "#23262d"][i % 4],
    skin: SKIN[(i * 7) % SKIN.length],
    hair: HAIR[(i * 5) % HAIR.length],
    face: (i % 3) * 0.18 - 0.18,
  }));

  people.forEach((p, i) => {
    // guardano il centro campo
    b.at(p.x, 0, p.z, Math.atan2(-p.x, -p.z) + (p.face ?? 0));
    const phase = i * 1.7;
    const part = (weight: number) => (b.extra = { phase, weight });
    const sit = p.pose === "sit";
    const hip = sit ? 0.55 : 0.88;

    part(0);
    for (const s of [-0.11, 0.11]) {
      if (sit) {
        b.rod(p.legs, [s, hip, 0], [s, hip, 0.42], 0.085);
        b.rod(p.legs, [s, hip, 0.42], [s, 0.08, 0.46], 0.07);
      } else {
        b.rod(p.legs, [s, hip, 0], [s * 1.25, 0.08, 0], 0.082);
      }
      b.box("#e8e6e0", [s * (sit ? 1 : 1.25), 0.06, (sit ? 0.46 : 0) + 0.05], [0.13, 0.1, 0.25]);
    }
    part(0.45);
    b.add(G.capsule, p.shirt, [0, hip + 0.32, 0], [0.2, 0.21, 0.15]);
    for (const s of [-1, 1]) {
      const shoulder: [number, number, number] = [s * 0.21, hip + 0.52, 0];
      const raised = p.pose === "cheer";
      const elbow: [number, number, number] = raised ? [s * 0.43, hip + 0.7, 0.02] : [s * 0.28, hip + 0.22, 0.06];
      const hand: [number, number, number] = raised ? [s * 0.42, hip + 1.02, 0.08] : [s * 0.14, hip + 0.1, 0.3];
      b.rod(p.shirt, shoulder, elbow, 0.06);
      b.rod(p.skin, elbow, hand, 0.047);
      b.add(G.sphere, p.skin, hand, [0.058, 0.058, 0.058]);
    }
    part(1);
    const head = hip + 0.83;
    b.add(G.sphere, p.skin, [0, head, 0], [0.165, 0.175, 0.16]);
    b.add(G.sphere, p.hair, [0, head + 0.05, -0.03], [0.18, 0.16, 0.175]);
    for (const s of [-0.058, 0.058]) b.add(G.sphere, "#1a1412", [s, head, 0.152], [0.02, 0.026, 0.015]);
    // seduti su sedia quando non sono su una panchina
    if (sit) {
      part(0);
      b.box("#d5d8dc", [0, 0.44, -0.04], [0.46, 0.04, 0.4]);
      for (const s of [-0.19, 0.19]) b.box("#9aa2ac", [s, 0.21, -0.18], [0.04, 0.42, 0.04]);
    }
  });
  b.extra = null;
  return b.build();
}

const uTime = { value: 0 };
const material = new MeshToonMaterial({ vertexColors: true, gradientMap: TOON_GRADIENT, emissive: "#0d0a0a" });
material.toneMapped = false;
material.onBeforeCompile = shader => {
  shader.uniforms.uTime = uTime;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute float aPhase;\nattribute float aWeight;\nuniform float uTime;")
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      transformed.y += sin(uTime * 2.1 + aPhase) * 0.014 * aWeight;
      transformed.x += sin(uTime * 0.8 + aPhase * 2.3) * 0.028 * aWeight * aWeight;`,
    );
};

export function People({ quality }: { quality: QualityLevel }) {
  const geometry = useMemo(() => build(COUNT[quality]), [quality]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame((_, dt) => {
    uTime.value += Math.min(dt, 0.05);
  });
  return <mesh geometry={geometry} material={material} frustumCulled={false} />;
}
