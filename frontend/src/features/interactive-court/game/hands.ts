// Mani e avambracci cartoon procedurali + pose a keyframe (spazio camera).
// Convenzione mano: dita verso +Y, palmo verso +Z; mano destra = pollice a +X.
import {
  BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, MathUtils, Matrix4, Mesh, MeshStandardMaterial,
  Quaternion, SphereGeometry, TorusGeometry, Vector3,
} from "three";
import { BRAND_ORANGE } from "./textures";

export const BALL_RADIUS = 0.1;

/** Parallelepipedo smussato (palmo): i vertici esterni vengono arrotondati di raggio r. */
function roundedBox(w: number, h: number, d: number, r: number) {
  const g = new BoxGeometry(w, h, d, 10, 10, 6);
  const pos = g.attributes.position;
  const p = new Vector3();
  const c = new Vector3();
  const inner = new Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  const outer = inner.clone().negate();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    c.copy(p).clamp(outer, inner);
    p.sub(c).normalize().multiplyScalar(r).add(c);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}

// ── Modello ─────────────────────────────────────────────────
export type HandModel = {
  hand: Group;
  /** articolazioni: [dito][falange] */
  joints: Group[][];
  thumb: Group[];
  arm: Group;
  armSkin: Mesh;
  band: Group;
  sleeve: Group;
};

export function createHandKit() {
  const skin = new MeshStandardMaterial({ color: "#dc9a70", roughness: 0.62, emissive: "#3b1c0e", emissiveIntensity: 0.55 });
  const nail = new MeshStandardMaterial({ color: "#efbfa4", roughness: 0.35, emissive: "#3b1c0e", emissiveIntensity: 0.4 });
  const jersey = new MeshStandardMaterial({ color: BRAND_ORANGE, roughness: 0.8, emissive: "#4a1c06", emissiveIntensity: 0.6 });
  const white = new MeshStandardMaterial({ color: "#f5f3ee", roughness: 0.85, emissive: "#333333", emissiveIntensity: 0.4 });

  const geos: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(g: T) => (geos.push(g), g);
  const palmGeo = keep(roundedBox(0.086, 0.092, 0.036, 0.017));
  const ball = keep(new SphereGeometry(1, 14, 10));
  const wristGeo = keep(new CapsuleGeometry(0.029, 0.03, 6, 14));
  const foreGeo = keep(new CylinderGeometry(0.029, 0.047, 1, 18, 1, true));
  const bandGeo = keep(new CylinderGeometry(0.034, 0.0355, 0.04, 20));
  const stripeGeo = keep(new TorusGeometry(0.035, 0.0035, 8, 24));
  const sleeveGeo = keep(new CylinderGeometry(0.049, 0.056, 0.13, 20));
  const capsules = new Map<string, CapsuleGeometry>();
  const capsule = (r: number, len: number) => {
    const k = `${r}_${len}`;
    let g = capsules.get(k);
    if (!g) capsules.set(k, (g = keep(new CapsuleGeometry(r, len, 5, 10))));
    return g;
  };

  const mesh = (geo: Mesh["geometry"], mat: MeshStandardMaterial, parent: Group, x = 0, y = 0, z = 0) => {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    m.frustumCulled = false;
    parent.add(m);
    return m;
  };

  /** catena di falangi arrotondate */
  const chain = (parent: Group, lens: number[], r: number) => {
    const joints: Group[] = [];
    let p = parent;
    lens.forEach((len, i) => {
      const j = new Group();
      if (i) j.position.y = lens[i - 1];
      p.add(j);
      const rr = r * (1 - i * 0.1);
      mesh(capsule(rr, len), skin, j, 0, len / 2, 0);
      mesh(ball, skin, j).scale.setScalar(rr * 1.08); // nocca
      if (i === lens.length - 1) mesh(ball, nail, j, 0, len * 0.85, -rr * 0.72).scale.set(rr * 0.65, rr * 0.9, rr * 0.4);
      joints.push(j);
      p = j;
    });
    return joints;
  };

  function build(side: 1 | -1): HandModel {
    const hand = new Group();
    mesh(palmGeo, skin, hand);
    // cuscinetti del palmo
    mesh(ball, skin, hand, side * 0.022, -0.017, 0.008).scale.set(0.024, 0.032, 0.018);
    mesh(ball, skin, hand, -side * 0.024, -0.024, 0.006).scale.set(0.019, 0.026, 0.016);
    mesh(wristGeo, skin, hand, 0, -0.052, 0).scale.set(1.18, 1, 0.78);

    // indice, medio, anulare, mignolo
    const spec: [number, number, number[]][] = [
      [0.031, 0.042, [0.031, 0.024, 0.019]],
      [0.0105, 0.045, [0.034, 0.027, 0.02]],
      [-0.0105, 0.043, [0.032, 0.025, 0.019]],
      [-0.03, 0.036, [0.025, 0.019, 0.017]],
    ];
    const joints = spec.map(([x, y, lens], i) => {
      const base = new Group();
      base.position.set(side * x, y, 0);
      base.rotation.z = -side * (1.2 - i) * 0.075; // leggero ventaglio
      hand.add(base);
      return chain(base, lens, i === 3 ? 0.0098 : 0.011);
    });

    const thumbBase = new Group();
    thumbBase.position.set(side * 0.036, -0.026, 0.008);
    thumbBase.rotation.set(0.25, side * -0.35, -side * 0.85);
    hand.add(thumbBase);
    const thumb = chain(thumbBase, [0.04, 0.028], 0.0138);

    const arm = new Group();
    const armSkin = mesh(foreGeo, skin, arm);
    const band = new Group();
    mesh(bandGeo, jersey, band);
    mesh(stripeGeo, white, band).rotation.x = Math.PI / 2;
    arm.add(band);
    const sleeve = new Group();
    mesh(sleeveGeo, jersey, sleeve);
    mesh(stripeGeo, white, sleeve, 0, 0.062, 0).rotation.x = Math.PI / 2;
    sleeve.children[1].scale.setScalar(1.45);
    arm.add(sleeve);

    return { hand, joints, thumb, arm, armSkin, band, sleeve };
  }

  return {
    right: build(1),
    left: build(-1),
    dispose() {
      geos.forEach(g => g.dispose());
      [skin, nail, jersey, white].forEach(m => m.dispose());
    },
  };
}

