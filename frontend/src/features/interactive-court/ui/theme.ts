// Token visivi dell'esperienza 3D. Owner: design-ux. Importabili da tutti i moduli.
// I colori replicano il tema del sito (src/index.css): se cambiano lì, cambiano qui.

export const COLORS = {
  orange: "#ea6324",
  yellow: "#f2a71e",
  blue: "#19658c",
  bg: "#141414",
  gray: "#1e1e1e",
  ink: "#f5f1ea",
  inkDim: "#a49e94",
  live: "#b6ff3c",
} as const;

export const FONTS = {
  display: '"Basketball", "Arial Black", "Helvetica Neue", sans-serif',
  body: '"Helvetica Neue", Helvetica, Arial, sans-serif',
} as const;

/** Millisecondi. */
export const DURATIONS = {
  /** chiusura dell'iride nella transizione (parte con phase "transition") */
  iris: 850,
  /** dissolvenza della transizione con movimento ridotto */
  irisReduced: 300,
  tutorial: 6500,
  toast: 3500,
} as const;

/** z-index interni al contenitore dell'esperienza (sopra il canvas). */
export const Z = { hud: 10, transition: 20, loader: 30 } as const;

/** Ingombro delle etichette 3D, in metri (utile a game per posizionarle). */
export const HOOP_LABEL_SIZE = { width: 1.7, height: 0.62 } as const;
