import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { COURT_LENGTH, COURT_WIDTH, createCourtTexture, createNoiseTexture } from "./courtTexture";
import { mulberry32 } from "./random";

// ─────────────────────────────────────────────────────────────
// La Piazzetta Verde ricostruita a partire dal reel del drone:
// campo arancio/giallo con bordo blu, canestri principali e laterali,
// filari di alberi sui lati lunghi, tavolini con ombrelloni bianchi,
// casetta rossa e altalena dietro un canestro, gazebo verde dietro l'altro,
// case con i tetti in coppi e, in lontananza, il mare.
// ─────────────────────────────────────────────────────────────

const BLUE = "#3363b8";

type InstanceSpec = { position: [number, number, number]; scale: [number, number, number]; rotationY?: number; color?: string };

function Instances({ geometry, material, items, castShadow = true, receiveShadow = false }: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  items: InstanceSpec[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    items.forEach((it, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.rotationY ?? 0);
      m.compose(new THREE.Vector3(...it.position), q, new THREE.Vector3(...it.scale));
      mesh.setMatrixAt(i, m);
      if (it.color) mesh.setColorAt(i, c.set(it.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
}

// ── Terreno, campo e bordo blu ─────────────────────────────

function Ground() {
  const grass = useMemo(() => {
    const t = createNoiseTexture("#4d5a2c", ["#3b4722", "#5f6b34", "#6b5a36", "#2f3a1c"], 3);
    t.repeat.set(120, 120);
    return t;
  }, []);
  const dirt = useMemo(() => {
    const t = createNoiseTexture("#8a7454", ["#6f5c42", "#9b8462", "#5b4a35"], 11);
    t.repeat.set(6, 4);
    return t;
  }, []);
  const asphalt = useMemo(() => {
    const t = createNoiseTexture("#5d5f63", ["#4b4d50", "#6c6e72"], 5);
    t.repeat.set(60, 2);
    return t;
  }, []);

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow position={[0, -0.02, 0]}>
        <planeGeometry args={[1400, 1400]} />
        <meshStandardMaterial map={grass} roughness={1} />
      </mesh>
      {/* Terra battuta attorno al campo e nella zona tavolini */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow position={[3, -0.01, 0]}>
        <planeGeometry args={[52, 30]} />
        <meshStandardMaterial map={dirt} roughness={1} />
      </mesh>
      {/* Strada lungo un lato */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow position={[20, -0.005, -29]}>
        <planeGeometry args={[400, 9]} />
        <meshStandardMaterial map={asphalt} roughness={0.95} />
      </mesh>
      {/* Viale verso il mare */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow position={[150, -0.004, 22]}>
        <planeGeometry args={[260, 10]} />
        <meshStandardMaterial map={asphalt} roughness={0.95} />
      </mesh>
    </group>
  );
}

function Court() {
  const texture = useMemo(() => createCourtTexture(), []);
  return (
    <group>
      {/* Bordo blu */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[COURT_LENGTH + 5, COURT_WIDTH + 4.4]} />
        <meshStandardMaterial color={BLUE} roughness={0.85} />
      </mesh>
      {/* Vialetto blu che esce da un angolo */}
      <mesh rotation-x={-Math.PI / 2} position={[-12, 0.009, 13.5]} receiveShadow>
        <planeGeometry args={[2.2, 9]} />
        <meshStandardMaterial color={BLUE} roughness={0.85} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]} receiveShadow>
        <planeGeometry args={[COURT_LENGTH, COURT_WIDTH]} />
        <meshStandardMaterial map={texture} roughness={0.8} />
      </mesh>
    </group>
  );
}

// ── Canestri ────────────────────────────────────────────────

const redMat = new THREE.MeshStandardMaterial({ color: "#c0262d", roughness: 0.6 });
const steelMat = new THREE.MeshStandardMaterial({ color: "#d9dde2", roughness: 0.4, metalness: 0.6 });
const boardMat = new THREE.MeshStandardMaterial({ color: "#f4f4f2", roughness: 0.5 });
const rimMat = new THREE.MeshStandardMaterial({ color: "#e8541c", roughness: 0.4, metalness: 0.3 });
const netMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, transparent: true, opacity: 0.75, side: THREE.DoubleSide });

/** Canestro principale. `dir` = verso del campo (+1 o -1 sull'asse x). */
function Hoop({ x, dir }: { x: number; dir: 1 | -1 }) {
  const poleX = x - dir * 1.6;
  return (
    <group>
      {/* Base imbottita rossa */}
      <mesh position={[poleX, 0.6, 0]} castShadow>
        <boxGeometry args={[0.5, 1.2, 0.5]} />
        <primitive object={redMat} attach="material" />
      </mesh>
      <mesh position={[poleX, 2.0, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 4, 12]} />
        <primitive object={steelMat} attach="material" />
      </mesh>
      {/* Braccio */}
      <mesh position={[poleX + dir * 0.6, 3.75, 0]} rotation-z={Math.PI / 2} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 1.3, 8]} />
        <primitive object={steelMat} attach="material" />
      </mesh>
      {/* Tabellone: 1.2 m dalla linea di fondo, cioè 0.375 m dietro il centro del ferro */}
      <mesh position={[x - dir * 0.375, 3.6, 0]} castShadow>
        <boxGeometry args={[0.05, 1.05, 1.8]} />
        <primitive object={boardMat} attach="material" />
      </mesh>
      <mesh position={[x - dir * 0.345, 3.35, 0]}>
        <boxGeometry args={[0.02, 0.45, 0.59]} />
        <meshStandardMaterial color="#d23a2a" roughness={0.6} />
      </mesh>
      <mesh position={[x - dir * 0.335, 3.35, 0]}>
        <boxGeometry args={[0.022, 0.39, 0.53]} />
        <primitive object={boardMat} attach="material" />
      </mesh>
      {/* Ferro e retina, centrati sul canestro */}
      <mesh position={[x, 3.05, 0]} rotation-x={Math.PI / 2} castShadow>
        <torusGeometry args={[0.23, 0.018, 8, 24]} />
        <primitive object={rimMat} attach="material" />
      </mesh>
      <mesh position={[x, 2.83, 0]}>
        <cylinderGeometry args={[0.22, 0.14, 0.42, 16, 1, true]} />
        <primitive object={netMat} attach="material" />
      </mesh>
    </group>
  );
}

