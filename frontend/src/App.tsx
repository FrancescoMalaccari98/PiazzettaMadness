import { lazy, Suspense } from "react";
import { Routes, Route, useLocation, Navigate } from "react-router-dom";
// Navigation, Footer, ScrollToTop e CookieBanner sono sempre visibili: importazione diretta.
import { Navigation } from "./components/Navigation";
import { Footer } from "./components/Footer";
import { ScrollToTop } from "./components/ScrollToTop";
import { CookieBanner } from "./components/CookieBanner";

// Home è importata direttamente: è sempre la prima pagina che l'utente vede,
// quindi deve essere pronta subito senza aspettare un chunk separato.
import { Home } from "./pages/Home";
// Esperienza 3D (overlay lazy sopra la Home alla prima visita, riapribile da /campo).
import { useIntroGate, COURT_PATH } from "./features/interactive-court/IntroGate";
import { pageImports } from "./features/interactive-court/routePreload";
import { IS_PREVIEW } from "./preview";

// Tutte le altre pagine sono lazy: vengono scaricate solo quando l'utente ci naviga,
// riducendo il bundle iniziale di ~2MB (non minificati) / ~200KB in produzione.
// Gli import stanno in routePreload.ts, così l'esperienza 3D può precaricare la destinazione.
const Info = lazy(() => pageImports.info().then(m => ({ default: m.Info })));
const Photos = lazy(() => pageImports.photos().then(m => ({ default: m.Photos })));
const Stats = lazy(() => pageImports.stats().then(m => ({ default: m.Stats })));
const Matches = lazy(() => pageImports.matches().then(m => ({ default: m.Matches })));
const Staff = lazy(() => pageImports.staff().then(m => ({ default: m.Staff })));
const Scoreboard = lazy(() => pageImports.scoreboard().then(m => ({ default: m.Scoreboard })));
const Live = lazy(() => pageImports.live().then(m => ({ default: m.Live })));
const Projection = lazy(() => pageImports.projection().then(m => ({ default: m.Projection })));
const Privacy = lazy(() => pageImports.privacy().then(m => ({ default: m.Privacy })));
const Sponsors = lazy(() => pageImports.sponsors().then(m => ({ default: m.Sponsors })));
const PlayerDetail = lazy(() => pageImports.playerDetail().then(m => ({ default: m.PlayerDetail })));
const Players = lazy(() => pageImports.players().then(m => ({ default: m.Players })));
const ThreePointContest = lazy(() => pageImports.threePoint().then(m => ({ default: m.ThreePointContest })));
const Winners = lazy(() => pageImports.winners().then(m => ({ default: m.Winners })));

/** Strumenti operativi del torneo (tabellone staff, proiezione): non disponibili nell'anteprima pubblica. */
function PreviewDisabled() {
  return (
    <div className="pt-40 pb-20 px-6 text-center">
      <p className="font-display text-3xl md:text-5xl text-brand-orange uppercase mb-4">Non disponibile</p>
      <p className="text-zinc-400 max-w-md mx-auto">Gli strumenti operativi del torneo sono disattivati nell'anteprima sperimentale.</p>
    </div>
  );
}

export function App() {
  const location = useLocation();
  const isProjection = location.pathname === "/projection";
  // Con l'esperienza 3D aperta niente barra, footer né banner cookie: c'è solo la scena.
  const court = useIntroGate();
  const chrome = !isProjection && !court.active;

  return (
    <>
    {/* inert: la pagina sotto l'overlay non è raggiungibile da tastiera/screen reader */}
    <div className="flex flex-col min-h-screen bg-brand-bg overflow-x-hidden" inert={court.active}>
      {!isProjection && <ScrollToTop />}
      {chrome && <Navigation />}
      <main className="flex-1">
        {/* Fallback trasparente: evita un flash bianco durante il download del chunk di pagina */}
        <Suspense fallback={<div className="min-h-screen bg-brand-bg" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            {/* vecchio indirizzo del prototipo */}
            <Route path="/home" element={<Navigate to="/" replace />} />
            {/* la scena è l'overlay di useIntroGate */}
            <Route path={COURT_PATH} element={null} />
            <Route path="/info" element={<Info />} />
            <Route path="/foto" element={<Photos />} />
            <Route path="/statistiche" element={<Stats />} />
            <Route path="/statistiche/classifiche" element={<Stats />} />
            <Route path="/statistiche/rosters" element={<Stats />} />
            <Route path="/match" element={<Matches />} />
            <Route path="/match/calendario" element={<Matches />} />
            <Route path="/match/gironi" element={<Matches />} />
            <Route path="/match/bracket" element={<Matches />} />
            <Route path="/staff" element={<Staff />} />
            <Route path="/live" element={<Live />} />
            <Route path="/scoreboard" element={IS_PREVIEW ? <PreviewDisabled /> : <Scoreboard />} />
            <Route path="/projection" element={IS_PREVIEW ? <PreviewDisabled /> : <Projection />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/sponsor" element={<Sponsors />} />
            <Route path="/statistiche/:slug" element={<PlayerDetail />} />
            <Route path="/giocatori" element={<Players />} />
            <Route path="/3pt" element={<ThreePointContest />} />
            <Route path="/winners" element={<Winners />} />
            <Route path="*" element={
              <div className="pt-40 pb-20 text-center">
                <p className="font-display text-[80px] md:text-[120px] text-brand-orange uppercase leading-none tracking-[-4px] mb-4">404</p>
                <p className="font-display text-2xl text-zinc-500 uppercase tracking-widest mb-8">Pagina non trovata</p>
                <a href="/" className="font-display text-sm uppercase tracking-widest text-brand-orange hover:underline">← Torna alla home</a>
              </div>
            } />
          </Routes>
        </Suspense>
      </main>
      {chrome && <Footer />}
      {/* Il banner cookie non appare in proiezione; sull'esperienza 3D compare dopo */}
      {chrome && <CookieBanner />}
    </div>
    {court.element}
    </>
  );
}

export default App;
