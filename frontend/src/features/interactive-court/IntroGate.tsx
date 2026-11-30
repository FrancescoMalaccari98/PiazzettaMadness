// Ingresso all'esperienza 3D: decide quando mostrarla, gestisce uscita e fallback.
// Owner: web-engineering. Sta nel bundle principale: NON importare three/fiber/drei.
import { Component, lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { CourtLoader } from "./ui/CourtLoader";
import { isIntroDone, markIntroDone } from "./session";
import { hasWebGL } from "./webgl";

/** Route per riaprire volontariamente l'esperienza. */
export const COURT_PATH = "/campo";

const importExperience = () => import("./Experience");

class CourtErrorBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("[piazzetta-3d] esperienza non disponibile:", error);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Blocca scroll/rimbalzo della pagina sotto e abilita le safe area solo finché il 3D è aperto. */
function useFullscreenPage() {
  useEffect(() => {
    const root = document.documentElement;
    const { overflow, overscrollBehavior } = root.style;
    root.style.overflow = "hidden";
    root.style.overscrollBehavior = "none";
    const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const content = viewport?.content;
    if (viewport) viewport.content = `${content}, viewport-fit=cover`;
    return () => {
      root.style.overflow = overflow;
      root.style.overscrollBehavior = overscrollBehavior;
      if (viewport && content !== undefined) viewport.content = content;
    };
  }, []);
}

/** Fallback mentre arriva il chunk 3D: CourtHUD non c'è ancora, quindi Esc va ascoltato qui. */
function ChunkLoading({ onSkip }: { onSkip: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onSkip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSkip]);
  return <CourtLoader progress={0} onSkip={onSkip} />;
}

function CourtOverlay({ onExit, onFail }: { onExit: (route: string) => void; onFail: () => void }) {
  // un lazy nuovo a ogni apertura: un download fallito non resta in cache in React
  const [Experience] = useState(() => lazy(importExperience));
  const [supported] = useState(hasWebGL);
  const skip = useCallback(() => onExit("/"), [onExit]);
  useFullscreenPage();

  useEffect(() => {
    if (!supported) onFail();
  }, [supported, onFail]);

  return (
    <div
      data-testid="court-overlay"
      role="region"
      aria-label="Piazzetta 3D"
      className="fixed inset-x-0 top-0 h-[100dvh] z-[9000] overflow-hidden overscroll-none touch-none select-none bg-[#141414]"
    >
      {supported && (
        <CourtErrorBoundary onError={onFail}>
          <Suspense fallback={<ChunkLoading onSkip={skip} />}>
            <Experience onExit={onExit} onFail={onFail} />
          </Suspense>
        </CourtErrorBoundary>
      )}
    </div>
  );
}

function FallbackNotice({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, 7000);
    return () => window.clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      role="status"
      className="fixed left-1/2 -translate-x-1/2 top-24 z-[190] w-[calc(100%-2rem)] max-w-md flex items-start gap-3 bg-zinc-950 border-2 border-brand-orange px-4 py-3 text-sm text-zinc-200 font-sans"
    >
      <p className="flex-1">La Piazzetta 3D non è disponibile in questo momento: ecco il sito classico.</p>
      <button type="button" onClick={onClose} aria-label="Chiudi avviso" className="text-zinc-400 hover:text-white">
        ✕
      </button>
    </div>
  );
}

/** Dissolvenza dopo la chiusura dell'overlay: il canvas è già smontato, resta solo il colore. */
function Curtain({ onDone }: { onDone: () => void }) {
  return (
    <motion.div
      aria-hidden="true"
      className="fixed inset-0 z-[9001] bg-[#141414] pointer-events-none"
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onAnimationComplete={onDone}
    />
  );
}

/**
 * Regole (DECISIONI D5):
 * - prima visita di "/" nella sessione → overlay sopra la Home;
 * - "/campo" → riapertura volontaria;
 * - tutti gli altri URL → mai il 3D (e nessun download di three).
 */
export function useIntroGate(): { active: boolean; element: ReactNode } {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [introDone, setIntroDone] = useState(isIntroDone);
  const [failed, setFailed] = useState(false);

  const onCampo = pathname === COURT_PATH;
  const active = onCampo || (pathname === "/" && !introDone);

  // appena l'overlay si chiude (a navigazione avvenuta) parte la dissolvenza
  const [wasActive, setWasActive] = useState(active);
  const [curtain, setCurtain] = useState(false);
  if (wasActive !== active) {
    setWasActive(active);
    setCurtain(!active);
  }
  const endCurtain = useCallback(() => setCurtain(false), []);

  // dopo un'uscita verso un'altra pagina, "/" torna a essere la Home classica
  useEffect(() => {
    if (!introDone && isIntroDone()) setIntroDone(true);
  }, [pathname, introDone]);

  const onExit = useCallback(
    (route: string) => {
      markIntroDone();
      if (route === pathname) setIntroDone(true);
      // da /campo si sostituisce la voce di cronologia: "indietro" non riapre il 3D
      else navigate(route, { replace: pathname === COURT_PATH });
    },
    [pathname, navigate],
  );

  const onFail = useCallback(() => {
    setFailed(true);
    onExit("/");
  }, [onExit]);

  const closeNotice = useCallback(() => setFailed(false), []);

  return {
    active,
    element: (
      <>
        {active && <CourtOverlay onExit={onExit} onFail={onFail} />}
        {!active && failed && <FallbackNotice onClose={closeNotice} />}
        {curtain && <Curtain onDone={endCurtain} />}
      </>
    ),
  };
}