/** Canestri laterali da minibasket, con la base arancione come nel reel. */
function SideHoop({ z, dir }: { z: number; dir: 1 | -1 }) {
  const baseZ = z - dir * 0.75;
  return (
    <group>
      <mesh position={[0, 0.35, baseZ]} castShadow>
        <boxGeometry args={[1.1, 0.7, 0.9]} />
        <meshStandardMaterial color="#f06a1d" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.6, baseZ]} castShadow>
        <cylinderGeometry args={[0.06, 0.07, 2.6, 10]} />
        <primitive object={steelMat} attach="material" />
      </mesh>
      {/* Braccio dal palo al tabellone */}
      <mesh position={[0, 2.85, (baseZ + z - dir * 0.2) / 2]} rotation-x={Math.PI / 2} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 0.6, 8]} />
        <primitive object={steelMat} attach="material" />
      </mesh>
      <mesh position={[0, 2.85, z - dir * 0.2]} castShadow>
        <boxGeometry args={[1.2, 0.8, 0.04]} />
        <primitive object={boardMat} attach="material" />
      </mesh>
      <mesh position={[0, 2.6, z + dir * 0.05]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.2, 0.016, 8, 20]} />
        <primitive object={rimMat} attach="material" />
      </mesh>
    </group>
  );
}

// ── Alberi ──────────────────────────────────────────────────

const canopyGeo = new THREE.IcosahedronGeometry(1, 1);
const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1, 6);
const canopyMat = new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true });
const trunkMat = new THREE.MeshStandardMaterial({ color: "#4a3626", roughness: 1 });