const UP = new Vector3(0, 1, 0);
const _wrist = new Vector3();
const _dir = new Vector3();

/** Applica la posa alla mano e ricollega l'avambraccio al gomito. */
export function applyHand(m: HandModel, pose: HandPose) {
  m.hand.position.copy(pose.p);
  m.hand.quaternion.copy(pose.q);
  m.joints.forEach((finger, i) => {
    const c = pose.curl * (1 + i * 0.06);
    finger[0].rotation.x = c * 0.75;
    finger[1].rotation.x = c * 0.8;
    finger[2].rotation.x = c * 0.55;
  });
  m.thumb[0].rotation.x = pose.curl * 0.35;
  m.thumb[1].rotation.x = pose.curl * 0.55;

  _wrist.set(0, -0.058, 0).applyQuaternion(pose.q).add(pose.p);
  _dir.subVectors(_wrist, pose.elbow);
  const len = Math.max(0.05, _dir.length());
  m.arm.position.copy(pose.elbow).addScaledVector(_dir, 0.5);
  m.arm.quaternion.setFromUnitVectors(UP, _dir.divideScalar(len));
  m.armSkin.scale.y = len;
  m.band.position.y = len / 2 - 0.035;
  m.sleeve.position.y = -len / 2 + 0.05;
}

// ── Pose ────────────────────────────────────────────────────
export type HandPose = { p: Vector3; q: Quaternion; curl: number; elbow: Vector3 };
export type Pose = { ball: Vector3; r: HandPose; l: HandPose };

type V3 = [number, number, number];
const v = (a: V3) => new Vector3(...a);

function orient(fingers: Vector3, palm: Vector3) {
  const z = palm.clone().normalize();
  const y = fingers.clone().addScaledVector(z, -fingers.dot(z)).normalize();
  const x = new Vector3().crossVectors(y, z);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}

const free = (p: V3, fingers: V3, palm: V3, curl: number, elbow: V3): HandPose => ({
  p: v(p), q: orient(v(fingers), v(palm)), curl, elbow: v(elbow),
});

/** Mano appoggiata sulla palla nella direzione `dir` (dal centro palla). */
function holding(ball: V3, dir: V3, fingers: V3, curl: number, elbow: V3): HandPose {
  const d = v(dir).normalize();
  const f = v(fingers);
  f.addScaledVector(d, -f.dot(d)).normalize();
  const p = v(ball).addScaledVector(d, BALL_RADIUS + 0.022).addScaledVector(f, -0.025);
  return { p, q: orient(f, d.clone().negate()), curl, elbow: v(elbow) };
}

