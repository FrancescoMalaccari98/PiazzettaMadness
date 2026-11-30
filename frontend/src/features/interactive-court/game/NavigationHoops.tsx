// 12 canestri: 2 reali (sempre in scena) + 10 mobili "Madness" che emergono
// solo quando la loro visuale è attiva (DECISIONI D4). Retine animate e picking.
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, MathUtils,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, TorusGeometry, Quaternion, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PALETTE } from "../environment/palette";
import { VIEWS, type HoopConfig, type ViewConfig } from "../config/hoops";
import { courtActions, courtStore, useCourtStore } from "../state/store";
import { HoopLabel } from "../ui/world/HoopLabel";
import { placeHoop, RIM_RADIUS } from "./layout";
import { fx, now, triggerShake } from "./runtime";
import { BRAND_BLUE, BRAND_ORANGE, netTexture, portableBoardTexture, realBoardTexture } from "./textures";

// ── Geometrie e materiali condivisi ─────────────────────────
const BOX = new BoxGeometry(1, 1, 1);
const CYL = new CylinderGeometry(1, 1, 1, 10);
const PLANE = new PlaneGeometry(1, 1);
const GLOW_GEO = new TorusGeometry(RIM_RADIUS, 0.065, 8, 28);
const NET_HEIGHT = 0.42;

const std = (color: string, extra: Partial<ConstructorParameters<typeof MeshStandardMaterial>[0]> = {}) =>
  new MeshStandardMaterial({ color, roughness: 0.65, ...extra });

const MAT = {
  stand: new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2, emissive: "#0b0b12" }),
  orange: std(BRAND_ORANGE, { emissive: "#4a1c06" }),
  boardBack: std("#c9ccd4"),
  hit: new MeshBasicMaterial({ visible: false }),
};

let boardMats: { real: MeshStandardMaterial; portable: MeshStandardMaterial } | null = null;
function getBoardMats() {
  if (!boardMats) {
    const make = (map: ReturnType<typeof realBoardTexture>) =>
      new MeshStandardMaterial({ map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.32, roughness: 0.4 });
    boardMats = { real: make(realBoardTexture()), portable: make(portableBoardTexture()) };
  }
  return boardMats;
}

type V3 = [number, number, number];
const Y = new Vector3(0, 1, 0);

/** Copia colorata e trasformata, pronta per essere fusa. */
function part(src: BufferGeometry, color: string, pos: V3, scale: V3 = [1, 1, 1], quat = new Quaternion()) {
  const g = src.clone().applyMatrix4(new Matrix4().compose(new Vector3(...pos), quat, new Vector3(...scale)));
  const c = new Color(color);
  const col = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < col.length; i += 3) c.toArray(col, i);
  g.setAttribute("color", new BufferAttribute(col, 3));
  return g;
}

/** Cilindro fra due punti (pali e bracci). */
function tube(a: V3, b: V3, r: number, color: string) {
  const dir = new Vector3(...b).sub(new Vector3(...a));
  const len = dir.length();
  const mid = new Vector3(...a).addScaledVector(dir, 0.5).toArray() as V3;
  return part(CYL, color, mid, [r, len, r], new Quaternion().setFromUnitVectors(Y, dir.normalize()));
}

const standCache = new Map<string, BufferGeometry>();

/** Struttura di sostegno (una sola draw call), condivisa fra canestri uguali. */
function standGeometry(real: boolean, rimY: number) {
  const key = `${real}_${rimY.toFixed(3)}`;
  let geo = standCache.get(key);
  if (geo) return geo;
  const neck: V3 = real ? [0, rimY - 0.45, -1.45] : [0, rimY - 0.3, -1.0];
  const foot: V3 = real ? [0, 0, -1.55] : [0, 0.3, -1.35];
  const padTop = new Vector3(...foot).lerp(new Vector3(...neck), real ? 0.62 : 0.5).toArray() as V3;
  const parts = [
    tube(foot, neck, 0.085, PALETTE.steel),
    tube(neck, [0, rimY + 0.2, -0.43], 0.055, PALETTE.steel),
    tube(neck, [0, rimY - 0.05, -0.43], 0.035, PALETTE.steel),
    tube(foot, padTop, 0.17, real ? PALETTE.padRed : BRAND_BLUE),
  ];
  if (!real) {
    // base zavorrata con fascia arancio e ruote
    const wheel = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
    parts.push(
      part(BOX, "#23262e", [0, 0.17, -1.35], [1.05, 0.34, 0.75]),
      part(BOX, BRAND_ORANGE, [0, 0.24, -0.97], [1.07, 0.1, 0.04]),
      part(CYL, PALETTE.steel, [-0.46, 0.09, -0.98], [0.09, 0.1, 0.09], wheel),
      part(CYL, PALETTE.steel, [0.46, 0.09, -0.98], [0.09, 0.1, 0.09], wheel),
    );
  }
  geo = mergeGeometries(parts);
  parts.forEach(x => x.dispose());
  standCache.set(key, geo);
  return geo;
}