function Trees() {
  const { canopies, trunks } = useMemo(() => {
    const rand = mulberry32(42);
    const greens = ["#2f5a22", "#3d6b29", "#4a7a2e", "#28501f", "#56843a", "#35602a"];
    const canopies: InstanceSpec[] = [];
    const trunks: InstanceSpec[] = [];

    const addTree = (x: number, z: number, size: number, tall = false) => {
      const h = tall ? 4 + rand() * 3 : 1.6 + rand() * 1.2;
      trunks.push({ position: [x, h / 2, z], scale: [size * 0.6, h, size * 0.6] });
      const blobs = 4 + Math.floor(rand() * 3);
      for (let i = 0; i < blobs; i++) {
        const r = size * (0.85 + rand() * 0.6);
        canopies.push({
          // Chiome basse e fitte: il tronco si intravede appena, come nei pini del reel
          position: [x + (rand() - 0.5) * size * 1.5, h * 0.75 + r * 0.5 + rand() * size * 1.2, z + (rand() - 0.5) * size * 1.5],
          scale: [r, r * (tall ? 1.15 : 0.9), r],
          rotationY: rand() * Math.PI,
          color: greens[Math.floor(rand() * greens.length)],
        });
      }
    };

    // Filari fitti lungo i lati lunghi del campo
    for (const side of [-1, 1]) {
      for (let x = -26; x <= 30; x += 3.2 + rand() * 1.5) {
        addTree(x + rand(), side * (12.5 + rand() * 2.5), 1.8 + rand() * 0.8, rand() < 0.6);
      }
      // Seconda fila, più alta (i pini del reel)
      for (let x = -30; x <= 40; x += 4.5 + rand() * 2) {
        addTree(x, side * (17 + rand() * 3), 2.2 + rand() * 0.8, true);
      }
    }
    // Siepe/alberi dietro il gazebo
    for (let z = -11; z <= 11; z += 3 + rand()) addTree(-27 - rand() * 3, z, 1.8 + rand() * 0.6);
    // Pineta lungo il viale verso il mare
    for (let x = 40; x <= 260; x += 6 + rand() * 4) {
      addTree(x, 15 + rand() * 2, 2 + rand(), true);
      addTree(x + 2, 29 + rand() * 2, 2 + rand(), true);
    }
    // Alberi sparsi nei dintorni
    for (let i = 0; i < 160; i++) {
      const a = rand() * Math.PI * 2;
      const r = 45 + rand() * 260;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.abs(z - 22) < 10 && x > 30) continue; // lascia libero il viale
      addTree(x, z, 1.8 + rand() * 1.4, rand() < 0.5);
    }
    return { canopies, trunks };
  }, []);

  return (
    <group>
      <Instances geometry={canopyGeo} material={canopyMat} items={canopies} />
      <Instances geometry={trunkGeo} material={trunkMat} items={trunks} />
    </group>
  );
}

// ── Zona tavolini, casetta rossa, altalena, gazebo ───────────

const umbrellaGeo = new THREE.ConeGeometry(1.9, 0.55, 4, 1);
const umbrellaMat = new THREE.MeshStandardMaterial({ color: "#f3f1ea", roughness: 0.8 });

