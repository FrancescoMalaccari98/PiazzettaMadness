import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Canvas } from "@react-three/fiber";
import { motion, AnimatePresence } from "motion/react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { CourtWorld } from "../court/CourtWorld";
import { CameraRig, introStartPose } from "../court/CameraRig";
import { STATIONS } from "../court/stations";

const INTRO_KEY = "pm-court-intro-seen";

function safeSession(get: () => string | null): string | null {
  try { return get(); } catch { return null; }
}

/** WebGL disponibile e animazioni non disattivate dall'utente. */
function canRender3D(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Link nascosti alla vista ma leggibili da Google e dagli screen reader. */
function SeoNav() {
  return (
    <nav aria-label="Menu principale" className="sr-only">
      <h1>Piazzetta Madness — torneo di basket 5vs5 a Porto Potenza Picena</h1>
      <ul>
        {STATIONS.map(s => (
          <li key={s.key}>
            <a href={s.path}>{s.label}</a>
            {s.children && (
              <ul>{s.children.map(c => <li key={c.path}><a href={c.path}>{c.name}</a></li>)}</ul>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Versione senza 3D: foto del campo e voci in elenco. */
function StaticCourt() {
  return (
    <div className="fixed inset-0 bg-brand-bg overflow-y-auto">
      <img src="/assets/campetto.webp" alt="" className="fixed inset-0 w-full h-full object-cover" style={{ filter: "brightness(0.35)" }} />
      <div className="relative z-10 min-h-full flex flex-col justify-center px-6 py-16 max-w-xl mx-auto">
        <img src="/assets/logo.png" alt="Piazzetta Madness" className="w-24 mb-8" />
        <ul className="space-y-6">
          {STATIONS.map(s => (
            <li key={s.key}>
              <Link to={s.path} className="font-display text-5xl uppercase text-white hover:text-brand-orange">{s.label}</Link>
              {s.children && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {s.children.map(c => (
                    <Link key={c.path} to={c.path} className="font-display text-xs uppercase tracking-widest text-brand-orange border border-brand-orange/50 px-3 py-1.5 hover:bg-brand-orange hover:text-white">
                      {c.name}
                    </Link>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function CourtLanding() {
  const navigate = useNavigate();
  const use3D = useMemo(canRender3D, []);

  // La discesa dal cielo parte solo alla prima apertura della sessione
  const [intro] = useState(() => !safeSession(() => sessionStorage.getItem(INTRO_KEY)));
  useEffect(() => {
    try { sessionStorage.setItem(INTRO_KEY, "1"); } catch { /* storage non disponibile */ }
  }, []);
  const [ready, setReady] = useState(!intro);
  const [skip, setSkip] = useState(false);
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [moving, setMoving] = useState(false);
  const [hasMoved, setHasMoved] = useState(false);
  const movingRef = useRef(false);

  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
  const portrait = typeof window !== "undefined" && window.innerHeight > window.innerWidth;
  const start = useMemo(() => (intro ? introStartPose().pos : null), [intro]);

  // La pagina del campo non scorre: blocca lo scroll del body finché è aperta
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const go = useCallback((next: number, direction: 1 | -1) => {
    if (!ready || movingRef.current) return;
    const n = (next + STATIONS.length) % STATIONS.length;
    if (n === index) return;
    movingRef.current = true;
    setMoving(true);
    setDir(direction);
    setIndex(n);
    setHasMoved(true);
  }, [ready, index]);

  const step = useCallback((delta: 1 | -1) => go(index + delta, delta), [go, index]);

  const jump = useCallback((target: number) => {
    const n = STATIONS.length;
    const fwd = (target - index + n) % n;
    go(target, fwd <= n / 2 ? 1 : -1);
  }, [go, index]);

  const onArrive = useCallback((kind: "intro" | "move") => {
    if (kind === "intro") setReady(true);
    movingRef.current = false;
    setMoving(false);
  }, []);

  // Rotella, tastiera e swipe
  useEffect(() => {
    if (!use3D) return;
    let acc = 0;
    let lastWheel = 0;
    const onWheel = (e: WheelEvent) => {
      const now = performance.now();
      if (now - lastWheel > 250) acc = 0;
      lastWheel = now;
      acc += e.deltaY;
      if (Math.abs(acc) > 60) {
        step(acc > 0 ? 1 : -1);
        acc = 0;
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowDown", "ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); step(1); }
      if (["ArrowUp", "ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); step(-1); }
      if (e.key === "Enter" && ready) navigate(STATIONS[index].path);
    };
    let touchY = 0;
    let touchX = 0;
    const onTouchStart = (e: TouchEvent) => { touchY = e.touches[0].clientY; touchX = e.touches[0].clientX; };
    const onTouchEnd = (e: TouchEvent) => {
      const dy = touchY - e.changedTouches[0].clientY;
      const dx = touchX - e.changedTouches[0].clientX;
      const d = Math.abs(dy) > Math.abs(dx) ? dy : dx;
      if (Math.abs(d) > 45) step(d > 0 ? 1 : -1);
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("keydown", onKey);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
    };
  }, [use3D, step, ready, index, navigate]);

  if (!use3D) {
    return (<><SeoNav /><StaticCourt /></>);
  }

  const station = STATIONS[index];

  return (
    <div
      className="fixed inset-0 bg-[#1b2433] text-white select-none overflow-hidden touch-none cursor-pointer"
      // Un click (o tap) in un punto qualsiasi della scena porta alla tappa successiva.
      // I click su link e pulsanti fanno invece la loro azione.
      onClick={e => {
        if ((e.target as HTMLElement).closest("a, button")) return;
        step(1);
      }}
    >
      <SeoNav />

      <Canvas
        shadows
        dpr={[1, isMobile ? 1.5 : 1.75]}
        camera={{ fov: portrait ? 68 : 50, near: 0.1, far: 6000, position: start ? [start.x, start.y, start.z] : STATIONS[0].camera }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        className="!absolute inset-0"
      >
        <CourtWorld shadowSize={isMobile ? 1024 : 2048} />
        <CameraRig index={index} dir={dir} intro={intro} skipIntro={skip} onArrive={onArrive} />
      </Canvas>

      {/* Sfumature per leggere bene le scritte sopra la scena */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(10,10,12,0.75),transparent_60%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/50 to-transparent" />

      {/* Logo grande durante la discesa, come nel reel */}
      <AnimatePresence>
        {!ready && (
          <motion.div
            key="intro-logo"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [0.85, 1, 1.04, 1.25] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 5.6, times: [0, 0.18, 0.6, 1], ease: "easeInOut" }}
          >
            <img src="/assets/logo.png" alt="" className="w-[58vw] max-w-[420px] drop-shadow-[0_8px_40px_rgba(0,0,0,0.45)]" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Barra in alto */}
      <div className="absolute top-0 inset-x-0 flex items-center justify-between px-5 sm:px-8 pt-5">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: ready ? 1 : 0 }} transition={{ duration: 0.6 }} className="flex items-center gap-3">
          <img src="/assets/logo.png" alt="" className="w-10 sm:w-12" />
          <div className="hidden sm:flex flex-col leading-none">
            <span className="font-display text-sm uppercase tracking-[0.15em]">Piazzetta</span>
            <span className="font-display text-sm uppercase tracking-[0.15em] text-brand-orange">Madness</span>
          </div>
        </motion.div>
        {ready ? (
          <Link to="/home" className="font-display text-[11px] sm:text-xs uppercase tracking-[0.2em] text-white/80 hover:text-brand-orange flex items-center gap-2">
            Vai al sito <ArrowRight size={14} />
          </Link>
        ) : (
          <button
            onClick={() => setSkip(true)}
            className="font-display text-[11px] sm:text-xs uppercase tracking-[0.2em] text-white/80 hover:text-brand-orange border border-white/30 px-3 py-1.5"
          >
            Salta
          </button>
        )}
      </div>

      {/* Voce del menu della tappa corrente */}
      <div className="absolute left-0 right-14 sm:right-auto bottom-0 px-5 sm:px-12 pb-20 sm:pb-16 max-w-3xl">
        <AnimatePresence mode="wait">
          {ready && !moving && (
            <motion.div
              key={station.key}
              initial={{ opacity: 0, y: dir > 0 ? 30 : -30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: dir > 0 ? -20 : 20, transition: { duration: 0.2 } }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="font-display text-xs sm:text-sm uppercase tracking-[0.3em] text-brand-orange mb-2 flex items-center gap-3">
                <span>{String(index + 1).padStart(2, "0")} / {String(STATIONS.length).padStart(2, "0")}</span>
                {station.live && (
                  <span className="inline-flex items-center gap-1.5 text-brand-live">
                    <span className="w-2 h-2 rounded-full bg-brand-live animate-pulse" /> Live
                  </span>
                )}
              </p>
              <Link
                to={station.path}
                className="group inline-flex items-end gap-4 font-display uppercase leading-[0.85] text-[64px] sm:text-[110px] md:text-[140px] tracking-[-2px] text-white hover:text-brand-orange transition-colors drop-shadow-[0_4px_24px_rgba(0,0,0,0.5)]"
              >
                {station.label}
                <ArrowRight className="mb-3 sm:mb-6 w-8 h-8 sm:w-12 sm:h-12 transition-transform group-hover:translate-x-2" />
              </Link>
              <p className="mt-3 text-sm sm:text-base text-white/80 max-w-md">{station.tagline}</p>

              {station.children && (
                <div className="flex flex-wrap gap-2 mt-5">
                  {station.children.map((c, i) => (
                    <motion.div
                      key={c.path}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.15 + i * 0.06 }}
                    >
                      <Link
                        to={c.path}
                        className="block font-display text-[11px] sm:text-xs uppercase tracking-[0.15em] px-3.5 py-2 bg-black/40 backdrop-blur-sm border border-white/25 hover:bg-brand-orange hover:border-brand-orange transition-colors"
                      >
                        {c.name}
                      </Link>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Tappe del giro: pallini laterali */}
      <motion.nav
        aria-label="Tappe del campo"
        initial={{ opacity: 0 }}
        animate={{ opacity: ready ? 1 : 0 }}
        className="absolute right-4 sm:right-8 top-1/2 -translate-y-1/2 flex flex-col gap-3 sm:gap-4"
      >
        {STATIONS.map((s, i) => (
          <button
            key={s.key}
            onClick={() => jump(i)}
            aria-label={`Vai a ${s.label}`}
            aria-current={i === index ? "true" : undefined}
            className="group flex items-center justify-end gap-3"
          >
            <span className={`hidden sm:block font-display text-[11px] uppercase tracking-[0.2em] transition-opacity ${i === index ? "opacity-100 text-brand-orange" : "opacity-0 group-hover:opacity-80"}`}>
              {s.label}
            </span>
            <span className={`block rounded-full transition-all ${i === index ? "w-3 h-3 bg-brand-orange" : "w-2 h-2 bg-white/60 group-hover:bg-white"}`} />
          </button>
        ))}
      </motion.nav>

      {/* Suggerimento iniziale */}
      <AnimatePresence>
        {ready && !hasMoved && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ delay: 0.8 }}
            className="pointer-events-none absolute bottom-5 inset-x-0 flex flex-col items-center gap-1 text-white/75"
          >
            <span className="font-display text-[10px] sm:text-[11px] uppercase tracking-[0.3em]">Scorri o clicca per muoverti nel campo</span>
            <motion.span animate={{ y: [0, 6, 0] }} transition={{ repeat: Infinity, duration: 1.4 }}>
              <ChevronDown size={18} />
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
