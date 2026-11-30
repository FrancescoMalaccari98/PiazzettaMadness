// Insegna 3D sopra ogni tabellone. Owner: design-ux.
// Texture disegnata su canvas (font locale), una draw call per insegna.
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { HoopConfig } from "../../config/hoops";
import { courtStore } from "../../state/store";
import { COLORS, FONTS, HOOP_LABEL_SIZE } from "../theme";

type LabelState = "idle" | "hover" | "target" | "inactive";

const { width: W, height: H } = HOOP_LABEL_SIZE;
const PX = 680;
const PY = Math.round((PX * H) / W);

const plane = new THREE.PlaneGeometry(W, H);
const glowPlane = new THREE.PlaneGeometry(W * 1.5, H * 2);
const dot = new THREE.CircleGeometry(0.085, 20);
const dotRim = new THREE.CircleGeometry(0.125, 20);
const noRaycast = () => null;

const cache = new Map<string, THREE.CanvasTexture>();

function draw(ctx: CanvasRenderingContext2D, hoop: HoopConfig, state: LabelState) {
  const off = 14; // ombra piena "adesivo", come nel sito
  const x = 8;
  const y = 8;
  const w = PX - off - 16;
  const h = PY - off - 16;
  const inactive = state === "inactive";
  const lit = state === "target";
  ctx.clearRect(0, 0, PX, PY);

  const box = (dx: number, dy: number) => {
    ctx.beginPath();
    ctx.roundRect(x + dx, y + dy, w, h, 26);
  };

  box(off, off);
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fill();

  box(0, 0);
  ctx.fillStyle = lit ? COLORS.orange : inactive ? "rgba(30,30,30,0.86)" : COLORS.bg;
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.setLineDash(inactive ? [34, 22] : []);
  ctx.strokeStyle = inactive ? COLORS.inkDim : state === "idle" ? COLORS.orange : COLORS.yellow;
  ctx.stroke();
  ctx.setLineDash([]);

  const cx = x + w / 2;
  const fit = (text: string, size: number, maxW: number) => {
    ctx.font = `${size}px ${FONTS.display}`;
    const real = ctx.measureText(text).width;
    if (real > maxW) ctx.font = `${Math.floor((size * maxW) / real)}px ${FONTS.display}`;
  };
  // Centra sull'ingombro reale dei glifi, non sulla baseline del font.
  const write = (text: string, cy: number) => {
    const m = ctx.measureText(text);
    ctx.fillText(text, cx, cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  };

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = lit ? COLORS.bg : inactive ? COLORS.inkDim : state === "hover" ? COLORS.yellow : COLORS.ink;
  const label = hoop.label;
  if (inactive) {
    fit(label, 112, w - 70);
    write(label, y + h * 0.37);
    const soon = hoop.comingSoonText ?? "PRESTO";
    fit(soon, 64, w - 70);
    write(soon, y + h * 0.76);
  } else {
    fit(label, 176, w - 64);
    write(label, y + h / 2);
  }
}

function labelTexture(hoop: HoopConfig, state: LabelState) {
  const key = `${hoop.label}|${state}`;
  let tex = cache.get(key);
  if (tex) return tex;
  const canvas = document.createElement("canvas");
  canvas.width = PX;
  canvas.height = PY;
  const ctx = canvas.getContext("2d")!;
  draw(ctx, hoop, state);
  tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cache.set(key, tex);
  // Il font del sito può non essere ancora pronto al primo disegno.
  const t = tex;
  document.fonts?.load(`100px Basketball`).then(() => {
    draw(ctx, hoop, state);
    t.needsUpdate = true;
  });
  return tex;
}

let glowTex: THREE.CanvasTexture | null = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,0.9)");
  g.addColorStop(0.55, "rgba(255,255,255,0.35)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

export function HoopLabel({ hoop, state, visibility }: { hoop: HoopConfig; state: LabelState; visibility: number }) {
  const shown: LabelState = hoop.route ? state : "inactive";
  const root = useRef<THREE.Group>(null);
  const panel = useRef<THREE.MeshBasicMaterial>(null);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const live = useRef<THREE.Group>(null);
  const anim = useRef({ v: 0, e: 0 }); // comparsa, enfasi
  const texture = labelTexture(hoop, shown);

  useEffect(() => {
    if (panel.current) panel.current.needsUpdate = true;
  }, [texture]);

  useFrame(({ clock }, delta) => {
    const g = root.current;
    if (!g) return;
    const reduced = courtStore.get().reducedMotion;
    const dt = Math.min(delta, 0.05);
    const a = anim.current;
    a.v = THREE.MathUtils.damp(a.v, THREE.MathUtils.clamp(visibility, 0, 1), 9, dt);
    const emphasis = shown === "target" ? 1.5 : shown === "hover" ? 1 : 0;
    a.e = THREE.MathUtils.damp(a.e, emphasis, 14, dt);

    g.visible = a.v > 0.01;
    if (!g.visible) return;
    const grow = reduced ? 1 : 0.7 + 0.3 * a.v;
    g.scale.setScalar(grow * (reduced ? 1 : 1 + 0.08 * a.e));
    g.position.y = reduced ? 0 : (1 - a.v) * 0.35;
    if (panel.current) panel.current.opacity = a.v;
    if (glow.current) glow.current.opacity = a.v * Math.min(a.e, 1.2) * 0.55;
    if (live.current) {
      // 1 lampeggio al secondo: ben sotto la soglia di 3/s.
      const pulse = reduced ? 1 : 0.5 + 0.5 * Math.cos(clock.elapsedTime * Math.PI * 2);
      live.current.scale.setScalar(a.v * (0.8 + 0.2 * pulse));
    }
  });

  return (
    <group ref={root} visible={false}>
      <mesh geometry={glowPlane} position-z={-0.03} raycast={noRaycast} renderOrder={1}>
        <meshBasicMaterial
          ref={glow}
          map={glowTexture()}
          color={COLORS.orange}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
          fog={false}
        />
      </mesh>
      <mesh geometry={plane} renderOrder={2}>
        <meshBasicMaterial ref={panel} map={texture} transparent alphaTest={0.02} toneMapped={false} fog={false} />
      </mesh>
      {hoop.live && (
        <group ref={live} position={[W / 2 - 0.07, H / 2 - 0.05, 0.02]}>
          <mesh geometry={dotRim} raycast={noRaycast} renderOrder={3}>
            <meshBasicMaterial color={COLORS.bg} transparent toneMapped={false} fog={false} />
          </mesh>
          <mesh geometry={dot} position-z={0.005} raycast={noRaycast} renderOrder={4}>
            <meshBasicMaterial color={COLORS.live} transparent toneMapped={false} fog={false} />
          </mesh>
        </group>
      )}
    </group>
  );
}
