// ─────────────────────────────────────────────────────────────
// Stato condiviso dell'esperienza (store minimale senza dipendenze).
// React: useCourtStore(selector). Dentro useFrame: courtStore.get() (niente re-render).
// Owner: Team Leader. Nuove azioni/campi: chiedere al Team Leader.
// ─────────────────────────────────────────────────────────────
import { useSyncExternalStore } from "react";
import { VIEWS, findHoop } from "../config/hoops";

/**
 * Ciclo di vita:
 * loading → ready ⇄ rotating
 *          ready → aiming (drag palla) → shooting → scored → transition → (navigazione)
 *          ready → shooting (tap su canestro)
 * Da shooting in poi l'input è BLOCCATO: un solo tiro, una sola navigazione.
 */
export type CourtPhase = "loading" | "ready" | "rotating" | "aiming" | "shooting" | "scored" | "transition" | "done";

export type QualityLevel = "low" | "medium" | "high";

export type CourtState = {
  phase: CourtPhase;
  viewIndex: number;
  /** direzione dell'ultima rotazione, per animare nel verso giusto */
  rotateDir: 1 | -1;
  /** canestro sotto il puntatore o individuato dall'assistenza mira */
  hoveredHoopId: string | null;
  /** canestro verso cui è partito il tiro */
  targetHoopId: string | null;
  /** canestro EXTRA (inattivo) toccato: l'HUD mostra "presto disponibile" */
  inactiveHoopId: string | null;
  /** il tutorial è stato chiuso/superato */
  tutorialDismissed: boolean;
  quality: QualityLevel;
  isTouch: boolean;
  /** layout verticale (smartphone portrait) */
  portrait: boolean;
  reducedMotion: boolean;
};

const initial: CourtState = {
  phase: "loading",
  viewIndex: 0,
  rotateDir: 1,
  hoveredHoopId: null,
  targetHoopId: null,
  inactiveHoopId: null,
  tutorialDismissed: false,
  quality: "high",
  isTouch: false,
  portrait: false,
  reducedMotion: false,
};

let state: CourtState = { ...initial };
const listeners = new Set<() => void>();

function set(patch: Partial<CourtState>) {
  state = { ...state, ...patch };
  listeners.forEach(l => l());
}

export const courtStore = {
  get: () => state,
  set,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  reset(patch: Partial<CourtState> = {}) {
    state = { ...initial, ...patch };
    listeners.forEach(l => l());
  },
};

export function useCourtStore<T>(selector: (s: CourtState) => T): T {
  return useSyncExternalStore(courtStore.subscribe, () => selector(state), () => selector(initial));
}

const inputLocked = () => !(state.phase === "ready" || state.phase === "aiming");

// ── Azioni ──────────────────────────────────────────────────
export const courtActions = {
  /** Scena pronta (asset essenziali caricati). */
  ready() {
    if (state.phase === "loading") set({ phase: "ready" });
  },

  /** Ruota di 90° a destra (+1) o sinistra (-1). Ignorata durante un tiro. */
  rotate(dir: 1 | -1) {
    if (state.phase !== "ready") return;
    const n = VIEWS.length;
    set({
      viewIndex: (state.viewIndex + dir + n) % n,
      rotateDir: dir,
      phase: "rotating",
      hoveredHoopId: null,
      inactiveHoopId: null,
    });
  },
  /** Chiamata dal CameraRig quando la rotazione è finita. */
  rotationDone() {
    if (state.phase === "rotating") set({ phase: "ready" });
  },

  hover(hoopId: string | null) {
    if (state.hoveredHoopId !== hoopId) set({ hoveredHoopId: hoopId });
  },
  startAiming() {
    if (state.phase === "ready") set({ phase: "aiming", tutorialDismissed: true });
  },
  cancelAiming() {
    if (state.phase === "aiming") set({ phase: "ready", hoveredHoopId: null });
  },

  /**
   * Tenta un tiro verso hoopId. Ritorna true se il tiro parte.
   * Canestro inattivo (EXTRA) → nessun tiro, l'HUD mostra il messaggio "presto".
   * Deterministico: se il tiro parte, entrerà SEMPRE.
   */
  shoot(hoopId: string): boolean {
    if (inputLocked()) return false;
    const found = findHoop(hoopId);
    if (!found || found.view.index !== state.viewIndex) return false;
    if (!found.hoop.route) {
      set({ inactiveHoopId: hoopId, phase: "ready", hoveredHoopId: null });
      return false;
    }
    set({ phase: "shooting", targetHoopId: hoopId, hoveredHoopId: hoopId, inactiveHoopId: null, tutorialDismissed: true });
    return true;
  },
  /** La palla è entrata (chiamata dal sistema di tiro). */
  scored() {
    if (state.phase === "shooting") set({ phase: "scored" });
  },
  /** Parte il volo di camera attraverso la retina. */
  startTransition() {
    if (state.phase === "scored") set({ phase: "transition" });
  },
  /** Transizione finita: l'integrazione web esegue la navigazione. */
  finish() {
    if (state.phase === "transition") set({ phase: "done" });
  },

  dismissTutorial() {
    if (!state.tutorialDismissed) set({ tutorialDismissed: true });
  },
  clearInactive() {
    if (state.inactiveHoopId) set({ inactiveHoopId: null });
  },
};
