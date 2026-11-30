import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { STATIONS } from "./stations";

type Pose = { pos: THREE.Vector3; target: THREE.Vector3 };

type Move = {
  from: Pose;
  to: Pose;
  start: number;
  duration: number;
  /** +1 = giro in avanti, -1 = all'indietro */
  dir: 1 | -1;
  kind: "intro" | "move";
  arrived: boolean;
};

const TAU = Math.PI * 2;

const stationPose = (i: number): Pose => ({
  pos: new THREE.Vector3(...STATIONS[i].camera),
  target: new THREE.Vector3(...STATIONS[i].target),
});

/** Posa iniziale della discesa: in alto sopra Porto Potenza Picena, ruotata rispetto all'arrivo. */
export function introStartPose(): Pose {
  const home = stationPose(0).pos;
  const phi = Math.atan2(home.z, home.x) - THREE.MathUtils.degToRad(220);
  return {
    pos: new THREE.Vector3(Math.cos(phi) * 150, 340, Math.sin(phi) * 150),
    target: new THREE.Vector3(0, 0, 0),
  };
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

function toCyl(v: THREE.Vector3) {
  return { rho: Math.hypot(v.x, v.z), phi: Math.atan2(v.z, v.x), y: v.y };
}

/** Interpola la posizione girando attorno al centro del campo, sempre nel verso `dir`. */
function interpolate(m: Move, e: number, out: Pose) {
  const a = toCyl(m.from.pos);
  const b = toCyl(m.to.pos);
  let d = b.phi - a.phi;
  if (m.dir > 0) d = ((d % TAU) + TAU) % TAU;
  else d = -((((-d) % TAU) + TAU) % TAU);
  // Evita giri quasi completi per spostamenti minuscoli (es. riallineamento)
  if (Math.abs(d) > TAU - 0.05) d = d > 0 ? d - TAU : d + TAU;
  const phi = a.phi + d * e;

  let rho: number;
  let y: number;
  if (m.kind === "intro") {
    // Discesa da drone: veloce in quota, lenta vicino a terra
    rho = Math.exp(THREE.MathUtils.lerp(Math.log(Math.max(a.rho, 0.1)), Math.log(Math.max(b.rho, 0.1)), e));
    y = Math.exp(THREE.MathUtils.lerp(Math.log(a.y), Math.log(b.y), e));
  } else {
    rho = THREE.MathUtils.lerp(a.rho, b.rho, e);
    // Piccola risalita a metà spostamento, come un drone che si sposta
    const bump = Math.min(3, 0.6 + Math.abs(d) * 1.2);
    y = THREE.MathUtils.lerp(a.y, b.y, e) + Math.sin(Math.PI * e) * bump;
  }
  out.pos.set(Math.cos(phi) * rho, y, Math.sin(phi) * rho);
  out.target.lerpVectors(m.from.target, m.to.target, e);
}

export function CameraRig({ index, dir, intro, skipIntro, onArrive }: {
  index: number;
  dir: 1 | -1;
  intro: boolean;
  skipIntro: boolean;
  onArrive: (kind: "intro" | "move") => void;
}) {
  const { camera, clock } = useThree();
  const current = useRef<Pose>(intro ? introStartPose() : stationPose(index));
  const move = useRef<Move | null>(null);
  const onArriveRef = useRef(onArrive);
  onArriveRef.current = onArrive;
  const first = useRef(true);
  const swayAmt = useRef(0);

  // Avvio: discesa dal cielo oppure posizionamento diretto sulla tappa
  useEffect(() => {
    if (!first.current) return;
    first.current = false;
    camera.position.copy(current.current.pos);
    camera.lookAt(current.current.target);
    if (intro) {
      move.current = {
        from: introStartPose(),
        to: stationPose(0),
        start: clock.getElapsedTime(),
        duration: 6.2,
        dir: 1,
        kind: "intro",
        arrived: false,
      };
    } else {
      onArriveRef.current("move");
    }
  }, [camera, clock, intro]);

  // "Salta": accorcia la discesa
  useEffect(() => {
    const m = move.current;
    if (!skipIntro || !m || m.kind !== "intro" || m.arrived) return;
    move.current = {
      from: { pos: current.current.pos.clone(), target: current.current.target.clone() },
      to: stationPose(0),
      start: clock.getElapsedTime(),
      duration: 1.1,
      dir: 1,
      kind: "intro",
      arrived: false,
    };
  }, [skipIntro, clock]);

  // Cambio tappa
  const lastIndex = useRef(index);
  useEffect(() => {
    if (lastIndex.current === index) return;
    lastIndex.current = index;
    const from = { pos: current.current.pos.clone(), target: current.current.target.clone() };
    const to = stationPose(index);
    const dist = from.pos.distanceTo(to.pos);
    move.current = {
      from,
      to,
      start: clock.getElapsedTime(),
      duration: 1.5 + Math.min(1, dist / 35) * 0.9,
      dir,
      kind: "move",
      arrived: false,
    };
  }, [index, dir, clock]);

  useFrame(({ clock: c }) => {
    const now = c.getElapsedTime();
    const m = move.current;
    if (m && !m.arrived) {
      const t = Math.min(1, (now - m.start) / m.duration);
      const e = m.kind === "intro" ? easeInOutSine(t) : easeInOutCubic(t);
      interpolate(m, e, current.current);
      if (t >= 1) {
        m.arrived = true;
        onArriveRef.current(m.kind);
      }
    }
    // Leggero ondeggiamento da drone in hovering, che entra e esce in modo morbido
    const swayTarget = m && !m.arrived ? 0 : 1;
    swayAmt.current += (swayTarget - swayAmt.current) * 0.04;
    const sway = swayAmt.current;
    const p = current.current.pos;
    camera.position.set(
      p.x + Math.sin(now * 0.35) * 0.12 * sway,
      p.y + Math.sin(now * 0.5) * 0.06 * sway,
      p.z + Math.cos(now * 0.3) * 0.12 * sway,
    );
    camera.lookAt(current.current.target);
  });

  return null;
}
