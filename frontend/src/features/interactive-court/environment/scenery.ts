// Geometria statica della piazzetta, "cotta" in pochi mesh.
// Coordinate: vedi config/hoops.ts (+x = bar, ±z = lati lunghi).
// VINCOLO: niente oggetti entro 11 m dal giocatore (lì lavorano i canestri).
import { BufferAttribute, BufferGeometry, ConeGeometry, PlaneGeometry } from "three";
import { Bake, G, mulberry32 } from "./bake";
import { PALETTE as P } from "./palette";
import { ATLAS } from "./textures";

type V3 = [number, number, number];

export const FENCE_X = 16.6;
export const FENCE_Z = 11.4;
// 4 agli angoli + 4 intermedi lungo i lati lunghi
export const LIGHT_POLES: V3[] = [
  [15.8, 8.2, 11], [-15.8, 8.2, 11], [15.8, 8.2, -11], [-15.8, 8.2, -11],
  [7.4, 7.8, 11.8], [-7.4, 7.8, 11.8], [7.4, 7.8, -11.8], [-7.4, 7.8, -11.8],
];
export const STREET_LAMPS: V3[] = [[-24.2, 4.4, -9], [-24.2, 4.4, 5], [-24.2, 4.4, 19], [23, 4, 14], [23, 4, -14]];
export const BAR: V3 = [23.5, 0, 6.5];
export const UMBRELLAS: [number, number][] = [[19.4, 1.8], [19.6, 11], [21.8, -7.4]];

export type Segment = { a: [number, number]; b: [number, number]; h: number };

/** Tratti di rete metallica (aperta nell'angolo della porta gialla e verso il bar). */
export const FENCE: Segment[] = [
  { a: [-FENCE_X, -FENCE_Z], b: [FENCE_X, -FENCE_Z], h: 1.15 },
  { a: [-FENCE_X, FENCE_Z], b: [FENCE_X, FENCE_Z], h: 1.15 },
  { a: [FENCE_X, -FENCE_Z], b: [FENCE_X, FENCE_Z], h: 1.15 },
  { a: [-FENCE_X, -FENCE_Z], b: [-FENCE_X, 7.4], h: 1.15 },
];

/** Piani della rete, con UV in metri (la texture si ripete ogni 25 cm). */
export function fenceNetGeometry(): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  for (const { a, b, h } of FENCE) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = len / 0.25;
    const v = h / 0.25;
    const quad: [number, number, number, number, number][] = [
      [a[0], 0.05, a[1], 0, 0], [b[0], 0.05, b[1], u, 0], [b[0], h, b[1], u, v],
      [a[0], 0.05, a[1], 0, 0], [b[0], h, b[1], u, v], [a[0], h, a[1], 0, v],
    ];
    for (const [x, y, z, s, t] of quad) {
      pos.push(x, y, z);
      uv.push(s, t);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  return g;
}

/** Pannelli grafici (striscioni, flag, insegne) con UV nell'atlante. */
export function bannerGeometry(): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const quad = (key: keyof typeof ATLAS, x: number, y: number, z: number, w: number, h: number, ry: number) => {
    const g = new PlaneGeometry(w, h).toNonIndexed();
    g.rotateY(ry);
    g.translate(x, y, z);
    const [u0, v0, u1, v1] = ATLAS[key];
    const p = g.attributes.position;
    const t = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      uv.push(u0 + t.getX(i) * (u1 - u0), v0 + t.getY(i) * (v1 - v0));
    }
    g.dispose();
  };
  // ry: direzione verso cui guarda il pannello = verso il centro campo
  const posX = -Math.PI / 2; // pannello a +x che guarda -x
  const negX = Math.PI / 2;
  const negZ = 0; // pannello a -z che guarda +z
  const posZ = Math.PI;

  // dietro il canestro lato strada
  quad("torneo", -FENCE_X + 0.06, 0.72, -4.4, 2.4, 1.05, negX);
  quad("banner", -FENCE_X + 0.06, 0.66, 4.6, 3.8, 0.95, negX);
  // dietro il canestro lato bar
  quad("banner", FENCE_X - 0.06, 0.66, -5, 3.8, 0.95, posX);
  // lungo i lati
  for (const x of [-7.5, 5.5]) quad("banner", x, 0.66, -FENCE_Z + 0.06, 3.8, 0.95, negZ);
  quad("banner", -2.5, 0.66, FENCE_Z - 0.06, 3.8, 0.95, posZ);
  quad("banner", 8.5, 0.66, FENCE_Z - 0.06, 3.8, 0.95, posZ);
  // roll-up verticali nell'angolo (-x, -z)
  quad("roll", -14.9, 1.35, -10.7, 0.85, 2.3, Math.PI / 4);
  quad("roll", -13.7, 1.35, -11.1, 0.85, 2.3, Math.PI / 10);
  // beach flag (due facce)
  for (const [x, z, ry] of [[15.4, -8.4, posX + 0.5], [15.6, 8.8, posX - 0.4], [-15.4, -7, negX], [6.8, -11, negZ + 0.2]] as const) {
    quad("flag", x, 2.25, z, 0.85, 2.7, ry);
    quad("flag", x, 2.25, z, 0.85, 2.7, ry + Math.PI);
  }
  // insegna del bar
  quad("bar", BAR[0] - 1.97, 2.5, BAR[2], 1.7, 0.7, posX);

  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  return g;
}

