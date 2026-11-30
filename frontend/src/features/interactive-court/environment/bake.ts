// Fusione di tante primitive colorate in un'unica geometria (1 draw call).
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, Color, CylinderGeometry,
  Euler, Matrix4, Quaternion, SphereGeometry, Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type V3 = [number, number, number];

// primitive unitarie condivise
export const G = {
  box: new BoxGeometry(1, 1, 1),
  cyl: new CylinderGeometry(1, 1, 1, 8),
  cyl16: new CylinderGeometry(1, 1, 1, 16),
  sphere: new SphereGeometry(1, 10, 8),
  capsule: new CapsuleGeometry(1, 1, 3, 8),
};

const m = new Matrix4();
const q = new Quaternion();
const e = new Euler();
const p = new Vector3();
const s = new Vector3();
const c = new Color();
const UP = new Vector3(0, 1, 0);
const dir = new Vector3();

export class Bake {
  private parts: BufferGeometry[] = [];
  /** matrice di gruppo applicata a tutto ciò che si aggiunge (vedi at()) */
  private group = new Matrix4();
  /** attributi extra per vertice (animazione personaggi) */
  extra: { phase: number; weight: number } | null = null;

  /** posiziona le parti successive in un riferimento locale (x, z, rotazione y) */
  at(x = 0, y = 0, z = 0, ry = 0) {
    this.group.makeRotationY(ry).setPosition(x, y, z);
    return this;
  }

  add(geo: BufferGeometry, color: string, pos: V3, scale: V3 = [1, 1, 1], rot: V3 = [0, 0, 0]) {
    q.setFromEuler(e.set(rot[0], rot[1], rot[2]));
    m.compose(p.set(...pos), q, s.set(...scale));
    return this.push(geo, color);
  }

  box(color: string, pos: V3, size: V3, rot?: V3) {
    return this.add(G.box, color, pos, size, rot);
  }

  cyl(color: string, pos: V3, radius: number, height: number, rot?: V3) {
    return this.add(G.cyl, color, pos, [radius, height, radius], rot);
  }

  /** cilindro teso fra due punti (pali inclinati, arti, cavi) */
  rod(color: string, a: V3, b: V3, radius: number) {
    dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dir.length();
    q.setFromUnitVectors(UP, dir.normalize());
    m.compose(p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, s.set(radius, len, radius));
    return this.push(G.cyl, color);
  }

  private push(geo: BufferGeometry, color: string) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    m.premultiply(this.group);
    g.applyMatrix4(m);
    const n = g.attributes.position.count;
    c.set(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    g.setAttribute("color", new BufferAttribute(col, 3));
    if (this.extra) {
      g.setAttribute("aPhase", new BufferAttribute(new Float32Array(n).fill(this.extra.phase), 1));
      g.setAttribute("aWeight", new BufferAttribute(new Float32Array(n).fill(this.extra.weight), 1));
    }
    this.parts.push(g);
    return this;
  }

  build(): BufferGeometry {
    if (!this.parts.length) return new BufferGeometry();
    const out = mergeGeometries(this.parts, false)!;
    this.parts.forEach(g => g.dispose());
    this.parts = [];
    out.computeBoundingSphere();
    return out;
  }
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
