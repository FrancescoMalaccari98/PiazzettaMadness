// Le 7 tappe del giro nel campo. L'ordine è quello del menu del sito.
// La posizione della telecamera è in metri, con il centro del campo nell'origine:
// x lungo la lunghezza (canestri a x = ±12.4), z lungo la larghezza, y in altezza.
// Gli angoli attorno al centro crescono tappa dopo tappa, così il giro si chiude.

export type Station = {
  key: string;
  label: string;
  path: string;
  tagline: string;
  live?: boolean;
  children?: { name: string; path: string }[];
  camera: [number, number, number];
  target: [number, number, number];
};

export const STATIONS: Station[] = [
  {
    key: "home",
    label: "Home",
    path: "/home",
    tagline: "Il torneo 5vs5 della Piazzetta",
    camera: [0, 14, 9.5],
    target: [0, 0, -1.5],
  },
  {
    key: "league",
    label: "League",
    path: "/info",
    tagline: "Regole, squadre e campioni",
    camera: [-7.5, 5.5, 7],
    target: [-9.5, 0.6, -1.5],
    children: [
      { name: "Info", path: "/info" },
      { name: "Rosters", path: "/giocatori" },
      { name: "3PTs", path: "/3pt" },
      { name: "Winners", path: "/winners" },
    ],
  },
  {
    key: "matches",
    label: "Matches",
    path: "/match/calendario",
    tagline: "Calendario, gironi e playoff",
    camera: [-8.2, 1.5, 0.4],
    target: [-12.4, 3.2, 0],
    children: [
      { name: "Calendario", path: "/match/calendario" },
      { name: "Fase a Gironi", path: "/match/gironi" },
      { name: "Playoff Bracket", path: "/match/bracket" },
    ],
  },
  {
    key: "live",
    label: "Live",
    path: "/live",
    tagline: "La partita in diretta",
    live: true,
    camera: [-6, 2.2, -11],
    target: [0.5, 1.4, -7],
  },
  {
    key: "stats",
    label: "Stats",
    path: "/statistiche",
    tagline: "Numeri e classifiche",
    camera: [7.2, 1.7, -3.2],
    target: [12.4, 3.1, 0],
    children: [
      { name: "Classifiche Individuali", path: "/statistiche/classifiche" },
      { name: "Rosters per Squadra", path: "/statistiche/rosters" },
    ],
  },
  {
    key: "community",
    label: "Community",
    path: "/foto",
    tagline: "Foto, crew e serate in piazzetta",
    camera: [13, 5, 6.5],
    target: [21.5, 1.2, -1],
    children: [
      { name: "Pics", path: "/foto" },
      { name: "Crew", path: "/staff" },
    ],
  },
  {
    key: "sponsor",
    label: "Sponsor",
    path: "/sponsor",
    tagline: "Chi rende possibile la Madness",
    camera: [5, 30, 7],
    target: [0, 0, 0],
  },
];
