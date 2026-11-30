// ─────────────────────────────────────────────────────────────
// Configurazione CENTRALE del menu a canestri.
// Unica fonte di verità per visuali, canestri, etichette e route.
// Per aggiungere/modificare una sezione si tocca solo questo file.
// Owner: Team Leader. Gli altri moduli la LEGGONO e basta.
// ─────────────────────────────────────────────────────────────

/** Posizione del canestro nella visuale (da sinistra a destra, vista dal giocatore). */
export type HoopSlot = "left" | "center" | "right";

/**
 * "real"     = canestro che esiste davvero alla Piazzetta Verde (resta sempre in scena).
 * "portable" = canestro mobile da torneo "Madness" (adattamento creativo): emerge solo
 *              quando la sua visuale è attiva, così non si vedono mai 12 canestri insieme.
 */
export type HoopKind = "real" | "portable";

export type HoopConfig = {
  /** id univoco, stabile (usato per test e data-attributes) */
  id: string;
  /** testo dell'etichetta nel mondo 3D (font Basketball, maiuscolo) */
  label: string;
  /** descrizione breve per screen reader e tooltip */
  description: string;
  /** route React Router. null = canestro non attivo (contenuto futuro) */
  route: string | null;
  slot: HoopSlot;
  kind: HoopKind;
  /** evidenzia con l'accento LIVE (verde energia) */
  live?: boolean;
  /** testo mostrato quando il canestro non è attivo */
  comingSoonText?: string;
};

export type ViewConfig = {
  index: 0 | 1 | 2 | 3;
  /** nome breve della visuale, usato dall'indicatore HUD */
  name: string;
  /**
   * Direzione dello sguardo in coordinate mondo (vedi COORDINATE in fondo).
   * Ruotare "a destra" porta alla visuale index+1.
   */
  forward: [number, number, number];
  hoops: [HoopConfig, HoopConfig, HoopConfig];
};

export const VIEWS: ViewConfig[] = [
  {
    index: 0,
    name: "Lato bar",
    forward: [1, 0, 0],
    hoops: [
      { id: "home", label: "HOME", description: "Homepage di Piazzetta Madness", route: "/", slot: "left", kind: "portable" },
      { id: "info", label: "INFO", description: "Regolamento e informazioni sul torneo", route: "/info", slot: "center", kind: "real" },
      { id: "matches", label: "MATCHES", description: "Calendario, gironi e playoff", route: "/match", slot: "right", kind: "portable" },
    ],
  },
  {
    index: 1,
    name: "Lato alberi",
    forward: [0, 0, 1],
    hoops: [
      { id: "stats", label: "STATS", description: "Statistiche e classifiche individuali", route: "/statistiche", slot: "left", kind: "portable" },
      { id: "rosters", label: "ROSTERS", description: "Giocatori e squadre", route: "/giocatori", slot: "center", kind: "portable" },
      { id: "live", label: "LIVE", description: "La partita in diretta", route: "/live", slot: "right", kind: "portable", live: true },
    ],
  },
  {
    index: 2,
    name: "Lato strada",
    forward: [-1, 0, 0],
    hoops: [
      { id: "pics", label: "PICS", description: "Galleria fotografica", route: "/foto", slot: "left", kind: "portable" },
      { id: "crew", label: "CREW", description: "Lo staff del torneo", route: "/staff", slot: "center", kind: "real" },
      { id: "sponsor", label: "SPONSOR", description: "Gli sponsor di Piazzetta Madness", route: "/sponsor", slot: "right", kind: "portable" },
    ],
  },
  {
    index: 3,
    name: "Lato tribuna",
    forward: [0, 0, -1],
    hoops: [
      { id: "3pt", label: "3PTs", description: "Contest da tre punti", route: "/3pt", slot: "left", kind: "portable" },
      { id: "home-2", label: "HOME", description: "Homepage di Piazzetta Madness", route: "/", slot: "center", kind: "portable" },
      { id: "extra", label: "EXTRA", description: "Nuova sezione in arrivo", route: null, slot: "right", kind: "portable", comingSoonText: "PRESTO" },
    ],
  },
];

export const ALL_HOOPS: HoopConfig[] = VIEWS.flatMap(v => v.hoops);

export const isHoopActive = (h: HoopConfig) => h.route !== null;

export function findHoop(id: string): { hoop: HoopConfig; view: ViewConfig } | null {
  for (const view of VIEWS) {
    const hoop = view.hoops.find(h => h.id === id);
    if (hoop) return { hoop, view };
  }
  return null;
}

/** Route uniche raggiungibili dai canestri (per preload e SEO). */
export const HOOP_ROUTES: string[] = Array.from(new Set(ALL_HOOPS.map(h => h.route).filter((r): r is string => !!r)));

// ─────────────────────────────────────────────────────────────
// COORDINATE (contratto condiviso fra tutti gli agenti)
// - unità: metri. y verso l'alto. Origine = centro del cerchio di metà campo, a terra.
// - campo 28 x 15: asse x lungo la LUNGHEZZA (canestri principali a x = ±12.425 rim),
//   asse z lungo la LARGHEZZA (linee laterali a z = ±7.5).
// - +x = lato BAR (ombrelloni Forst, panche arancioni, tavolini) — visuale 0
// - -x = lato opposto (recinzione in legno, porta gialla nell'angolo) — visuale 2
// - ±z = lati lunghi con filari di alberi e spettatori — visuali 1 e 3
// - Il giocatore sta fermo al centro: occhi a PLAYER_EYE.
// ─────────────────────────────────────────────────────────────
export const PLAYER_EYE: [number, number, number] = [0, 1.72, 0];
export const RIM_HEIGHT = 3.05;
export const COURT_LENGTH = 28;
export const COURT_WIDTH = 15;