function CommunityArea() {
  const umbrellas: [number, number][] = [[19, -3.5], [19.5, 0.8], [22.5, -1.5], [23, 3]];
  return (
    <group>
      {umbrellas.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 2.4, 0]} rotation-y={Math.PI / 4} castShadow>
            <primitive object={umbrellaGeo} attach="geometry" />
            <primitive object={umbrellaMat} attach="material" />
          </mesh>
          <mesh position={[0, 1.2, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 2.4, 6]} />
            <meshStandardMaterial color="#cfcfcf" />
          </mesh>
          {/* Tavolino */}
          <mesh position={[0, 0.72, 0]} castShadow>
            <cylinderGeometry args={[0.55, 0.55, 0.05, 16]} />
            <meshStandardMaterial color="#e9e4d8" roughness={0.7} />
          </mesh>
          {[0, 1, 2, 3].map(k => (
            <mesh key={k} position={[Math.cos(k * 1.57) * 0.9, 0.42, Math.sin(k * 1.57) * 0.9]} castShadow>
              <boxGeometry args={[0.42, 0.06, 0.42]} />
              <meshStandardMaterial color="#d8d2c4" />
            </mesh>
          ))}
        </group>
      ))}
      {/* Casetta rossa (chiosco) */}
      <group position={[24, 0, -6.5]}>
        <mesh position={[0, 1.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[5, 3, 4]} />
          <meshStandardMaterial color="#b3332c" roughness={0.85} />
        </mesh>
        <mesh position={[0, 3.1, 0]} castShadow>
          <boxGeometry args={[5.6, 0.2, 4.6]} />
          <meshStandardMaterial color="#7b7f86" roughness={0.9} />
        </mesh>
        {/* Luci calde del bancone */}
        <mesh position={[-2.52, 1.6, 0]}>
          <boxGeometry args={[0.05, 0.8, 2.6]} />
          <meshStandardMaterial color="#ffd27a" emissive="#ffb347" emissiveIntensity={1.4} />
        </mesh>
      </group>
      {/* Altalena */}
      <group position={[28, 0, 1]}>
        {[-1.6, 1.6].map(z => (
          <group key={z}>
            <mesh position={[0.6, 1.2, z]} rotation-z={0.25}>
              <cylinderGeometry args={[0.05, 0.05, 2.5, 6]} />
              <primitive object={steelMat} attach="material" />
            </mesh>
            <mesh position={[-0.6, 1.2, z]} rotation-z={-0.25}>
              <cylinderGeometry args={[0.05, 0.05, 2.5, 6]} />
              <primitive object={steelMat} attach="material" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 2.4, 0]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.05, 0.05, 3.4, 6]} />
          <primitive object={steelMat} attach="material" />
        </mesh>
      </group>
      {/* Gazebo verde rotondo dietro l'altro canestro */}
      <group position={[-21.5, 0, 3]}>
        <mesh position={[0, 2.6, 0]} castShadow>
          <coneGeometry args={[4.2, 1.4, 24]} />
          <meshStandardMaterial color="#3f5a3a" roughness={0.9} />
        </mesh>
        <mesh position={[0, 3.35, 0]}>
          <sphereGeometry args={[0.55, 16, 12]} />
          <meshStandardMaterial color="#d9e6c8" roughness={0.6} />
        </mesh>
        <mesh position={[0, 1, 0]}>
          <cylinderGeometry args={[0.15, 0.15, 2, 8]} />
          <meshStandardMaterial color="#8c8c8c" />
        </mesh>
      </group>
      {/* Lampioni */}
      {[[-10, 9.6], [6, 9.6], [-14, -9.6], [12, -9.6]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 4, 0]}>
            <cylinderGeometry args={[0.06, 0.09, 8, 8]} />
            <meshStandardMaterial color="#9aa0a6" metalness={0.5} roughness={0.5} />
          </mesh>
          <mesh position={[0, 8.05, 0]}>
            <boxGeometry args={[0.5, 0.15, 0.3]} />
            <meshStandardMaterial color="#fff2c8" emissive="#ffe08a" emissiveIntensity={2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ── Persone sul campo (piccole, come nel reel) ───────────────

function Players() {
  const people: [number, number, string][] = [
    [-6.5, 2.2, "#f2f2f2"], [-9.5, -1.8, "#1f2a44"], [2.5, 3.5, "#ea6324"], [6.5, 3.2, "#f2f2f2"], [10.5, 1.4, "#1f2a44"],
  ];
  return (
    <group>
      {people.map(([x, z, c], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.85, 0]} castShadow>
            <capsuleGeometry args={[0.2, 0.9, 4, 8]} />
            <meshStandardMaterial color={c} roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.65, 0]} castShadow>
            <sphereGeometry args={[0.13, 12, 10]} />
            <meshStandardMaterial color="#b98763" roughness={0.8} />
          </mesh>
        </group>
      ))}
      {/* Pallone */}
      <mesh position={[-11.2, 0.12, 1.1]} castShadow>
        <sphereGeometry args={[0.12, 16, 12]} />
        <meshStandardMaterial color="#d2561f" roughness={0.7} />
      </mesh>
    </group>
  );
}

// ── Case con tetti in coppi ─────────────────────────────────

const houseGeo = new THREE.BoxGeometry(1, 1, 1);
houseGeo.translate(0, 0.5, 0);
const roofGeo = new THREE.ConeGeometry(0.75, 1, 4, 1);
roofGeo.rotateY(Math.PI / 4);
roofGeo.translate(0, 0.5, 0);
const houseMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
const roofMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });

