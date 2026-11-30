// Giocatore in prima persona: camera, rotazione a 90°, mani e palla, input
// (drag della palla / swipe), tiro deterministico e volo di camera nella retina.
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  CubicBezierCurve3, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, SphereGeometry, Vector3,
} from "three";
import { PLAYER_EYE, VIEWS } from "../config/hoops";
import { courtActions, courtStore } from "../state/store";
import { applyHand, BALL_RADIUS, createHandKit, easeInOut, lerpPose, makePose, POSES, RELEASE_TIME, shotPose } from "./hands";
import { fovForAspect, pitchForAspect, rimWorld, yawForView } from "./layout";
import {
  ROTATE_DURATION, ROTATE_DURATION_REDUCED, SCORE_HOLD, TRANSITION_DURATION,
  TRANSITION_DURATION_REDUCED, triggerSwish,
} from "./runtime";
import { ballTexture } from "./textures";

const EYE = new Vector3(...PLAYER_EYE);
const DOTS = 22;
/** raggio della palla in volo (cresce subito dopo il rilascio) */
const FLY_RADIUS = 0.13;

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _look = new Vector3();
const _m = new Matrix4();

/** Arco parametrico dalla mano al ferro: entra sempre. */
function arcPoint(from: Vector3, to: Vector3, apex: number, u: number, out: Vector3) {
  out.lerpVectors(from, to, u);
  out.y += apex * 4 * u * (1 - u);
  return out;
}
const apexFor = (from: Vector3, to: Vector3) => MathUtils.clamp(from.distanceTo(to) * 0.17, 0.9, 2.1);

type Gesture = {
  id: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  onBall: boolean;
  lower: boolean;
  touch: boolean;
  mode: "undecided" | "aim" | "swipe";
};