function heldPose(ball: V3, drop: number): Pose {
  return {
    ball: v(ball),
    r: holding(ball, [0.82, -0.45, 0.36], [-0.1, 0.55, -0.83], 0.38, [0.34, -0.6 - drop, -0.36]),
    l: holding(ball, [-0.86, -0.4, 0.32], [0.1, 0.55, -0.83], 0.38, [-0.34, -0.6 - drop, -0.36]),
  };
}

const SET: V3 = [0.045, -0.015, -0.64];

export const POSES = {
  rest: heldPose([0, -0.255, -0.66], 0),
  dip: heldPose([0.015, -0.355, -0.62], 0.07),
  set: {
    ball: v(SET),
    r: holding(SET, [0.12, -0.82, 0.56], [0, 0.55, -0.83], 0.28, [0.24, -0.48, -0.56]),
    l: holding(SET, [-0.98, -0.12, 0.15], [0.05, 0.95, -0.3], 0.25, [-0.36, -0.46, -0.54]),
  } satisfies Pose as Pose,
  release: {
    ball: v([0.05, 0.14, -0.86]),
    r: free([0.065, 0.035, -0.82], [0, 0.85, -0.52], [0, -0.5, -0.86], 0.08, [0.22, -0.42, -0.66]),
    l: free([-0.15, -0.02, -0.74], [0.15, 0.93, -0.33], [0.94, -0.15, -0.3], 0.15, [-0.34, -0.46, -0.58]),
  } satisfies Pose as Pose,
  follow: {
    ball: v([0.05, 0.14, -0.86]),
    // "collo di cigno": polso spezzato, dita verso il basso
    r: free([0.07, 0.07, -0.88], [0, -0.55, -0.84], [0, -0.84, 0.55], 0.22, [0.22, -0.36, -0.68]),
    l: free([-0.21, -0.11, -0.7], [0.15, 0.9, -0.4], [0.94, -0.15, -0.3], 0.25, [-0.36, -0.54, -0.54]),
  } satisfies Pose as Pose,
};

export const makePose = (): Pose => ({
  ball: new Vector3(),
  r: { p: new Vector3(), q: new Quaternion(), curl: 0, elbow: new Vector3() },
  l: { p: new Vector3(), q: new Quaternion(), curl: 0, elbow: new Vector3() },
});

function lerpHand(a: HandPose, b: HandPose, t: number, out: HandPose) {
  out.p.lerpVectors(a.p, b.p, t);
  out.q.slerpQuaternions(a.q, b.q, t);
  out.curl = MathUtils.lerp(a.curl, b.curl, t);
  out.elbow.lerpVectors(a.elbow, b.elbow, t);
}

export function lerpPose(a: Pose, b: Pose, t: number, out: Pose) {
  out.ball.lerpVectors(a.ball, b.ball, t);
  lerpHand(a.r, b.r, t, out.r);
  lerpHand(a.l, b.l, t, out.l);
}

export const easeInOut = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

/** Istante (s) in cui la palla lascia la mano. */
export const RELEASE_TIME = 0.56;

const SHOT_KEYS: { t: number; pose: Pose; ease: (x: number) => number }[] = [
  { t: 0, pose: POSES.rest, ease: easeInOut },
  { t: 0.17, pose: POSES.dip, ease: easeInOut }, // caricamento
  { t: 0.44, pose: POSES.set, ease: easeInOut }, // sopra la fronte
  { t: RELEASE_TIME, pose: POSES.release, ease: x => x * x }, // estensione
  { t: 0.72, pose: POSES.follow, ease: easeOut }, // frustata di polso
];

/** Posa del tiro al tempo t; `from` sostituisce il primo keyframe (es. tiro dopo drag). */
export function shotPose(t: number, from: Pose, out: Pose) {
  for (let i = 1; i < SHOT_KEYS.length; i++) {
    const k = SHOT_KEYS[i];
    if (t <= k.t) {
      const prev = SHOT_KEYS[i - 1];
      lerpPose(i === 1 ? from : prev.pose, k.pose, k.ease((t - prev.t) / (k.t - prev.t)), out);
      return;
    }
  }
  lerpPose(POSES.follow, POSES.follow, 1, out);
}
