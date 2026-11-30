// 12 canestri: 2 reali (sempre in scena) + 10 mobili "Madness" che emergono
// solo quando la loro visuale è attiva (DECISIONI D4). Retine animate e picking.
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, CylinderGeometry, DoubleSide, Group, MathUtils,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, TorusGeometry, Vector3,
} from "three";
import { PALETTE } from "../environment/palette";
import { VIEWS, type HoopConfig, type ViewConfig } from "../config/hoops";
import { courtActions, courtStore, useCourtStore } from "../state/store";
import { HoopLabel } from "../ui/world/HoopLabel";
import { placeHoop, RIM_RADIUS } from "./layout";
import { fx, now, triggerShake } from "./runtime";
import { BRAND_BLUE, BRAND_ORANGE, netTexture, portableBoardTexture, realBoardTexture } from "./textures";

// ── Geometrie e materiali condivisi ─────────────────────────
const BOX = new BoxGeometry(1, 1, 1);
const CYL = new CylinderGeometry(1, 1, 1, 14);
const PLANE = new PlaneGeometry(1, 1);
const RIM_GEO = new TorusGeometry(RIM_RADIUS, 0.022, 10, 40);
const GLOW_GEO = new TorusGeometry(RIM_RADIUS, 0.065, 10, 40);
const NET_HEIGHT = 0.42;

const std = (color: string, extra: Partial<ConstructorParameters<typeof MeshStandardMaterial>[0]> = {}) =>
  new MeshStandardMaterial({ color, roughness: 0.65, ...extra });

