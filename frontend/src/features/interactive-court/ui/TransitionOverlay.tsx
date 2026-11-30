// Transizione "dentro la retina". Owner: design-ux.
// Un anello (il ferro) si stringe sullo schermo, fuori dall'anello la rete a rombi,
// e il finale è il colore di sfondo del sito: nessun lampo bianco.
import type { CSSProperties } from "react";
import { useCourtStore } from "../state/store";
import { DURATIONS, Z } from "./theme";
import "./ui.css";

export function TransitionOverlay() {
  const phase = useCourtStore(s => s.phase);
  const reduced = useCourtStore(s => s.reducedMotion);
  if (phase !== "transition" && phase !== "done") return null;
  return (
    <div
      className="pmx-ui pmx-transition"
      data-reduced={reduced || undefined}
      aria-hidden="true"
      style={
        {
          zIndex: Z.transition,
          "--pmx-dur": `${reduced ? DURATIONS.irisReduced : DURATIONS.iris}ms`,
          "--pmx-delay": `${reduced ? 0 : DURATIONS.irisDelay}ms`,
        } as CSSProperties
      }
    >
      {!reduced && (
        <>
          <div className="pmx-iris" />
          <div className="pmx-net" />
        </>
      )}
      <div className="pmx-solid" />
    </div>
  );
}
