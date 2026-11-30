// Mappa unica route → import() delle pagine lazy. Usata da App.tsx (React.lazy) e
// dall'esperienza 3D per precaricare la destinazione del tiro. Owner: web-engineering.
// Niente import di three qui: finisce nel bundle principale.
export const pageImports = {
  info: () => import("../../pages/Info"),
  photos: () => import("../../pages/Photos"),
  stats: () => import("../../pages/Stats"),
  matches: () => import("../../pages/Matches"),
  staff: () => import("../../pages/Staff"),
  scoreboard: () => import("../../pages/Scoreboard"),
  live: () => import("../../pages/Live"),
  projection: () => import("../../pages/Projection"),
  privacy: () => import("../../pages/Privacy"),
  sponsors: () => import("../../pages/Sponsors"),
  playerDetail: () => import("../../pages/PlayerDetail"),
  players: () => import("../../pages/Players"),
  threePoint: () => import("../../pages/ThreePointContest"),
  winners: () => import("../../pages/Winners"),
};

/** "/" non c'è: la Home è nel bundle principale. */
const ROUTE_PAGE: Record<string, keyof typeof pageImports> = {
  "/info": "info",
  "/foto": "photos",
  "/statistiche": "stats",
  "/match": "matches",
  "/staff": "staff",
  "/live": "live",
  "/sponsor": "sponsors",
  "/giocatori": "players",
  "/3pt": "threePoint",
};

export function preloadRoute(route: string): void {
  const page = ROUTE_PAGE[route];
  // un errore di rete qui è irrilevante: ci riproverà React.lazy alla navigazione
  if (page) void pageImports[page]().catch(() => {});
}
