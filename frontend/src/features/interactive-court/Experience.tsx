// Root dell'esperienza 3D. Owner: web-engineering (prima versione: Team Leader).
// Caricato in lazy: three/fiber/drei finiscono in un chunk separato.
import { Suspense, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { PiazzettaVerde } from "./environment/PiazzettaVerde";
import { PlayerRig } from "./game/PlayerRig";
import { NavigationHoops } from "./game/NavigationHoops";
import { CourtHUD } from "./ui/CourtHUD";
import { TransitionOverlay } from "./ui/TransitionOverlay";
import { courtActions, courtStore, useCourtStore } from "./state/store";
import { findHoop, PLAYER_EYE } from "./config/hoops";

function readDebugParams() {
  const p = new URLSearchParams(window.location.search);
  const view = Number(p.get("view"));
  return { view: Number.isInteger(view) && view >= 0 && view < 4 ? view : 0 };
}

export default function InteractiveCourtExperience({ onExit }: { onExit: (route: string) => void }) {
  const phase = useCourtStore(s => s.phase);
  const quality = useCourtStore(s => s.quality);

  useEffect(() => {
    const portrait = window.innerHeight > window.innerWidth;
    courtStore.reset({
      viewIndex: readDebugParams().view,
      isTouch: matchMedia("(pointer: coarse)").matches,
      portrait,
      reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      quality: portrait ? "medium" : "high",
    });
    const onResize = () => courtStore.set({ portrait: window.innerHeight > window.innerWidth });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Fine transizione → navigazione
  useEffect(() => {
    if (phase !== "done") return;
    const id = courtStore.get().targetHoopId;
    const route = (id && findHoop(id)?.hoop.route) || "/";
    onExit(route);
  }, [phase, onExit]);

  return (
    <div className="fixed inset-0 z-[9000] bg-[#0b1020] touch-none select-none" style={{ border: 0 }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 60, near: 0.05, far: 600, position: PLAYER_EYE }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={() => courtActions.ready()}
      >
        <Suspense fallback={null}>
          <PiazzettaVerde quality={quality} />
          <NavigationHoops />
          <PlayerRig />
        </Suspense>
      </Canvas>
      <CourtHUD onSkip={() => onExit("/")} />
      <TransitionOverlay />
    </div>
  );
}
