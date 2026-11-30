// Root dell'esperienza 3D. Owner: web-engineering.
// Caricato in lazy: three/fiber/drei finiscono in un chunk separato.
// Il contenitore a schermo intero (e il fallback di caricamento) è in IntroGate.tsx.
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type RootState } from "@react-three/fiber";
import { PerformanceMonitor, useProgress } from "@react-three/drei";
import type { Material, Mesh } from "three";
import { AnimatePresence } from "motion/react";
import { PiazzettaVerde } from "./environment/PiazzettaVerde";
import { PlayerRig } from "./game/PlayerRig";
import { NavigationHoops } from "./game/NavigationHoops";
import { CourtHUD } from "./ui/CourtHUD";
import { CourtLoader } from "./ui/CourtLoader";
import { TransitionOverlay } from "./ui/TransitionOverlay";
import { courtActions, courtStore, useCourtStore } from "./state/store";
import { findHoop, PLAYER_EYE } from "./config/hoops";
import { initialQuality, lowerQuality, maxDpr } from "./quality";
import { preloadRoute } from "./routePreload";
import { releaseSceneResources } from "./releaseResources";

/** Stato iniziale dello store per questo montaggio. */
function initStore() {
  const params = new URLSearchParams(window.location.search);
  const view = Number(params.get("view"));
  courtStore.reset({
    viewIndex: Number.isInteger(view) && view >= 0 && view < 4 ? view : 0,
    isTouch: matchMedia("(pointer: coarse)").matches,
    portrait: window.innerHeight > window.innerWidth,
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    quality: initialQuality(),
  });
}

/** Sta dentro il Suspense: quando si monta, tutta la scena è caricata. */
function SceneReady() {
  const frames = useRef(0);
  useFrame(() => {
    // un paio di frame di margine per la compilazione degli shader
    if (frames.current < 3 && ++frames.current === 3) courtActions.ready();
  });
  return null;
}

/** Quando le ombre si accendono/spengono i materiali vanno ricompilati. */
function ShadowSync({ enabled }: { enabled: boolean }) {
  const scene = useThree(s => s.scene);
  const previous = useRef(enabled);
  useEffect(() => {
    if (previous.current === enabled) return;
    previous.current = enabled;
    scene.traverse(obj => {
      const material = (obj as Mesh).material as Material | Material[] | undefined;
      if (!material) return;
      for (const m of Array.isArray(material) ? material : [material]) m.needsUpdate = true;
    });
  }, [enabled, scene]);
  return null;
}

/** Hook di test, solo in sviluppo: window.__court. */
function DevHook() {
  const gl = useThree(s => s.gl);
  const scene = useThree(s => s.scene);
  const camera = useThree(s => s.camera);
  useEffect(() => {
    const w = window as Window & { __court?: Record<string, unknown> };
    w.__court = Object.assign(w.__court ?? {}, { store: courtStore, actions: courtActions, gl, scene, camera });
    return () => {
      delete w.__court;
    };
  }, [gl, scene, camera]);
  return null;
}

function LoadingScreen({ onSkip }: { onSkip: () => void }) {
  const progress = useProgress(s => s.progress);
  // monotona (drei può tornare indietro) e mai a 1 finché la scena non è pronta
  const shown = useRef(0);
  shown.current = Math.max(shown.current, Math.min(95, progress));
  return <CourtLoader progress={shown.current} onSkip={onSkip} />;
}

