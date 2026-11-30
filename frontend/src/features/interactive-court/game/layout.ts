// Disposizione dei canestri e camera in funzione del rapporto d'aspetto.
// Condiviso fra PlayerRig (traiettorie, mira, volo) e NavigationHoops (geometria).
import { MathUtils, Vector3 } from "three";
import { RIM_HEIGHT, VIEWS, findHoop, type HoopConfig, type ViewConfig } from "../config/hoops";

/** Distanza orizzontale del ferro dei canestri reali dal centro campo. */
export const REAL_RIM_DISTANCE = 12.425;
export const RIM_RADIUS = 0.23;

/** FOV verticale: 56° in landscape, fino a 78° su smartphone verticale. */
export function fovForAspect(aspect: number) {
  return MathUtils.clamp(MathUtils.mapLinear(aspect, 0.6, 1.35, 78, 56), 56, 78);
}

/** Inclinazione della camera verso l'alto (radianti). */
export function pitchForAspect(aspect: number) {
  return aspect < 1 ? 0.035 : 0.06;
}

export type Placement = {
  /** ferro proiettato a terra (origine del gruppo canestro) */
  x: number;
  z: number;
  rimY: number;
  /** rotazione y: +z locale guarda il giocatore */
  rotY: number;
  scale: number;
};

export function placeHoop(view: ViewConfig, hoop: HoopConfig, aspect: number): Placement {
  const [fx, , fz] = view.forward;
  const portrait = aspect < 1;
  const endView = view.index === 0 || view.index === 2; // visuali lungo l'asse del campo
  const side = hoop.slot === "left" ? -1 : hoop.slot === "right" ? 1 : 0;

  let depth: number;
  if (side === 0) depth = hoop.kind === "real" ? REAL_RIM_DISTANCE : portrait ? 9.4 : 7.5;
  else depth = endView ? (portrait ? 10 : 9.2) : portrait ? 9 : 7;

  // semiapertura orizzontale: i canestri laterali stanno a ~2/3 di essa, mai oltre 35°
  const tanH = Math.tan(MathUtils.degToRad(fovForAspect(aspect) / 2)) * aspect;
  const lateral = side * depth * Math.min(tanH * 0.68, Math.tan(MathUtils.degToRad(35)));

  let rimY = RIM_HEIGHT;
  if (hoop.kind === "portable") {
    // su portrait altezze sfalsate: etichette e tabelloni non si sovrappongono
    rimY = portrait ? (side === 0 ? 3.5 : 2.55) : 2.85;
  }

  // destra rispetto allo sguardo = (-fz, 0, fx)
  const x = fx * depth - fz * lateral;
  const z = fz * depth + fx * lateral;
  const scale = hoop.kind === "real" ? 1 : portrait ? 0.8 : 1;
  return { x, z, rimY, rotY: Math.atan2(-x, -z), scale };
}

/** Centro del ferro in coordinate mondo. Ritorna false se l'id non esiste. */
export function rimWorld(hoopId: string, aspect: number, out: Vector3): boolean {
  const found = findHoop(hoopId);
  if (!found) return false;
  const p = placeHoop(found.view, found.hoop, aspect);
  out.set(p.x, p.rimY, p.z);
  return true;
}

/** yaw della camera (rotazione y) per guardare la visuale i. */
export function yawForView(i: number) {
  const [fx, , fz] = VIEWS[i].forward;
  return Math.atan2(-fx, -fz);
}
