// Canale mutabile fra PlayerRig e NavigationHoops (effetti per-frame, niente re-render)
// e parametri temporali condivisi (anche con l'overlay di transizione).

/** Pausa di evidenziazione fra canestro segnato e volo di camera (s). */
export const SCORE_HOLD = 0.28;
/** Durata del volo di camera nella retina, phase "transition" (s). */
export const TRANSITION_DURATION = 1.4;
export const TRANSITION_DURATION_REDUCED = 0.35;
export const ROTATE_DURATION = 1.0;
export const ROTATE_DURATION_REDUCED = 0.35;

export const now = () => performance.now() / 1000;

export const fx = {
  swishId: "",
  swishAt: -100,
  shakeId: "",
  shakeAt: -100,
};

export function triggerSwish(id: string) {
  fx.swishId = id;
  fx.swishAt = now();
}

/** "No" del tabellone sul canestro inattivo (EXTRA). */
export function triggerShake(id: string) {
  fx.shakeId = id;
  fx.shakeAt = now();
}