function Town() {
  const { walls, roofs } = useMemo(() => {
    const rand = mulberry32(99);
    const wallColors = ["#efe7da", "#f4efe6", "#e8d2b4", "#f0d9c4", "#e6e0d6", "#dcc3a3"];
    const roofColors = ["#b8563a", "#c4623f", "#a94b33", "#c97a55"];
    const walls: InstanceSpec[] = [];
    const roofs: InstanceSpec[] = [];
    const addHouse = (x: number, z: number) => {
      const w = 7 + rand() * 8;
      const d = 7 + rand() * 7;
      const h = 4 + Math.floor(rand() * 4) * 3;
      const rot = (rand() < 0.5 ? 0 : Math.PI / 2) + (rand() - 0.5) * 0.08;
      walls.push({ position: [x, 0, z], scale: [w, h, d], rotationY: rot, color: wallColors[Math.floor(rand() * wallColors.length)] });
      roofs.push({ position: [x, h, z], scale: [w * 1.05, 1.6 + rand(), d * 1.05], rotationY: rot, color: roofColors[Math.floor(rand() * roofColors.length)] });
    };
    // Case subito dietro la zona tavolini (come nel reel)
    for (let z = -16; z <= 18; z += 13) addHouse(38 + rand() * 4, z + rand() * 3);
    // Quartiere attorno
    for (let i = 0; i < 260; i++) {
      const x = -120 + rand() * 380;
      const z = -200 + rand() * 400;
      if (Math.abs(x) < 34 && Math.abs(z) < 24) continue; // niente case sul campo
      if (Math.abs(z + 29) < 7) continue;                  // strada
      if (Math.abs(z - 22) < 9 && x > 30) continue;        // viale
      addHouse(x, z);
    }
    return { walls, roofs };
  }, []);
  return (
    <group>
      <Instances geometry={houseGeo} material={houseMat} items={walls} receiveShadow />
      <Instances geometry={roofGeo} material={roofMat} items={roofs} />
    </group>
  );
}

// ── Mare e cielo ────────────────────────────────────────────

function Sea() {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[700, 0.05, 0]}>
      <planeGeometry args={[880, 3000]} />
      <meshStandardMaterial color="#3d6f93" roughness={0.25} metalness={0.2} />
    </mesh>
  );
}

const skyVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const skyFragment = /* glsl */ `
  varying vec3 vWorld;
  uniform vec3 top;
  uniform vec3 mid;
  uniform vec3 horizon;
  void main() {
    float h = normalize(vWorld - cameraPosition).y;
    vec3 c = mix(horizon, mid, smoothstep(0.0, 0.18, h));
    c = mix(c, top, smoothstep(0.18, 0.7, h));
    gl_FragColor = vec4(c, 1.0);
  }
`;

function Sky() {
  const uniforms = useMemo(() => ({
    top: { value: new THREE.Color("#3b5a8f") },
    mid: { value: new THREE.Color("#9fb3c9") },
    horizon: { value: new THREE.Color("#f2b98a") },
  }), []);
  return (
    <mesh scale={2500}>
      <sphereGeometry args={[1, 32, 16]} />
      <shaderMaterial side={THREE.BackSide} depthWrite={false} fog={false} uniforms={uniforms} vertexShader={skyVertex} fragmentShader={skyFragment} />
    </mesh>
  );
}

// ── Luci del tramonto ───────────────────────────────────────

function Lights({ shadowSize }: { shadowSize: number }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  useLayoutEffect(() => {
    const s = sun.current;
    if (!s) return;
    const cam = s.shadow.camera;
    cam.left = -45; cam.right = 45; cam.top = 35; cam.bottom = -35;
    cam.near = 1; cam.far = 200;
    cam.updateProjectionMatrix();
  }, []);
  return (
    <>
      <hemisphereLight args={["#bcd0ff", "#5a4630", 1.1]} />
      <directionalLight
        ref={sun}
        position={[-60, 45, 40]}
        intensity={2.6}
        color="#ffc28a"
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
    </>
  );
}

export function CourtWorld({ shadowSize = 2048 }: { shadowSize?: number }) {
  return (
    <>
      <fog attach="fog" args={["#d9b49a", 120, 900]} />
      <Sky />
      <Lights shadowSize={shadowSize} />
      <Ground />
      <Court />
      <Hoop x={-COURT_LENGTH / 2 + 1.575} dir={1} />
      <Hoop x={COURT_LENGTH / 2 - 1.575} dir={-1} />
      <SideHoop z={-COURT_WIDTH / 2 - 0.3} dir={1} />
      <SideHoop z={COURT_WIDTH / 2 + 0.3} dir={-1} />
      <Players />
      <CommunityArea />
      <Trees />
      <Town />
      <Sea />
    </>
  );
}