function useDocumentHidden() {
  const [hidden, setHidden] = useState(() => document.hidden);
  useEffect(() => {
    const onChange = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
  return hidden;
}

export default function InteractiveCourtExperience({
  onExit,
  onFail,
}: {
  onExit: (route: string) => void;
  /** errore irrecuperabile (contesto WebGL perso) */
  onFail?: () => void;
}) {
  // prima del primo render dei figli (non in un effect: arriverebbe dopo i loro)
  useState(initStore);
  const phase = useCourtStore(s => s.phase);
  const quality = useCourtStore(s => s.quality);
  const isTouch = useCourtStore(s => s.isTouch);
  const targetHoopId = useCourtStore(s => s.targetHoopId);
  const hidden = useDocumentHidden();
  const exited = useRef(false);
  const removeContextListener = useRef<(() => void) | null>(null);

  useEffect(() => {
    const onResize = () => courtStore.set({ portrait: window.innerHeight > window.innerWidth });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Layout effect del genitore: gira prima dello smontaggio del Canvas, a scena ancora intera
  const three = useRef<RootState | null>(null);
  useLayoutEffect(
    () => () => {
      const state = three.current;
      if (!state) return;
      state.setFrameloop("never"); // un frame in più ricaricherebbe le risorse appena liberate
      releaseSceneResources(state.scene);
    },
    [],
  );

  // va tolto PRIMA che R3F faccia forceContextLoss allo smontaggio
  useEffect(() => () => removeContextListener.current?.(), []);

  const exit = useCallback(
    (route: string) => {
      if (exited.current) return;
      exited.current = true;
      // uscendo, R3F forza la perdita del contesto: non deve sembrare un guasto
      removeContextListener.current?.();
      onExit(route);
    },
    [onExit],
  );
  const skip = useCallback(() => exit("/"), [exit]);

  // Tiro partito → precarica la pagina di destinazione durante l'animazione
  useEffect(() => {
    if (phase !== "shooting" || !targetHoopId) return;
    const route = findHoop(targetHoopId)?.hoop.route;
    if (route) preloadRoute(route);
  }, [phase, targetHoopId]);

  // Fine transizione → navigazione
  useEffect(() => {
    if (phase !== "done") return;
    const id = courtStore.get().targetHoopId;
    exit((id && findHoop(id)?.hoop.route) || "/");
  }, [phase, exit]);

  const shadows = quality !== "low";

  return (
    <div className="absolute inset-0">
      <Canvas
        // "percentage" = PCFShadowMap: il default PCFSoft è deprecato in three 0.187
        shadows={shadows ? "percentage" : false}
        dpr={[1, maxDpr(quality, isTouch)]}
        frameloop={hidden ? "never" : "always"}
        camera={{ fov: 60, near: 0.05, far: 600, position: PLAYER_EYE }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={state => {
          three.current = state;
          const { gl } = state;
          const canvas = gl.domElement;
          const onLost = (event: Event) => {
            event.preventDefault();
            // dopo un'uscita o a canvas già smontato (es. "indietro") è la normale
            // liberazione delle risorse, non un errore: niente ritorno forzato a "/"
            if (exited.current || !canvas.isConnected) return;
            onFail?.();
          };
          canvas.addEventListener("webglcontextlost", onLost);
          removeContextListener.current = () => canvas.removeEventListener("webglcontextlost", onLost);
        }}
      >
        <Suspense fallback={null}>
          <PiazzettaVerde quality={quality} />
          <NavigationHoops />
          <PlayerRig />
          <SceneReady />
        </Suspense>
        {/* misura solo a scena pronta: i singhiozzi del caricamento non contano */}
        {phase !== "loading" && !hidden && quality !== "low" && (
          <PerformanceMonitor
            // soglia: sotto ~45 fps su 60 Hz (o 50 su schermi veloci) si scende di un gradino
            bounds={refresh => (refresh > 90 ? [50, 90] : [45, 60])}
            onDecline={() => courtStore.set({ quality: lowerQuality(courtStore.get().quality) })}
          />
        )}
        <ShadowSync enabled={shadows} />
        {import.meta.env.DEV && <DevHook />}
      </Canvas>
      {/* sempre montato: in "loading" non disegna nulla ma ascolta già Esc */}
      <CourtHUD onSkip={skip} onNavigate={exit} />
      <AnimatePresence>{phase === "loading" && <LoadingScreen onSkip={skip} />}</AnimatePresence>
      <TransitionOverlay />
    </div>
  );
}