/** Arredi illuminati dalla scena (materiale toon con colori per vertice). */
export function propsGeometry(low: boolean): BufferGeometry {
  const b = new Bake();
  const rand = mulberry32(5);

  // ── Rete: pali e correnti ──
  for (const { a, b: end, h } of FENCE) {
    const len = Math.hypot(end[0] - a[0], end[1] - a[1]);
    const n = Math.round(len / 2.4);
    for (let i = 0; i <= n; i++) {
      const x = a[0] + ((end[0] - a[0]) * i) / n;
      const z = a[1] + ((end[1] - a[1]) * i) / n;
      b.cyl(P.steel, [x, h / 2, z], 0.035, h);
    }
    b.rod(P.steel, [a[0], h, a[1]], [end[0], h, end[1]], 0.025);
  }

  // ── Pali dei fari ──
  for (const [x, y, z] of LIGHT_POLES) {
    b.cyl(P.metalDark, [x, y / 2, z], 0.11, y);
    const toward = z > 0 ? -1 : 1;
    b.box(P.metalDark, [x, y, z + toward * 0.15], [1.5, 0.1, 0.1]);
    for (const dx of [-0.45, 0.45]) b.box("#2c323c", [x + dx, y + 0.05, z + toward * 0.3], [0.62, 0.42, 0.28], [toward * 0.5, 0, 0]);
  }
  // lampioni da strada
  for (const [x, y, z] of STREET_LAMPS) {
    b.cyl(P.metalDark, [x, y / 2, z], 0.07, y);
    b.add(G.cyl, P.metalDark, [x, y + 0.2, z], [0.3, 0.1, 0.3]);
  }

  // ── Bandierine tra i fari dei lati lunghi ──
  const flagColors = [P.orange, P.yellow, P.blue, P.cream];
  const pennant = new ConeGeometry(1, 1, 3, 1);
  for (const z of [-11.8, 11.8]) {
    const xs = [-15.8, -7.4, 0, 7.4, 15.8];
    for (let k = 0; k < xs.length - 1; k++) {
      let prev: V3 = [xs[k], 4.5, z];
      const n = low ? 8 : 14;
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        const pt: V3 = [xs[k] + (xs[k + 1] - xs[k]) * t, 4.5 - Math.sin(Math.PI * t) * 0.45, z];
        b.rod("#20252e", prev, pt, 0.008);
        if (i < n) b.add(pennant, flagColors[(i + k) % 4], [pt[0], pt[1] - 0.15, z], [0.14, -0.3, 0.02]);
        prev = pt;
      }
    }
  }
  b.cyl(P.metalDark, [0, 2.3, 11.8], 0.04, 4.6);
  b.cyl(P.metalDark, [0, 2.3, -11.8], 0.04, 4.6);

  // ── Staccionata in legno dietro il lato strada ──
  for (let z = -13; z <= 6.8; z += 1.5) b.box(P.woodDark, [-18.1, 0.55, z], [0.14, 1.1, 0.14]);
  for (const y of [0.45, 0.9]) b.box(P.wood, [-18.1, y, -3.1], [0.08, 0.13, 20]);
  for (let z = -12.25; z <= 6; z += 1.5) {
    b.rod(P.wood, [-18.05, 0.15, z - 0.65], [-18.05, 0.95, z + 0.65], 0.045);
  }

  // ── Porta da calcetto gialla nell'angolo (-x, +z) ──
  b.at(-16.3, 0, 9.3, 0);
  for (const z of [-1.5, 1.5]) {
    b.cyl(P.gateYellow, [0, 1, z], 0.07, 2);
    b.rod(P.gateYellow, [0, 2, z], [-0.9, 1.5, z], 0.045);
    b.rod(P.gateYellow, [-0.9, 1.5, z], [-0.9, 0, z], 0.045);
  }
  b.rod(P.gateYellow, [0, 2, -1.5], [0, 2, 1.5], 0.07);
  for (let z = -1.2; z <= 1.2; z += 0.3) b.rod(P.gateYellow, [-0.9, 0.05, z], [-0.9, 1.5, z], 0.012);
  b.at();

  // ── Beach flag: aste e basi ──
  for (const [x, z] of [[15.4, -8.4], [15.6, 8.8], [-15.4, -7], [6.8, -11]]) {
    b.cyl(P.steel, [x, 1.9, z], 0.03, 3.8);
    b.cyl("#222833", [x, 0.05, z], 0.3, 0.1);
  }

  // ── Panchina in legno ──
  const bench = (x: number, z: number, ry: number) => {
    b.at(x, 0, z, ry);
    for (const dz of [-0.2, 0, 0.2]) b.box(P.wood, [0, 0.45, dz], [1.8, 0.05, 0.16]);
    for (const y of [0.68, 0.88]) b.box(P.wood, [0, y, -0.33], [1.8, 0.14, 0.05]);
    for (const dx of [-0.75, 0.75]) {
      b.box(P.woodDark, [dx, 0.22, 0], [0.1, 0.44, 0.5]);
      b.box(P.woodDark, [dx, 0.66, -0.33], [0.1, 0.5, 0.08]);
    }
    b.at();
  };
  bench(17.7, -2.6, -Math.PI / 2);
  bench(17.7, 2.9, -Math.PI / 2);
  bench(-3.6, -12.2, 0);
  bench(2.8, -12.2, 0);
  bench(-8, 12.2, Math.PI);
  bench(4.5, 12.2, Math.PI);

  // ── Tavolate arancioni da sagra (zona bar) ──
  const table = (x: number, z: number, ry: number) => {
    b.at(x, 0, z, ry);
    b.box(P.benchOrange, [0, 0.76, 0], [2.3, 0.07, 0.72]);
    for (const dz of [-0.65, 0.65]) b.box(P.benchOrange, [0, 0.45, dz], [2.3, 0.06, 0.28]);
    for (const dx of [-0.85, 0.85]) {
      b.box(P.metalDark, [dx, 0.37, 0], [0.07, 0.74, 0.5]);
      b.box(P.metalDark, [dx, 0.22, 0], [0.07, 0.06, 1.5]);
    }
    // bicchieri
    for (let i = 0; i < 3; i++) b.cyl("#e8f0f4", [-0.7 + i * 0.65 + rand() * 0.2, 0.87, (rand() - 0.5) * 0.4], 0.04, 0.13);
    b.at();
  };
  table(19.4, -1.4, Math.PI / 2 + 0.05);
  table(21.4, 1.3, Math.PI / 2 - 0.08);
  table(21.6, -3.6, 0.1);

  // ── Ombrelloni crema (generici, senza marchi) con tavolino ──
  const canopy = new ConeGeometry(1, 1, 8, 1, true);
  for (const [x, z] of UMBRELLAS) {
    b.cyl(P.steel, [x, 1.3, z], 0.045, 2.6);
    b.add(canopy, P.cream, [x, 2.72, z], [1.8, 0.55, 1.8]);
    // mantovana e sotto-telo
    b.add(new ConeGeometry(1, 1, 8, 1, true), "#cdbb94", [x, 2.55, z], [1.8, -0.1, 1.8]);
    b.add(G.sphere, P.orange, [x, 3.02, z], [0.07, 0.07, 0.07]);
    b.cyl(P.cream, [x, 0.74, z], 0.5, 0.05);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + x;
      const cx = x + Math.cos(a) * 0.9;
      const cz = z + Math.sin(a) * 0.9;
      b.box("#d9d4c8", [cx, 0.45, cz], [0.42, 0.05, 0.42], [0, -a, 0]);
      b.box("#d9d4c8", [x + Math.cos(a) * 1.1, 0.7, z + Math.sin(a) * 1.1], [0.05, 0.45, 0.42], [0, -a, 0]);
      b.cyl(P.metalDark, [cx, 0.22, cz], 0.05, 0.44);
    }
  }

  // ── Chiosco bar ──
  b.at(BAR[0], 0, BAR[2], 0);
  b.box(P.woodDark, [0.4, 1.35, 0], [2.4, 2.7, 3.8]);
  b.box(P.wood, [-1.25, 0.55, 0], [0.7, 1.1, 3.6]);
  b.box(P.cream, [-1.28, 1.13, 0], [0.85, 0.08, 3.8]);
  for (let z = -1.65; z <= 1.7; z += 0.3) b.box(P.woodDark, [-1.62, 0.55, z], [0.03, 1.05, 0.05]);
  b.box("#7c2f27", [0, 3.15, 0], [3.8, 0.16, 4.5], [0, 0, 0.1]);
  for (let i = 0; i < 8; i++) b.box(i % 2 ? P.cream : P.orange, [-1.9, 2.18, -1.93 + i * 0.55], [0.08, 0.28, 0.55]);
  for (const z of [-2, 2]) b.cyl(P.woodDark, [-1.75, 1.55, z], 0.06, 3.1);
  b.at();
  // frigo e fusti
  b.box("#b9c6d2", [23.6, 0.9, 9.2], [0.9, 1.8, 0.9]);
  b.cyl(P.steel, [22.4, 0.35, 9], 0.25, 0.7);
  b.cyl(P.steel, [22.9, 0.35, 9.5], 0.25, 0.7);

  // ── Bidoni e biciclette dietro il lato strada ──
  for (const [x, z, col] of [[17.5, -9.5, "#2f6b45"], [17.4, -10.4, "#365a86"]] as const) b.cyl(col, [x, 0.5, z], 0.34, 1);
  if (!low) {
    const wheel = (x: number, z: number) => {
      for (let i = 0; i < 12; i++) {
        const a0 = (i / 12) * Math.PI * 2;
        const a1 = ((i + 1) / 12) * Math.PI * 2;
        b.rod("#1d2128", [x, 0.34 + Math.sin(a0) * 0.32, z + Math.cos(a0) * 0.32], [x, 0.34 + Math.sin(a1) * 0.32, z + Math.cos(a1) * 0.32], 0.025);
      }
    };
    for (const [i, z] of [-10.5, -8.9, 1.5].entries()) {
      const x = -19.2;
      const col = [P.blue, P.padRed, "#3a7d4b"][i];
      wheel(x, z);
      wheel(x, z + 1);
      b.rod(col, [x, 0.34, z], [x, 0.75, z + 0.35], 0.025);
      b.rod(col, [x, 0.75, z + 0.35], [x, 0.7, z + 0.85], 0.025);
      b.rod(col, [x, 0.34, z + 0.5], [x, 0.75, z + 0.35], 0.025);
      b.rod(col, [x, 0.34, z + 0.5], [x, 0.7, z + 0.85], 0.025);
      b.rod(col, [x, 0.7, z + 0.85], [x, 0.34, z + 1], 0.025);
    }
  }

  // ── Cassette dei palloni a bordo campo ──
  b.box(P.metalDark, [11.8, 0.25, -10.5], [0.9, 0.5, 0.5]);
  for (let i = 0; i < 3; i++) b.add(G.sphere, "#d0621f", [11.55 + i * 0.25, 0.58, -10.5], [0.12, 0.12, 0.12]);

  return b.build();
}

