// Alberi cartoon: chiome a più lobi istanziate (3 geometrie = 3 draw call + tronchi).
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, IcosahedronGeometry,
  InstancedMesh, Matrix4, Quaternion, Vector3,
} from "three";
import { mulberry32 } from "./bake";
import { PALETTE, toon } from "./palette";
import { LIGHT_POLES } from "./scenery";

type Item = { p: [number, number, number]; s: [number, number, number]; r: number; c: Color };

/** Lobo di fogliame: sfera con ciuffi a punta e sfumatura scuro (sotto) → chiaro (sopra). */
function leafBlob(seed: number, detail: number, spike: number): BufferGeometry {
  const g: BufferGeometry = new IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // rumore funzione della posizione: i vertici duplicati restano saldati
    const h = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719 + seed) * 43758.5453;
    const n = h - Math.floor(h);
    v.multiplyScalar(1 + (n - 0.4) * spike);
    p.setXYZ(i, v.x, v.y, v.z);
    const l = 0.5 + 0.5 * Math.max(0, Math.min(1, (v.y + 1) / 2)) + (n - 0.5) * 0.35;
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = l;
  }
  g.setAttribute("color", new BufferAttribute(col, 3));
  // normali radiali: ombreggiatura morbida a fasce invece di facce piatte
  const nor = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

function Instances({ geometry, material, items, castShadow }: {
  geometry: BufferGeometry;
  material: ReturnType<typeof toon>;
  items: Item[];
  castShadow: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current!;
    const m = new Matrix4();
    const q = new Quaternion();
    const up = new Vector3(0, 1, 0);
    const p = new Vector3();
    const s = new Vector3();
    items.forEach((it, i) => {
      q.setFromAxisAngle(up, it.r);
      mesh.setMatrixAt(i, m.compose(p.set(...it.p), q, s.set(...it.s)));
      mesh.setColorAt(i, it.c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={castShadow} />;
}

const LIT = new Color("#a9d63f"); // chiome investite dai fari, come nella foto
const NIGHT = new Color("#0e2a2c");

function layout(low: boolean) {
  const rand = mulberry32(42);
  const greens = ["#2f6a2c", "#3c7a30", "#4a8a35", "#275c33", "#568f2f", "#2e6b3e"];
  const blobs: Item[][] = [[], [], []];
  const trunks: Item[] = [];

  const tint = (x: number, y: number, z: number) => {
    const c = new Color(greens[Math.floor(rand() * greens.length)]);
    let lit = 0;
    for (const [lx, ly, lz] of LIGHT_POLES) lit = Math.max(lit, 1 - Math.hypot(x - lx, y - ly, z - lz) / 6.5);
    if (lit > 0) c.lerp(LIT, lit * 0.85);
    const far = Math.min(1, Math.max(0, (Math.hypot(x, z) - 18) / 30));
    return c.lerp(NIGHT, far * 0.6);
  };
  const blob = (x: number, y: number, z: number, sx: number, sy: number) => {
    blobs[Math.floor(rand() * 3)].push({ p: [x, y, z], s: [sx, sy, sx], r: rand() * 6.28, c: tint(x, y, z) });
  };
  const trunk = (x: number, z: number, h: number, r: number) => {
    trunks.push({ p: [x, h / 2, z], s: [r, h, r], r: rand() * 6.28, c: new Color("#ffffff") });
  };

  /** latifoglia: chioma tonda a grappolo */
  const broad = (x: number, z: number, size: number) => {
    const h = 2.6 + rand() * 1.4;
    trunk(x, z, h + 0.6, 0.16 + rand() * 0.08);
    const n = low ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const a = rand() * 6.28;
      const d = rand() * size * 0.9;
      const r = size * (0.55 + rand() * 0.4) * (low ? 1.25 : 1);
      blob(x + Math.cos(a) * d, h + 0.3 + rand() * size * 1.6, z + Math.sin(a) * d * 0.8, r, r * 0.85);
    }
  };
  /** pino/pioppo alto: palchi sovrapposti che si stringono */
  const tall = (x: number, z: number, height: number) => {
    trunk(x, z, height * 0.5, 0.2);
    const tiers = low ? 4 : 7;
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1);
      const r = (2 - t * 1.4) * (0.85 + rand() * 0.3);
      blob(x + (rand() - 0.5) * 0.6, 2.8 + t * (height - 3.4), z + (rand() - 0.5) * 0.6, r, r * (low ? 1.15 : 0.85));
    }
  };

  // filari lungo i lati lunghi (oltre recinzione e spettatori)
  for (const side of [-1, 1]) {
    for (let x = -19; x <= 17; x += 3.3 + rand() * 1.2) {
      if (rand() < 0.45) tall(x, side * (15 + rand() * 1.2), 8.5 + rand() * 3);
      else broad(x, side * (14.3 + rand() * 1.4), 1.5 + rand() * 0.6);
    }
    // seconda fila, alta: chiude l'orizzonte
    for (let x = -22; x <= 28; x += (low ? 7 : 4.4) + rand() * 1.5) tall(x, side * (19.5 + rand() * 3), 10 + rand() * 4);
  }
  // alberi dietro il bar e oltre la strada, con varchi per vedere le case
  for (const z of [-17, -12.5, 13.5, 18]) broad(26 + rand() * 3, z, 1.8);
  for (const z of [-3, -10]) tall(31, z + rand() * 2, 9);
  for (const z of [-19, -13.5, 12.5, 17.5]) broad(-21 - rand() * 1.5, z, 1.6);
  for (const z of [-24, -7, 9, 26]) tall(-33, z, 9 + rand() * 3);
  // quinte lontane
  const n = low ? 24 : 60;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + rand() * 0.1;
    const r = 40 + rand() * 14;
    const size = 2.4 + rand() * 2;
    blob(Math.cos(a) * r, 2 + rand() * 2, Math.sin(a) * r, size, size * 1.1);
  }
  return { blobs, trunks };
}

export function Trees({ low, shadows }: { low: boolean; shadows: boolean }) {
  const data = useMemo(() => layout(low), [low]);
  const geos = useMemo(() => {
    const detail = low ? 1 : 2;
    return [leafBlob(1, detail, 0.55), leafBlob(2, detail, 0.72), leafBlob(3, detail, 0.45)];
  }, [low]);
  const trunkGeo = useMemo(() => new CylinderGeometry(0.75, 1.15, 1, 6), []);
  useEffect(() => () => geos.forEach(g => g.dispose()), [geos]);
  useEffect(() => () => trunkGeo.dispose(), [trunkGeo]);

  return (
    <group>
      {geos.map((g, i) => (
        <Instances
          key={`${i}-${data.blobs[i].length}`}
          geometry={g}
          material={toon("#ffffff", { vertexColors: true, emissive: "#06140f" })}
          items={data.blobs[i]}
          castShadow={shadows}
        />
      ))}
      <Instances key={data.trunks.length} geometry={trunkGeo} material={toon(PALETTE.trunk)} items={data.trunks} castShadow={shadows} />
    </group>
  );
}
