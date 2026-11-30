// Schermata di caricamento. Owner: design-ux.
import { motion } from "motion/react";
import type { CSSProperties } from "react";
import { Z } from "./theme";
import "./ui.css";

export function CourtLoader({ progress, onSkip }: { progress: number; onSkip: () => void }) {
  // progress arriva in 0..100 (useProgress di drei); importato nel bundle principale: niente three qui.
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress / 100)) : 0;
  const pct = Math.round(p * 100);
  return (
    <motion.div
      className="pmx-ui pmx-loader"
      style={{ zIndex: Z.loader, "--pmx-p": p } as CSSProperties}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <header className="pmx-top">
        <span />
        <button type="button" className="pmx-skip" onClick={onSkip}>
          Salta esperienza
        </button>
      </header>
      <div className="pmx-loader-body">
        <img src="/assets/logo.png" alt="Piazzetta Madness" width={180} height={180} draggable={false} />
        <div
          className="pmx-bar"
          role="progressbar"
          aria-label="Caricamento del campo"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
        >
          <span className="pmx-bar-fill" />
          <span className="pmx-bar-ball" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="30" height="30">
              <circle cx="16" cy="16" r="14" fill="#ea6324" stroke="#141414" strokeWidth="2.5" />
              <path d="M2 16h28M16 2v28M6 6c7 5 7 15 0 20M26 6c-7 5-7 15 0 20" fill="none" stroke="#141414" strokeWidth="1.8" />
            </svg>
          </span>
        </div>
        <p role="status">Stiamo accendendo i fari della Piazzetta…</p>
      </div>
    </motion.div>
  );
}
