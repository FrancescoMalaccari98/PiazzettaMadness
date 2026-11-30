// Colori e materiali condivisi della Piazzetta Verde. Owner: 3d-environment-artist.
// game/** può importarli (canestri, palla…) per restare coerente con la scena.
import { Color, DataTexture, MeshToonMaterial, NearestFilter, RedFormat, type MeshToonMaterialParameters } from "three";

export const PALETTE = {
  // brand
  orange: "#ea6324",
  yellow: "#f2a71e",
  blue: "#19658c",
  // campo (dalla foto drone assets/campetto.webp)
  courtOrange: "#d9723a",
  courtYellow: "#efb63f",
  courtBlue: "#2f5aa8",
  line: "#fdf8ee",
  // canestri
  padRed: "#c4262e",
  steel: "#aab2bd",
  board: "#f3f4f1",
  rim: "#f0581c",
  net: "#f5f5f5",
  // scenario
  wood: "#8a5f3c",
  woodDark: "#5c3f2a",
  cream: "#efe4c8",
  benchOrange: "#e2702a",
  metalDark: "#4a525c",
  gateYellow: "#f2c21b",
  trunk: "#4a3526",
  skyTop: "#050a1c",
  skyHorizon: "#243a63",
  fog: "#172644",
} as const;

/** Rampa a 4 gradini per l'ombreggiatura cartoon (morbida, non infantile). */
export const TOON_GRADIENT = (() => {
  const t = new DataTexture(new Uint8Array([105, 160, 215, 255]), 4, 1, RedFormat);
  t.minFilter = t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
})();

const cache = new Map<string, MeshToonMaterial>();

/** Materiale toon cache-ato: stessa combinazione di parametri = stesso materiale. */
export function toon(color: string, opts: MeshToonMaterialParameters = {}): MeshToonMaterial {
  const key = color + JSON.stringify(opts, (_k, v) => (v instanceof Color ? v.getHex() : v));
  let m = cache.get(key);
  if (!m) {
    m = new MeshToonMaterial({ color, gradientMap: TOON_GRADIENT, ...opts });
    // niente tone mapping: i colori del campo e del brand restano saturi
    m.toneMapped = false;
    cache.set(key, m);
  }
  return m;
}