export function PlayerRig() {
  const camera = useThree(s => s.camera) as PerspectiveCamera;
  const gl = useThree(s => s.gl);
  const size = useThree(s => s.size);

  const kit = useMemo(createHandKit, []);
  const ballRes = useMemo(() => {
    const map = ballTexture();
    return {
      geo: new SphereGeometry(1, 28, 20),
      mat: new MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.18, roughness: 0.7 }),
      dotGeo: new SphereGeometry(1, 8, 6),
      dotMat: new MeshBasicMaterial({ color: "#fff3c4", transparent: true, opacity: 0.85, depthWrite: false }),
    };
  }, []);
  useEffect(() => () => {
    kit.dispose();
    ballRes.geo.dispose();
    ballRes.mat.dispose();
    ballRes.dotGeo.dispose();
    ballRes.dotMat.dispose();
  }, [kit, ballRes]);

  const rig = useRef<Group>(null);
  const handsGroup = useRef<Group>(null);
  const handBall = useRef<Mesh>(null);
  const flyBall = useRef<Mesh>(null);
  const dots = useRef<InstancedMesh>(null);
  const gesture = useRef<Gesture | null>(null);

  // Solo DEV: coordinate schermo per testare tap e drag reali
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const toScreen = (p: Vector3) => {
      p.project(camera);
      const r = gl.domElement.getBoundingClientRect();
      return { x: ((p.x + 1) / 2) * r.width + r.left, y: ((1 - p.y) / 2) * r.height + r.top };
    };
    const w = window as unknown as { __court?: object };
    w.__court = Object.assign(w.__court ?? {}, {
      project(hoopId: string) {
        const r = gl.domElement.getBoundingClientRect();
        const p = new Vector3();
        return rimWorld(hoopId, r.width / r.height, p) ? toScreen(p) : null;
      },
      projectBall: () => (handBall.current ? toScreen(handBall.current.getWorldPosition(new Vector3())) : null),
    });
  }, [camera, gl]);

  const sim = useMemo(
    () => ({
      time: 0,
      yaw: yawForView(courtStore.get().viewIndex),
      view: courtStore.get().viewIndex,
      rot: { active: false, from: 0, to: 0, t: 0 },
      pose: makePose(),
      from: makePose(),
      aim: 0,
      dragX: 0,
      dragY: 0,
      pop: 1,
      shot: {
        active: false,
        t: 0,
        released: false,
        scored: false,
        from: new Vector3(),
        rim: new Vector3(),
        apex: 1,
        flight: 0.9,
      },
      scoredFor: 0,
      trans: { active: false, t: 0, finished: false, curve: new CubicBezierCurve3(), lookFrom: new Vector3(), lookTo: new Vector3() },
    }),
    []
  );

  // ── Input: drag della palla (mira) e swipe di rotazione ───
  useEffect(() => {
    const el = gl.domElement;

    const ballScreen = (out: Vector3) => {
      handBall.current!.getWorldPosition(out).project(camera);
      const r = el.getBoundingClientRect();
      return out.set(((out.x + 1) / 2) * r.width + r.left, ((1 - out.y) / 2) * r.height + r.top, 0);
    };

    /** Assistenza mira: canestro più allineato col gesto (spazio schermo). */
    const assist = (g: Gesture): string | null => {
      const dx = g.x - g.x0;
      const dy = g.y - g.y0;
      if (dy > -36 || Math.hypot(dx, dy) < 45) return null;
      const r = el.getBoundingClientRect();
      const origin = ballScreen(_c);
      const ox = origin.x;
      const oy = origin.y;
      const gestureAngle = Math.atan2(dx, -dy);
      let best: string | null = null;
      let bestDiff = MathUtils.degToRad(38);
      for (const h of VIEWS[courtStore.get().viewIndex].hoops) {
        if (!h.route || !rimWorld(h.id, r.width / r.height, _a)) continue;
        _a.project(camera);
        const sx = ((_a.x + 1) / 2) * r.width + r.left;
        const sy = ((1 - _a.y) / 2) * r.height + r.top;
        // il gesto si amplifica: bastano piccoli angoli per scegliere un lato
        const diff = Math.abs(Math.atan2(sx - ox, oy - sy) - gestureAngle);
        if (diff < bestDiff) {
          bestDiff = diff;
          best = h.id;
        }
      }
      return best;
    };

    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      const phase = courtStore.get().phase;
      if (phase !== "ready") return;
      const r = el.getBoundingClientRect();
      const b = ballScreen(_b);
      const onBall = Math.hypot(e.clientX - b.x, e.clientY - b.y) < Math.max(70, r.height * 0.13);
      gesture.current = {
        id: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        x: e.clientX,
        y: e.clientY,
        onBall,
        lower: e.clientY - r.top > r.height * 0.58,
        touch: e.pointerType !== "mouse",
        mode: "undecided",
      };
    };

    const move = (e: PointerEvent) => {
      const g = gesture.current;
      if (!g || e.pointerId !== g.id) return;
      g.x = e.clientX;
      g.y = e.clientY;
      const dx = g.x - g.x0;
      const dy = g.y - g.y0;
      if (g.mode === "undecided" && Math.hypot(dx, dy) > 12) {
        const upward = -dy > Math.abs(dx) * 0.7;
        if (g.onBall || (g.lower && upward)) {
          courtActions.startAiming();
          if (courtStore.get().phase === "aiming") {
            g.mode = "aim";
            el.setPointerCapture(g.id);
          }
        } else if (g.touch) g.mode = "swipe";
      }
      if (g.mode === "aim" && courtStore.get().phase === "aiming") courtActions.hover(assist(g));
    };

    const up = (e: PointerEvent) => {
      const g = gesture.current;
      if (!g || e.pointerId !== g.id) return;
      gesture.current = null;
      g.x = e.clientX;
      g.y = e.clientY;
      if (g.mode === "aim" && courtStore.get().phase === "aiming") {
        const id = e.type === "pointercancel" ? null : assist(g);
        if (!id || !courtActions.shoot(id)) courtActions.cancelAiming();
      } else if (g.mode === "swipe" && e.type !== "pointercancel") {
        const dx = g.x - g.x0;
        // trascino il mondo: swipe verso sinistra = guardo a destra
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(g.y - g.y0) * 1.2) courtActions.rotate(dx < 0 ? 1 : -1);
      }
    };

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [gl, camera]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const s = courtStore.get();
    const aspect = size.width / size.height;
    const portrait = aspect < 1;
    const reduced = s.reducedMotion;
    sim.time += dt;

    // ── Rotazione ───────────────────────────────────────────
    const rot = sim.rot;
    if (s.viewIndex !== sim.view) {
      sim.view = s.viewIndex;
      if (s.phase === "rotating") {
        rot.active = true;
        rot.t = 0;
        rot.from = sim.yaw;
        // verso coerente con rotateDir: sempre ±90°, anche fra 3 e 0
        rot.to = sim.yaw - s.rotateDir * (Math.PI / 2);
      } else {
        rot.active = false;
        sim.yaw = yawForView(s.viewIndex);
      }
    }
    if (rot.active) {
      rot.t += dt / (reduced ? ROTATE_DURATION_REDUCED : ROTATE_DURATION);
      const u = Math.min(1, rot.t);
      // smootherstep: partenza e arrivo morbidi, nessun overshoot
      sim.yaw = rot.from + (rot.to - rot.from) * u * u * u * (u * (u * 6 - 15) + 10);
      if (u >= 1) {
        rot.active = false;
        sim.yaw = yawForView(s.viewIndex);
        courtActions.rotationDone();
      }
    }

    // ── Camera ──────────────────────────────────────────────
    const baseFov = fovForAspect(aspect);
    let fov = baseFov;
    const sway = reduced ? 0 : 1;
    camera.rotation.order = "YXZ";
    camera.position.set(EYE.x, EYE.y + Math.sin(sim.time * 1.6) * 0.006 * sway, EYE.z);
    camera.rotation.set(
      pitchForAspect(aspect) + Math.sin(sim.time * 1.6 + 1) * 0.0018 * sway,
      sim.yaw + Math.sin(sim.time * 0.55) * 0.0025 * sway,
      0
    );

    // ── Avvio del tiro (da tap, drag o tastiera) ────────────
    const shot = sim.shot;
    if (s.phase === "shooting" && !shot.active && s.targetHoopId) {
      if (rimWorld(s.targetHoopId, aspect, shot.rim)) {
        shot.active = true;
        shot.t = 0;
        shot.released = false;
        shot.scored = false;
        sim.scoredFor = 0;
        lerpPose(sim.pose, sim.pose, 1, sim.from);
      }
    }
    // reset dopo annullamenti / nuova partita
    if (shot.active && (s.phase === "ready" || s.phase === "loading" || s.phase === "rotating")) {
      shot.active = false;
      sim.trans.active = false;
      sim.pop = 0;
      if (flyBall.current) flyBall.current.visible = false;
    }

    // ── Posa di mani e palla ────────────────────────────────
    const pose = sim.pose;
    const aiming = s.phase === "aiming";
    sim.aim = MathUtils.damp(sim.aim, aiming ? 1 : 0, 12, dt);
    const g = gesture.current;
    const tx = aiming && g ? MathUtils.clamp(((g.x - g.x0) / size.width) * 0.3, -0.07, 0.07) : 0;
    const ty = aiming && g ? MathUtils.clamp((-(g.y - g.y0) / size.height) * 0.3, -0.06, 0.08) : 0;
    sim.dragX = MathUtils.damp(sim.dragX, tx, 18, dt);
    sim.dragY = MathUtils.damp(sim.dragY, ty, 18, dt);

    if (shot.active) {
      shot.t += dt;
      shotPose(shot.t, sim.from, pose);
    } else {
      lerpPose(POSES.rest, POSES.dip, sim.aim * 0.45, pose);
    }

    const rigG = rig.current!;
    rigG.position.copy(camera.position);
    rigG.quaternion.copy(camera.quaternion);

    const hg = handsGroup.current!;
    const breathe = shot.active ? 0 : Math.sin(sim.time * 2.1) * 0.006;
    // portrait: mani più piccole e più in basso
    const rigScale = portrait ? 0.78 : 1;
    const lower = portrait ? -0.17 : -0.045;
    hg.scale.set(rigScale, rigScale, 1);
    // dopo il follow-through le braccia scendono fuori campo
    const retreat = shot.active ? easeInOut(MathUtils.clamp((shot.t - 1.05) / 0.4, 0, 1)) : 0;
    hg.position.set(shot.active ? 0 : sim.dragX, lower + breathe + (shot.active ? 0 : sim.dragY) - retreat * 0.45, portrait ? 0 : -0.16);
    hg.visible = s.phase !== "transition" && s.phase !== "done" && retreat < 0.99;

    applyHand(kit.right, pose.r);
    applyHand(kit.left, pose.l);

    // palla in mano (con piccolo squash nel caricamento)
    const hb = handBall.current!;
    sim.pop = Math.min(1, sim.pop + dt / 0.3);
    const popScale = sim.pop < 1 ? 1 + 2.4 * Math.pow(sim.pop - 1, 3) + 1.4 * Math.pow(sim.pop - 1, 2) : 1;
    const squash = shot.active && shot.t < 0.3 ? Math.sin((shot.t / 0.3) * Math.PI) * 0.07 : sim.aim * 0.03;
    hb.position.copy(pose.ball);
    hb.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6).multiplyScalar(BALL_RADIUS * popScale);
    hb.visible = !shot.released || !shot.active;

    // ── Volo della palla ────────────────────────────────────
    const fb = flyBall.current!;
    if (shot.active) {
      if (!shot.released && shot.t >= RELEASE_TIME) {
        shot.released = true;
        rigG.updateMatrixWorld(true);
        hb.getWorldPosition(shot.from);
        hb.visible = false;
        shot.apex = apexFor(shot.from, shot.rim);
        shot.flight = MathUtils.clamp(0.62 + shot.from.distanceTo(shot.rim) * 0.036, 0.75, 1.1);
        fb.visible = true;
        fb.rotation.set(0, sim.yaw, 0);
      }
      if (shot.released) {
        const ft = shot.t - RELEASE_TIME;
        const u = ft / shot.flight;
        if (u < 1) {
          _b.copy(shot.rim).setY(shot.rim.y + 0.06);
          arcPoint(shot.from, _b, shot.apex, u, fb.position);
          fb.rotateX(dt * 11); // backspin
          fb.scale.setScalar(MathUtils.lerp(BALL_RADIUS, FLY_RADIUS, Math.min(1, u * 4)));
        } else {
          // attraversa la retina (frenata), poi cade e rimbalza
          const after = ft - shot.flight;
          let y: number;
          if (after < 0.28) y = shot.rim.y + 0.06 - (after / 0.28) * 0.62;
          else {
            const tf = after - 0.28;
            y = shot.rim.y - 0.56 - 2.2 * tf - 4.9 * tf * tf;
            if (y < FLY_RADIUS) y = FLY_RADIUS + Math.abs(Math.sin(tf * 5)) * 0.35 * Math.exp(-tf);
          }
          fb.position.set(shot.rim.x, y, shot.rim.z);
          fb.rotateX(dt * 4);
          if (!shot.scored) {
            shot.scored = true;
            if (s.targetHoopId) triggerSwish(s.targetHoopId);
          }
          if (after >= 0.14 && courtStore.get().phase === "shooting") courtActions.scored();
        }
      }
    }

    // ── Dopo il canestro: highlight, poi volo nella retina ──
    const phase = courtStore.get().phase;
    if (phase === "scored") {
      sim.scoredFor += dt;
      if (sim.scoredFor >= SCORE_HOLD) courtActions.startTransition();
    }

    const trans = sim.trans;
    if (phase === "transition" || phase === "done") {
      if (!trans.active) {
        trans.active = true;
        trans.finished = false;
        trans.t = 0;
        const rim = shot.rim;
        // direzione orizzontale giocatore → canestro
        _a.set(rim.x, 0, rim.z).normalize();
        trans.curve.v0.copy(camera.position);
        trans.curve.v1.copy(camera.position).lerp(rim, 0.45).setY(rim.y + 0.7);
        trans.curve.v2.copy(rim).addScaledVector(_a, -0.12).setY(rim.y + 1.05);
        trans.curve.v3.copy(rim).addScaledVector(_a, 0.02).setY(rim.y - 0.3);
        camera.getWorldDirection(_b);
        trans.lookFrom.copy(camera.position).addScaledVector(_b, rim.distanceTo(camera.position));
        trans.lookTo.copy(rim).addScaledVector(_a, 0.2).setY(rim.y - 2.2);
      }
      const dur = reduced ? TRANSITION_DURATION_REDUCED : TRANSITION_DURATION;
      trans.t += dt;
      const u = Math.min(1, trans.t / dur);
      if (!reduced) {
        // accelera verso il canestro
        // arriva a fine curva all'85%: il passaggio nel ferro (~1 s) avviene prima che l'iride si chiuda
        const k = easeInOut(Math.min(1, u / 0.85));
        trans.curve.getPoint(k, camera.position);
        // prima inquadra il ferro, poi guarda giù attraverso la retina
        if (k < 0.55) _look.lerpVectors(trans.lookFrom, shot.rim, easeInOut(k / 0.55));
        else _look.lerpVectors(shot.rim, trans.lookTo, easeInOut((k - 0.55) / 0.45));
        _m.lookAt(camera.position, _look, camera.up);
        camera.quaternion.setFromRotationMatrix(_m);
        fov = baseFov + 18 * u * u;
        fb.visible = u < 0.35;
      }
      if (u >= 1 && !trans.finished) {
        trans.finished = true;
        courtActions.finish();
      }
    } else {
      trans.active = false;
    }

    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // ── Traiettoria guida durante la mira ───────────────────
    const d = dots.current!;
    const hovered = s.hoveredHoopId;
    d.visible = s.phase === "aiming" && !!hovered && rimWorld(hovered, aspect, _c);
    if (d.visible) {
      rigG.updateMatrixWorld(true);
      hb.getWorldPosition(_a);
      const apex = apexFor(_a, _c);
      for (let i = 0; i < DOTS; i++) {
        const u = 0.07 + ((i + ((sim.time * 2.2) % 1)) / DOTS) * 0.9;
        arcPoint(_a, _c, apex, u, _b);
        const r = 0.012 + 0.03 * u;
        _m.makeScale(r, r, r).setPosition(_b);
        d.setMatrixAt(i, _m);
      }
      d.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <group ref={rig}>
        <group ref={handsGroup}>
          <primitive object={kit.right.hand} />
          <primitive object={kit.right.arm} />
          <primitive object={kit.left.hand} />
          <primitive object={kit.left.arm} />
          <mesh ref={handBall} geometry={ballRes.geo} material={ballRes.mat} scale={BALL_RADIUS} />
        </group>
      </group>
      <mesh ref={flyBall} geometry={ballRes.geo} material={ballRes.mat} visible={false} castShadow />
      <instancedMesh ref={dots} args={[ballRes.dotGeo, ballRes.dotMat, DOTS]} frustumCulled={false} visible={false} />
    </>
  );
}