const MAT = {
  pole: std(PALETTE.steel, { metalness: 0.5, roughness: 0.45 }),
  redPad: std(PALETTE.padRed, { emissive: "#3a0708" }),
  bluePad: std(BRAND_BLUE, { emissive: "#0a1c3c" }),
  orange: std(BRAND_ORANGE, { emissive: "#4a1c06" }),
  dark: std("#23262e", { roughness: 0.8 }),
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

/** Cilindro fra due punti (pali e bracci). */
function Tube({ a, b, r, mat }: { a: V3; b: V3; r: number; mat: MeshStandardMaterial }) {
  const { pos, rot, len } = useMemo(() => {
    const va = new Vector3(...a);
    const dir = new Vector3(...b).sub(va);
    const len = dir.length();
    const pos = va.addScaledVector(dir, 0.5);
    const m = new Mesh();
    m.quaternion.setFromUnitVectors(Y, dir.normalize());
    return { pos, rot: m.quaternion, len };
  }, [a, b]);
  return <mesh geometry={CYL} material={mat} position={pos} quaternion={rot} scale={[r, len, r]} castShadow />;
}

/** Struttura di sostegno. rimY in unità locali del canestro. */
function Stand({ real, rimY }: { real: boolean; rimY: number }) {
  const parts = useMemo(() => {
    const neck: V3 = real ? [0, rimY - 0.45, -1.45] : [0, rimY - 0.3, -1.0];
    const foot: V3 = real ? [0, 0, -1.55] : [0, 0.3, -1.35];
    const board: V3 = [0, rimY + 0.2, -0.43];
    const lo: V3 = [0, rimY - 0.05, -0.43];
    const padTop = new Vector3(...foot).lerp(new Vector3(...neck), real ? 0.62 : 0.5).toArray() as V3;
    return { neck, foot, board, lo, padTop };
  }, [real, rimY]);

  return (
    <group>
      <Tube a={parts.foot} b={parts.neck} r={0.085} mat={MAT.pole} />
      <Tube a={parts.neck} b={parts.board} r={0.055} mat={MAT.pole} />
      <Tube a={parts.neck} b={parts.lo} r={0.035} mat={MAT.pole} />
      <Tube a={parts.foot} b={parts.padTop} r={0.17} mat={real ? MAT.redPad : MAT.bluePad} />
      {!real && (
        <group>
          {/* base zavorrata con fascia arancio */}
          <mesh geometry={BOX} material={MAT.dark} position={[0, 0.17, -1.35]} scale={[1.05, 0.34, 0.75]} castShadow />
          <mesh geometry={BOX} material={MAT.orange} position={[0, 0.24, -0.97]} scale={[1.07, 0.1, 0.04]} />
          <mesh geometry={CYL} material={MAT.pole} position={[-0.46, 0.09, -0.98]} rotation-z={Math.PI / 2} scale={[0.09, 0.1, 0.09]} />
          <mesh geometry={CYL} material={MAT.pole} position={[0.46, 0.09, -0.98]} rotation-z={Math.PI / 2} scale={[0.09, 0.1, 0.09]} />
        </group>
      )}
    </group>
  );
}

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
    const g = new CylinderGeometry(RIM_RADIUS * 0.97, RIM_RADIUS * 0.62, NET_HEIGHT, 24, 8, true);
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
    const flash = swishAge < 0.7 ? Math.exp(-swishAge * 5) : 0;
    // appena emerso il canestro mobile "si accende"
    const ignite = !real && on ? Math.max(0, 1 - Math.abs(a.t - 0.85) * 5) : 0;
    mats.rim.emissiveIntensity = (hoop.route ? 0.25 : 0.04) + a.hl * 1.1 + flash * 2 + ignite;
    mats.glow.opacity = a.hl * (0.38 + 0.12 * Math.sin(t * 6)) + flash * 0.8 + ignite * 0.5;
    if (glow.current) {
      glow.current.visible = mats.glow.opacity > 0.01;
      const k = 1 + flash * 0.9;
      glow.current.scale.set(k, k, 1);
    }

    // tabellone che dice "no" (EXTRA)
    if (head.current) {
      const age = fx.shakeId === hoop.id ? t - fx.shakeAt : 99;
      head.current.rotation.y = age < 0.8 && !reduced ? Math.sin(age * 20) * 0.22 * Math.exp(-age * 4.5) : 0;
    }

    // contatto col ferro
    if (rimGroup.current) {
      rimGroup.current.rotation.x = swishAge < 0.6 ? Math.sin(swishAge * 30) * 0.07 * Math.exp(-swishAge * 8) : 0;
    }

    // retina: swish procedurale
    const animating = swishAge < 1.4;
    if (animating || a.netDirty) {
      a.netDirty = animating;
      const pos = netGeo.attributes.position as BufferAttribute;
      const arr = pos.array as Float32Array;
      const decay = animating ? Math.exp(-swishAge * 3.2) : 0;
      for (let i = 0; i < arr.length; i += 3) {
        const bx = netBase[i];
        const by = netBase[i + 1];
        const bz = netBase[i + 2];
        const k = -by / NET_HEIGHT; // 0 in alto, 1 in fondo
        const d = (k - swishAge * 4) * 3.5;
        const bulge = 1 + (animating ? 0.4 * Math.exp(-d * d) : 0);
        const radial = k < 0.05 ? 1 : bulge;
        arr[i] = bx * radial + Math.sin(swishAge * 15) * 0.05 * decay * k;
        arr[i + 1] = by * (1 + Math.sin(swishAge * 19) * 0.35 * decay * k);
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
        <Stand real={real} rimY={rimY} />
        <group ref={head}>
          {/* tabellone */}
          <mesh geometry={BOX} material={real ? MAT.boardBack : MAT.orange} position={[0, boardY, -0.41]} scale={[bw + 0.04, bh + 0.04, 0.05]} castShadow />
          <mesh geometry={PLANE} material={real ? board.real : board.portable} position={[0, boardY, -0.38]} scale={[bw, bh, 1]} />
          {/* attacco e ferro */}
          <mesh geometry={BOX} material={mats.rim} position={[0, rimY - 0.02, -0.305]} scale={[0.16, 0.08, 0.15]} />
          <group ref={rimGroup} position={[0, rimY, 0]}>
            <mesh geometry={RIM_GEO} material={mats.rim} rotation-x={Math.PI / 2} />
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