/** Ferro + attacco al tabellone, con origine al centro del ferro. */
const RIM_MERGED = (() => {
  const torus = new TorusGeometry(RIM_RADIUS, 0.022, 8, 28).rotateX(Math.PI / 2);
  const bracket = new BoxGeometry(0.16, 0.08, 0.15).translate(0, -0.02, -0.305);
  const g = mergeGeometries([torus, bracket]);
  torus.dispose();
  bracket.dispose();
  return g;
})();

type HoopState = "idle" | "hover" | "target" | "inactive";

function Hoop({ view, hoop }: { view: ViewConfig; hoop: HoopConfig }) {
  const aspect = useThree(s => s.size.width / s.size.height);
  const gl = useThree(s => s.gl);
  const place = useMemo(() => placeHoop(view, hoop, aspect), [view, hoop, aspect]);
  const real = hoop.kind === "real";
  const active = useCourtStore(s => s.viewIndex === view.index && s.phase !== "loading");
  const state: HoopState = useCourtStore(s =>
    !hoop.route ? "inactive" : s.targetHoopId === hoop.id ? "target" : s.hoveredHoopId === hoop.id ? "hover" : "idle"
  );

  // dimensioni in unità locali (il gruppo è scalato)
  const rimY = place.rimY / place.scale;
  const bw = real ? 1.8 : 1.45;
  const bh = real ? 1.05 : 0.93;
  const boardY = rimY - 0.15 + bh / 2;
  const labelY = rimY - 0.15 + bh + 0.55;
  const totalHeight = (labelY + 0.6) * place.scale;

  const root = useRef<Group>(null);
  const head = useRef<Group>(null);
  const rimGroup = useRef<Group>(null);
  const glow = useRef<Mesh>(null);

  const mats = useMemo(
    () => ({
      rim: new MeshStandardMaterial({ color: PALETTE.rim, emissive: PALETTE.rim, emissiveIntensity: 0.25, metalness: 0.3, roughness: 0.4 }),
      glow: new MeshBasicMaterial({ color: hoop.live ? "#3dff9a" : "#ffc247", transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }),
      net: new MeshBasicMaterial({ map: netTexture(), color: hoop.route ? "#f2f4ff" : "#767b8c", side: DoubleSide, alphaTest: 0.35, transparent: true }),
    }),
    [hoop]
  );

  const netGeo = useMemo(() => {
    const g = new CylinderGeometry(RIM_RADIUS * 0.97, RIM_RADIUS * 0.62, NET_HEIGHT, 18, 6, true);
    g.translate(0, -NET_HEIGHT / 2, 0);
    return g;
  }, []);
  const netBase = useMemo(() => Float32Array.from(netGeo.attributes.position.array as Float32Array), [netGeo]);

  useEffect(() => () => {
    netGeo.dispose();
    Object.values(mats).forEach(m => m.dispose());
  }, [netGeo, mats]);

  const [labelVis, setLabelVis] = useState(0);
  const anim = useRef({ t: 0, labelVis: 0, netDirty: false, hl: 0 });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const a = anim.current;
    const s = courtStore.get();
    const reduced = s.reducedMotion;
    const on = s.viewIndex === view.index && s.phase !== "loading";
    // comparsa: t va da 0 a 1, con ritardo sfalsato per slot
    const delay = hoop.slot === "left" ? 0.15 : hoop.slot === "center" ? 0.3 : 0.45;
    if (on) a.t = Math.min(1, a.t + dt / (reduced ? 0.15 : 0.65));
    else a.t = Math.max(0, a.t - dt / (reduced ? 0.15 : 0.45));
    const v = MathUtils.clamp((a.t - (on && !reduced ? delay * 0.4 : 0)) / (on && !reduced ? 1 - delay * 0.4 : 1), 0, 1);

    const g = root.current;
    if (!g) return;
    if (!real) {
      // easeOutBack: sale dal terreno con un piccolo rimbalzo
      const c = 1.4;
      const u = v - 1;
      const e = reduced ? v : on ? 1 + (c + 1) * u * u * u + c * u * u : v * v;
      g.position.y = -totalHeight * (1 - e);
      g.visible = v > 0.001;
    }

    const q = Math.round(v * 12) / 12;
    if (q !== a.labelVis) {
      a.labelVis = q;
      setLabelVis(q);
    }

    // highlight del ferro
    const t = now();
    const isTarget = s.targetHoopId === hoop.id;
    const lit = on && hoop.route && (s.hoveredHoopId === hoop.id || isTarget);
    a.hl = MathUtils.damp(a.hl, lit ? 1 : 0, 14, dt);
    const swishAge = fx.swishId === hoop.id ? t - fx.swishAt : 99;
    const flash = swishAge < 1.1 ? Math.exp(-swishAge * 3) : 0;
    // appena emerso il canestro mobile "si accende"
    const ignite = !real && on ? Math.max(0, 1 - Math.abs(a.t - 0.85) * 5) : 0;
    mats.rim.emissiveIntensity = (hoop.route ? 0.25 : 0.04) + a.hl * 0.7 + flash * 1.2 + ignite;
    mats.glow.opacity = a.hl * (0.24 + 0.08 * Math.sin(t * 6)) + flash * 0.42 + ignite * 0.4;
    if (glow.current) {
      glow.current.visible = mats.glow.opacity > 0.01;
      const k = 1 + flash * 0.4;
      glow.current.scale.set(k, k, 1);
    }

    // tabellone che dice "no" (EXTRA)
    if (head.current) {
      const age = fx.shakeId === hoop.id ? t - fx.shakeAt : 99;
      head.current.rotation.y = age < 0.8 && !reduced ? Math.sin(age * 20) * 0.22 * Math.exp(-age * 4.5) : 0;
    }

    // contatto col ferro: il ferro cede in avanti e il tabellone sobbalza
    const jolt = swishAge < 0.9 && !reduced ? Math.sin(swishAge * 24) * Math.exp(-swishAge * 5.5) : 0;
    if (rimGroup.current) rimGroup.current.rotation.x = jolt * 0.16;
    if (head.current) head.current.position.y = -jolt * 0.045;

    // retina: swish procedurale
    const animating = swishAge < 1.4;
    if (animating || a.netDirty) {
      a.netDirty = animating;
      const pos = netGeo.attributes.position as BufferAttribute;
      const arr = pos.array as Float32Array;
      const decay = animating ? Math.exp(-swishAge * 2.4) : 0;
      for (let i = 0; i < arr.length; i += 3) {
        const bx = netBase[i];
        const by = netBase[i + 1];
        const bz = netBase[i + 2];
        const k = -by / NET_HEIGHT; // 0 in alto, 1 in fondo
        const d = (k - swishAge * 3) * 3; // il "rigonfiamento" della palla scende
        const bulge = 1 + (animating ? 0.75 * Math.exp(-d * d) : 0);
        const radial = k < 0.05 ? 1 : bulge;
        arr[i] = bx * radial + Math.sin(swishAge * 14) * 0.12 * decay * k;
        arr[i + 1] = by * (1 + Math.sin(swishAge * 17) * 0.52 * decay * k);
        arr[i + 2] = bz * radial;
      }
      pos.needsUpdate = true;
    }
  });

  // ── Picking (solo sulla visuale attiva) ───────────────────
  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (courtStore.get().phase !== "ready" || e.pointerType === "touch") return;
    courtActions.hover(hoop.id);
    gl.domElement.style.cursor = "pointer";
  };
  const out = () => {
    gl.domElement.style.cursor = "";
    if (courtStore.get().phase === "ready" && courtStore.get().hoveredHoopId === hoop.id) courtActions.hover(null);
  };
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 10 || courtStore.get().phase !== "ready") return; // era un drag/swipe
    gl.domElement.style.cursor = "";
    if (!courtActions.shoot(hoop.id) && !hoop.route) triggerShake(hoop.id);
  };

  const board = getBoardMats();
  const hitBottom = rimY - 0.75;
  const hitTop = labelY + 0.3;
  const vis = real && !active ? 0 : labelVis;

  return (
    <group position={[place.x, 0, place.z]} rotation-y={place.rotY} scale={place.scale}>
      <group ref={root} visible={real}>
        <mesh geometry={standGeometry(real, rimY)} material={MAT.stand} castShadow />
        <group ref={head}>
          {/* tabellone */}
          <mesh geometry={BOX} material={real ? MAT.boardBack : MAT.orange} position={[0, boardY, -0.41]} scale={[bw + 0.04, bh + 0.04, 0.05]} />
          <mesh geometry={PLANE} material={real ? board.real : board.portable} position={[0, boardY, -0.38]} scale={[bw, bh, 1]} />
          {/* ferro, bagliore e retina */}
          <group ref={rimGroup} position={[0, rimY, 0]}>
            <mesh geometry={RIM_MERGED} material={mats.rim} />
            <mesh ref={glow} geometry={GLOW_GEO} material={mats.glow} rotation-x={Math.PI / 2} visible={false} />
            <mesh geometry={netGeo} material={mats.net} />
          </group>
        </group>
        {vis > 0 && (
          <group position={[0, labelY, -0.3]}>
            <HoopLabel hoop={hoop} state={state} visibility={vis} />
          </group>
        )}
      </group>
      {active && (
        <mesh
          geometry={BOX}
          material={MAT.hit}
          position={[0, (hitBottom + hitTop) / 2, -0.15]}
          scale={[Math.max(bw * 1.12, 1.7), hitTop - hitBottom, 0.6]}
          onPointerOver={over}
          onPointerOut={out}
          onClick={click}
        />
      )}
    </group>
  );
}

export function NavigationHoops() {
  // EXTRA attivato anche da tastiera/HUD: stesso feedback del tap
  const inactive = useCourtStore(s => s.inactiveHoopId);
  useEffect(() => {
    if (inactive) triggerShake(inactive);
  }, [inactive]);

  return (
    <group>
      {VIEWS.map(view => view.hoops.map(hoop => <Hoop key={hoop.id} view={view} hoop={hoop} />))}
    </group>
  );
}