/** Parti auto-illuminate: fari, lampadine, finestre (materiale basic, non risentono delle luci). */
export function emissiveGeometry(low: boolean): BufferGeometry {
  const b = new Bake();
  for (const [x, y, z] of LIGHT_POLES) {
    const toward = z > 0 ? -1 : 1;
    for (const dx of [-0.45, 0.45]) b.box("#fff6d8", [x + dx, y - 0.04, z + toward * 0.45], [0.52, 0.32, 0.05], [toward * 0.5, 0, 0]);
  }
  for (const [x, y, z] of STREET_LAMPS) b.add(G.sphere, "#ffd79a", [x, y + 0.05, z], [0.2, 0.2, 0.2]);
  // bancone illuminato e bottiglie
  b.box("#ffbf66", [BAR[0] - 0.84, 1.75, BAR[2]], [0.05, 0.95, 3.2]);
  const bottles = ["#5fbf8a", "#ffe29a", "#e6743c", "#7fb6e8"];
  for (let i = 0; i < 14; i++) b.box(bottles[i % 4], [BAR[0] - 0.9, 1.55 + (i % 2) * 0.42, BAR[2] - 1.4 + i * 0.21], [0.04, 0.26, 0.08]);
  // festoni di lampadine sulla zona bar
  const strings: [V3, V3][] = [
    [[17.4, 3.5, -11], [21.8, 3.5, 6.5]],
    [[21.8, 3.5, 6.5], [17.4, 3.5, 11]],
    [[24.5, 3.7, -9], [21.8, 3.5, 4]],
    [[17.4, 3.5, -11], [24.5, 3.7, -9]],
  ];
  for (const [a, c] of strings) {
    const n = low ? 9 : 16;
    let prev: V3 = a;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const pt: V3 = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - Math.sin(Math.PI * t) * 0.5, a[2] + (c[2] - a[2]) * t];
      b.rod("#222222", prev, pt, 0.008);
      b.add(G.sphere, "#ffd98c", [pt[0], pt[1] - 0.06, pt[2]], [0.055, 0.065, 0.055]);
      prev = pt;
    }
  }
  return b.build();
}

