// La Piazzetta Verde di notte, ricostruita in stile cartoon. Owner: 3d-environment-artist.
// Riferimento principale: public/assets/campetto.webp (vedi RESEARCH_PIAZZETTA.md).
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DirectionalLight, DoubleSide,
  MeshBasicMaterial, PointsMaterial, type Texture,
} from "three";
import type { QualityLevel } from "../state/store";
import { PALETTE, toon } from "./palette";
import { People } from "./People";
import { Sky } from "./Sky";
import { Trees } from "./Trees";
import {
  bannerGeometry, emissiveGeometry, fenceNetGeometry, LIGHT_POLES, propsGeometry,
  STREET_LAMPS, townGeometry, UMBRELLAS,
} from "./scenery";
import { bannerAtlas, courtTexture, FLOOR_D, FLOOR_W, glowTexture, GROUND_SIZE, groundTexture, netTexture } from "./textures";

/** Crea una risorsa GPU e la libera allo smontaggio. */
function useDisposable<T extends { dispose(): void }>(make: () => T, deps: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(make, deps);
  useEffect(() => () => value.dispose(), [value]);
  return value;
}

const emissiveMaterial = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });

function Floor({ quality }: { quality: QualityLevel }) {
  const courtSize = quality === "low" ? 1024 : 2048;
  // dipende dalla dimensione: il passaggio high → medium non la ridisegna
  const court = useDisposable<Texture>(() => courtTexture(courtSize), [courtSize]);
  const ground = useDisposable<Texture>(groundTexture, []);
  const shadows = quality !== "low";
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.03}>
        <circleGeometry args={[180, 40]} />
        <meshBasicMaterial color="#0c1620" toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.015} receiveShadow={shadows}>
        <planeGeometry args={[GROUND_SIZE, GROUND_SIZE]} />
        <meshLambertMaterial map={ground} toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} receiveShadow={shadows}>
        <planeGeometry args={[FLOOR_W, FLOOR_D]} />
        <meshLambertMaterial map={court} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Scenery({ low, shadows }: { low: boolean; shadows: boolean }) {
  const props = useDisposable(() => propsGeometry(low), [low]);
  const emissive = useDisposable(() => emissiveGeometry(low), [low]);
  const townSolid = useMemo(() => townGeometry(low), [low]);
  useEffect(() => () => {
    townSolid.solid.dispose();
    townSolid.windows.dispose();
  }, [townSolid]);
  const net = useDisposable(fenceNetGeometry, []);
  const netMap = useDisposable<Texture>(netTexture, []);
  const banners = useDisposable(bannerGeometry, []);
  const atlas = useDisposable<Texture>(bannerAtlas, []);
  const solid = toon("#ffffff", { vertexColors: true, side: DoubleSide, emissive: "#0a0d16" });

  return (
    <group>
      <mesh geometry={props} material={solid} castShadow={shadows} receiveShadow={shadows} />
      <mesh geometry={emissive} material={emissiveMaterial} />
      <mesh geometry={townSolid.solid} material={solid} />
      <mesh geometry={townSolid.windows} material={emissiveMaterial} />
      <mesh geometry={net}>
        <meshBasicMaterial map={netMap} transparent opacity={0.5} side={DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh geometry={banners}>
        {/* leggermente attenuati: i teli sono illuminati, non retroilluminati */}
        <meshBasicMaterial map={atlas} color="#c9c4bd" toneMapped={false} />
      </mesh>
    </group>
  );
}

type Glow = { at: [number, number, number][]; size: number; color: string; opacity: number };

const GLOWS: Glow[] = [
  { at: LIGHT_POLES.map(([x, y, z]) => [x, y, z - Math.sign(z) * 0.55]), size: 5.5, color: "#fff0c0", opacity: 0.85 },
  { at: STREET_LAMPS.map(([x, y, z]) => [x, y, z]), size: 2.6, color: "#ffb866", opacity: 0.7 },
  { at: [...UMBRELLAS.map(([x, z]): [number, number, number] => [x, 2.2, z]), [22.2, 1.8, 6.5]], size: 3.2, color: "#ff9d3d", opacity: 0.28 },
  { at: [[-110, 120, 258]], size: 55, color: "#9fb4e8", opacity: 0.5 },
];

/** Aloni dei fari: un draw call per gruppo, niente post-processing. */
function Glows() {
  const map = useDisposable<Texture>(glowTexture, []);
  const sets = useMemo(
    () => GLOWS.map(g => {
      const geo = new BufferGeometry();
      geo.setAttribute("position", new BufferAttribute(new Float32Array(g.at.flat()), 3));
      const mat = new PointsMaterial({
        map, color: g.color, size: g.size, opacity: g.opacity, transparent: true,
        depthWrite: false, blending: AdditiveBlending, fog: false, toneMapped: false,
      });
      return { geo, mat };
    }),
    [map],
  );
  useEffect(() => () => sets.forEach(s => {
    s.geo.dispose();
    s.mat.dispose();
  }), [sets]);
  return <>{sets.map((s, i) => <points key={i} geometry={s.geo} material={s.mat} />)}</>;
}

function Lights({ quality }: { quality: QualityLevel }) {
  const key = useRef<DirectionalLight>(null);
  const shadows = quality !== "low";
  const mapSize = quality === "high" ? 2048 : 1024;
  useLayoutEffect(() => {
    const l = key.current!;
    const cam = l.shadow.camera;
    cam.left = -24;
    cam.right = 24;
    cam.top = 20;
    cam.bottom = -20;
    cam.near = 5;
    cam.far = 70;
    cam.updateProjectionMatrix();
    l.shadow.map?.dispose();
    l.shadow.map = null;
  }, [mapSize]);
  return (
    <>
      <hemisphereLight args={["#8fa8e8", "#5a4232", 1.35]} />
      {/* fari principali (caldi) */}
      <directionalLight
        ref={key}
        position={[10, 24, 13]}
        intensity={1.9}
        color="#ffe7bd"
        castShadow={shadows}
        shadow-mapSize={[mapSize, mapSize]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.05}
        shadow-radius={3}
      />
      {/* controluce dal lato opposto, appena freddo */}
      <directionalLight position={[-14, 16, -12]} intensity={0.8} color="#cfe0ff" />
    </>
  );
}

export function PiazzettaVerde({ quality }: { quality: QualityLevel }) {
  const low = quality === "low";
  const shadows = !low;
  return (
    <group name="piazzetta-env">
      <color attach="background" args={[PALETTE.fog]} />
      <fog attach="fog" args={[PALETTE.fog, 26, 95]} />
      <Sky stars={low ? 180 : 450} />
      <Lights quality={quality} />
      <Floor quality={quality} />
      <Scenery low={low} shadows={shadows} />
      <Trees low={low} shadows={quality === "high"} />
      <People quality={quality} />
      <Glows />
    </group>
  );
}
