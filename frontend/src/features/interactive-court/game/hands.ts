// Mani e avambracci cartoon procedurali + pose a keyframe (spazio camera).
// Convenzione mano: dita verso +Y, palmo verso +Z; mano destra = pollice a +X.
import {
  Bone, BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, Group,
  MathUtils, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, SphereGeometry,
  TorusGeometry, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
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
  hand: SkinnedMesh;
  /** articolazioni: [dito][falange] */
  joints: Bone[][];
  thumb: Bone[];
  arm: Group;
  armSkin: Mesh;
  band: Mesh;
  sleeve: Mesh;
};

export function createHandKit() {
  // un solo materiale a colori per vertice: pelle, unghie, maglia e righe
  const std = (emissive: string, emissiveIntensity: number, roughness: number) =>
    new MeshStandardMaterial({ vertexColors: true, roughness, emissive, emissiveIntensity });
  const skin = std("#3b1c0e", 0.55, 0.6);
  const cloth = std("#4a1c06", 0.45, 0.82);
  const SKIN = new Color("#dc9a70");
  const NAIL = new Color("#efbfa4");
  const JERSEY = new Color(BRAND_ORANGE);
  const WHITE = new Color("#f5f3ee");

  const geos: BufferGeometry[] = [];
  const skeletons: Skeleton[] = [];
  const keep = (g: BufferGeometry) => (geos.push(g), g);

  /** copia trasformata della geometria, con colore (e osso, per lo skinning) */
  const part = (src: BufferGeometry, color: Color, matrix: Matrix4, bone = -1) => {
    const g = src.clone().applyMatrix4(matrix);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) color.toArray(col, i * 3);
    g.setAttribute("color", new BufferAttribute(col, 3));
    if (bone >= 0) {
      const idx = new Uint16Array(n * 4);
      const w = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        idx[i * 4] = bone;
        w[i * 4] = 1;
      }
      g.setAttribute("skinIndex", new BufferAttribute(idx, 4));
      g.setAttribute("skinWeight", new BufferAttribute(w, 4));
    }
    return g;
  };
  const merge = (parts: BufferGeometry[]) => {
    const g = keep(mergeGeometries(parts));
    parts.forEach(x => x.dispose());
    return g;
  };
  const at = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx) =>
    new Matrix4().compose(new Vector3(x, y, z), new Quaternion(), new Vector3(sx, sy, sz));

  const palmGeo = roundedBox(0.086, 0.092, 0.036, 0.017);
  const ball = new SphereGeometry(1, 10, 8);
  const wristGeo = new CapsuleGeometry(0.029, 0.03, 4, 10);
  const foreGeo = new CylinderGeometry(0.029, 0.047, 1, 14, 1, true);
  const bandGeo = new CylinderGeometry(0.034, 0.0355, 0.04, 16);
  const stripeGeo = new TorusGeometry(0.035, 0.0035, 6, 16).rotateX(Math.PI / 2);
  const sleeveGeo = new CylinderGeometry(0.049, 0.056, 0.13, 16);

  const fore = merge([part(foreGeo, SKIN, at(0, 0, 0))]);
  const bandMerged = merge([part(bandGeo, JERSEY, at(0, 0, 0)), part(stripeGeo, WHITE, at(0, 0, 0))]);
  const sleeveMerged = merge([part(sleeveGeo, JERSEY, at(0, 0, 0)), part(stripeGeo, WHITE, at(0, 0.062, 0, 1.45))]);

  function build(side: 1 | -1): HandModel {
    const root = new Bone();
    const bones: Bone[] = [root];
    const nails: { bone: number; local: Matrix4 }[] = [];
    const segs: { bone: number; len: number; r: number }[] = [];

    /** catena di falangi: un osso per articolazione */
    const chain = (parent: Bone, lens: number[], r: number) => {
      const joints: Bone[] = [];
      let p = parent;
      lens.forEach((len, i) => {
        const j = new Bone();
        if (i) j.position.y = lens[i - 1];
        p.add(j);
        const rr = r * (1 - i * 0.1);
        const bone = bones.push(j) - 1;
        segs.push({ bone, len, r: rr });
        if (i === lens.length - 1) nails.push({ bone, local: at(0, len * 0.85, -rr * 0.72, rr * 0.65, rr * 0.9, rr * 0.4) });
        joints.push(j);
        p = j;
      });
      return joints;
    };

    // indice, medio, anulare, mignolo
    const spec: [number, number, number[]][] = [
      [0.031, 0.042, [0.031, 0.024, 0.019]],
      [0.0105, 0.045, [0.034, 0.027, 0.02]],
      [-0.0105, 0.043, [0.032, 0.025, 0.019]],
      [-0.03, 0.036, [0.025, 0.019, 0.017]],
    ];
    const joints = spec.map(([x, y, lens], i) => {
      const base = new Bone();
      base.position.set(side * x, y, 0);
      base.rotation.z = -side * (1.2 - i) * 0.075; // leggero ventaglio
      root.add(base);
      return chain(base, lens, i === 3 ? 0.0098 : 0.011);
    });

    const thumbBase = new Bone();
    thumbBase.position.set(side * 0.036, -0.026, 0.008);
    thumbBase.rotation.set(0.25, side * -0.35, -side * 0.85);
    root.add(thumbBase);
    const thumb = chain(thumbBase, [0.04, 0.028], 0.0138);

    // posa di riposo: tutte le parti in spazio mano, ciascuna legata al suo osso
    root.updateMatrixWorld(true);
    const world = (bone: number, local: Matrix4) => new Matrix4().multiplyMatrices(bones[bone].matrixWorld, local);
    const parts = [
      part(palmGeo, SKIN, at(0, 0, 0), 0),
      part(ball, SKIN, at(side * 0.022, -0.017, 0.008, 0.024, 0.032, 0.018), 0),
      part(ball, SKIN, at(-side * 0.024, -0.024, 0.006, 0.019, 0.026, 0.016), 0),
      part(wristGeo, SKIN, at(0, -0.052, 0, 1.18, 1, 0.78), 0),
    ];
    const capsules: BufferGeometry[] = [];
    for (const { bone, len, r } of segs) {
      const capsule = new CapsuleGeometry(r, len, 3, 8);
      capsules.push(capsule);
      parts.push(part(capsule, SKIN, world(bone, at(0, len / 2, 0)), bone));
      parts.push(part(ball, SKIN, world(bone, at(0, 0, 0, r * 1.08)), bone)); // nocca
    }
    for (const { bone, local } of nails) parts.push(part(ball, NAIL, world(bone, local), bone));
    capsules.forEach(c => c.dispose());

    const hand = new SkinnedMesh(merge(parts), skin);
    hand.frustumCulled = false;
    hand.add(root);
    hand.updateMatrixWorld(true);
    const skeleton = new Skeleton(bones);
    skeletons.push(skeleton);
    hand.bind(skeleton);

    const mesh = (geo: BufferGeometry, mat: MeshStandardMaterial, parent: Group) => {
      const m = new Mesh(geo, mat);
      m.frustumCulled = false;
      parent.add(m);
      return m;
    };
    const arm = new Group();
    const armSkin = mesh(fore, skin, arm);
    const band = mesh(bandMerged, cloth, arm);
    const sleeve = mesh(sleeveMerged, cloth, arm);

    return { hand, joints, thumb, arm, armSkin, band, sleeve };
  }

  const kit = { right: build(1), left: build(-1) };
  [palmGeo, ball, wristGeo, foreGeo, bandGeo, stripeGeo, sleeveGeo].forEach(g => g.dispose());

  return {
    ...kit,
    dispose() {
      geos.forEach(g => g.dispose());
      skeletons.forEach(k => k.dispose());
      skin.dispose();
      cloth.dispose();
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