/** Case del quartiere: muri e tetti (toon) + finestre (basic). */
export function townGeometry(low: boolean): { solid: BufferGeometry; windows: BufferGeometry } {
  const solid = new Bake();
  const win = new Bake();
  const rand = mulberry32(99);
  const walls = ["#8f8478", "#a2917c", "#7d8189", "#94776a", "#9c9484"];
  const roofs = ["#7a3a2b", "#8a4631", "#6d3326"];
  const roof = new ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4);
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];

  const house = (x: number, z: number, ry: number, w: number, d: number, h: number) => {
    solid.at(x, 0, z, ry);
    win.at(x, 0, z, ry);
    solid.box(pick(walls), [0, h / 2, 0], [w, h, d]);
    solid.add(roof, pick(roofs), [0, h + 0.8, 0], [w + 0.7, 1.6, d + 0.7]);
    solid.box("#6a5148", [w * 0.22, h + 1.2, 0], [0.4, 1, 0.4]);
    // facciata verso +z locale (rivolta al campo)
    for (let y = 1.4; y < h - 0.4; y += 2.2) {
      for (let wx = -w / 2 + 1.1; wx < w / 2 - 0.7; wx += 1.9) {
        const lit = rand() < 0.38;
        win.box(lit ? pick(["#ffcf7a", "#ffe2a6", "#f6b45c"]) : "#1c2740", [wx, y, d / 2 + 0.02], [0.8, 1.05, 0.04]);
        solid.box("#35543f", [wx - 0.55, y, d / 2 + 0.03], [0.22, 1.1, 0.06]);
        solid.box("#35543f", [wx + 0.55, y, d / 2 + 0.03], [0.22, 1.1, 0.06]);
      }
    }
    solid.at();
    win.at();
  };

  // isolato oltre la strada (visuale 2): ben leggibile
  for (let z = -34; z <= 36; z += 10.5) house(-38 - rand() * 3, z, Math.PI / 2, 8 + rand() * 1.5, 6, 4.8 + Math.floor(rand() * 3) * 1.6);
  // dietro il bar (visuale 0)
  for (let z = -30; z <= 32; z += 12) house(38 + rand() * 5, z, -Math.PI / 2, 8 + rand() * 2, 7, 4.6 + Math.floor(rand() * 2) * 2);
  // dietro gli alberi dei lati lunghi
  for (let x = -26; x <= 28; x += 13) {
    house(x + rand() * 3, 34 + rand() * 5, Math.PI, 8 + rand() * 3, 7, 5 + rand() * 3);
    house(x + rand() * 3, -34 - rand() * 5, 0, 8 + rand() * 3, 7, 5 + rand() * 3);
  }
  if (!low) {
    for (let i = 0; i < 26; i++) {
      const a = rand() * Math.PI * 2;
      const r = 56 + rand() * 30;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      house(x, z, Math.atan2(-x, -z), 7 + rand() * 6, 7, 6 + rand() * 6);
    }
  }
  return { solid: solid.build(), windows: win.build() };
}
