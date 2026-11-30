// Overlay HTML sopra il canvas. Owner: design-ux.
// La tastiera dell'esperienza è gestita SOLO qui: ←/→ ruota e 1/2/3 tira (col focus), Esc salta.
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent, RefObject } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { HOOP_ROUTES, VIEWS, ALL_HOOPS, findHoop } from "../config/hoops";
import type { HoopConfig } from "../config/hoops";
import { courtActions, courtStore, useCourtStore } from "../state/store";
import { DURATIONS, Z } from "./theme";
import "./ui.css";

const SOON = "Nuova sezione in arrivo — presto disponibile";

/** "MATCHES" → "Matches", per testi letti ad alta voce. "3PTs" resta com'è. */
const spoken = (h: HoopConfig) => (/^\d/.test(h.label) ? h.label : h.label[0] + h.label.slice(1).toLowerCase());
const shortView = (name: string) => {
  const s = name.replace(/^Lato /, "");
  return s[0].toUpperCase() + s.slice(1);
};
const routeName = (route: string) => spoken(ALL_HOOPS.find(h => h.route === route)!);

/** Esc vale ovunque: è un tasto non stampabile, fuori dal perimetro di WCAG 2.1.4. */
function useEscape(onSkip: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || e.repeat) return;
      e.preventDefault();
      onSkip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSkip]);
}

function onGameKey(e: KeyboardEvent) {
  if (e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    courtActions.rotate(e.key === "ArrowRight" ? 1 : -1);
    return;
  }
  const slot = ["1", "2", "3"].indexOf(e.key);
  if (slot >= 0) {
    e.preventDefault();
    courtActions.shoot(VIEWS[courtStore.get().viewIndex].hoops[slot].id);
  }
}

/**
 * ←/→ e 1/2/3 attive solo col focus nel componente (WCAG 2.1.4): il listener sta sul
 * contenitore dell'esperienza, antenato comune di canvas e HUD, che riceve il focus.
 */
function useGameKeys(hud: RefObject<HTMLDivElement | null>, active: boolean) {
  useEffect(() => {
    const host = active ? hud.current?.parentElement : null;
    if (!host) return;
    host.tabIndex = -1;
    host.style.outline = "none"; // a tutto schermo: un anello di focus non indicherebbe nulla
    host.setAttribute("role", "group");
    host.setAttribute("aria-label", "Campo: frecce per ruotare, 1, 2 e 3 per tirare, Esc per saltare");
    host.addEventListener("keydown", onGameKey);
    host.focus({ preventScroll: true });
    return () => host.removeEventListener("keydown", onGameKey);
  }, [hud, active]);
}

function Tutorial() {
  const phase = useCourtStore(s => s.phase);
  const dismissed = useCourtStore(s => s.tutorialDismissed);
  const isTouch = useCourtStore(s => s.isTouch);
  const [held, setHeld] = useState(false);
  const visible = !dismissed && phase === "ready";

  // Una rotazione vale come "ho capito" (tiro e mira lo chiudono già nello store).
  useEffect(() => {
    if (phase === "rotating") courtActions.dismissTutorial();
  }, [phase]);

  useEffect(() => {
    if (!visible || held) return;
    const t = setTimeout(() => courtActions.dismissTutorial(), DURATIONS.tutorial);
    return () => clearTimeout(t);
  }, [visible, held]);

  if (!visible) return null;
  return (
    <>
      <section
        className="pmx-card pmx-tutorial"
        aria-label="Come si gioca"
        onPointerEnter={() => setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
      >
        <p className="pmx-tutorial-lead">Tira a canestro per esplorare Piazzetta Madness.</p>
        <p>{isTouch ? "Tocca un canestro oppure trascina la palla col dito." : "Clicca su un canestro oppure trascina la palla."}</p>
        <p>Ruota per scoprire altri menu.</p>
        <button type="button" className="pmx-close" aria-label="Chiudi le istruzioni" onClick={courtActions.dismissTutorial}>
          <X size={20} aria-hidden="true" />
        </button>
      </section>
      <div className="pmx-gesture" aria-hidden="true">
        <svg viewBox="0 0 64 80" width="58" height="72">
          <path
            d="M24 44V12a6 6 0 0 1 12 0v22l15 3.5c5 1.2 8 5.600 7 10.700L54 66c-1 6-6 10-12 10H33c-4 0-8-2-10.500-5L8 52c-3-4 2-10 7-7z"
            fill="#f5f1ea"
            stroke="#141414"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </>
  );
}

function SoonToast() {
  const id = useCourtStore(s => s.inactiveHoopId);
  useEffect(() => {
    if (!id) return;
    courtActions.dismissTutorial(); // un solo cartello alla volta
    const t = setTimeout(() => courtActions.clearInactive(), DURATIONS.toast);
    return () => clearTimeout(t);
  }, [id]);
  if (!id) return null;
  // L'annuncio per screen reader passa dalla regione live dell'HUD.
  return (
    <div className="pmx-card pmx-toast">
      <p>{SOON}</p>
      <button type="button" className="pmx-close" aria-label="Chiudi l'avviso" onClick={courtActions.clearInactive}>
        <X size={20} aria-hidden="true" />
      </button>
    </div>
  );
}

export function CourtHUD({ onSkip, onNavigate }: { onSkip: () => void; onNavigate?: (route: string) => void }) {
  const phase = useCourtStore(s => s.phase);
  const viewIndex = useCourtStore(s => s.viewIndex);
  const targetId = useCourtStore(s => s.targetHoopId);
  const inactiveId = useCourtStore(s => s.inactiveHoopId);
  const hoveredId = useCourtStore(s => s.hoveredHoopId);
  const dismissed = useCourtStore(s => s.tutorialDismissed);
  const hud = useRef<HTMLDivElement>(null);
  useEscape(onSkip);
  useGameKeys(hud, phase !== "loading");

  // Se il controllo a fuoco sparisce (X del tutorial o dell'avviso, menu inerte),
  // il focus torna al campo e le scorciatoie restano disponibili.
  useEffect(() => {
    if (document.activeElement === document.body) hud.current?.parentElement?.focus({ preventScroll: true });
  }, [phase, dismissed, inactiveId]);

  const view = VIEWS[viewIndex];
  const left = VIEWS[(viewIndex + VIEWS.length - 1) % VIEWS.length];
  const right = VIEWS[(viewIndex + 1) % VIEWS.length];
  const busy = phase === "shooting" || phase === "scored" || phase === "transition" || phase === "done";
  const canRotate = phase === "ready";

  const target = busy && targetId ? findHoop(targetId)?.hoop : null;
  const announcement = target
      ? `Tiro verso ${spoken(target)}…`
      : inactiveId
        ? SOON
        : `${view.name}. Canestri: ${view.hoops.map((h, i) => `${i + 1} ${spoken(h)}`).join(", ")}.`;

  const follow = (route: string) => (e: MouseEvent) => {
    if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    onNavigate(route);
  };

  // Durante il caricamento c'è solo CourtLoader (con il suo "Salta"); Esc resta attivo.
  if (phase === "loading") return null;

  return (
    <div ref={hud} className="pmx-ui pmx-hud" data-busy={busy || undefined} style={{ zIndex: Z.hud } as CSSProperties}>
      <header className="pmx-top">
        <img className="pmx-logo" src="/assets/logo.png" alt="Piazzetta Madness" width={52} height={52} draggable={false} />
        <button type="button" className="pmx-skip" onClick={onSkip}>
          Salta esperienza
          <kbd className="pmx-key" aria-hidden="true">Esc</kbd>
        </button>
      </header>

          <nav className="pmx-board pmx-dim" aria-label="Menu a canestri" inert={busy}>
            <div className="pmx-board-head">
              <h2 className="pmx-view-name">{view.name}</h2>
              <div className="pmx-segments" aria-hidden="true">
                {VIEWS.map(v => (
                  <span key={v.index} data-on={v.index === viewIndex || undefined} />
                ))}
              </div>
              <p className="pmx-hint">Ruota per altri menu</p>
            </div>
            <ul className="pmx-hoops">
              {view.hoops.map((h, i) => (
                // key per posizione: il focus resta sullo stesso tasto quando si ruota
                <li key={h.slot}>
                  <button
                    type="button"
                    data-hoop-id={h.id}
                    data-soon={!h.route || undefined}
                    data-lit={hoveredId === h.id || undefined}
                    aria-keyshortcuts={String(i + 1)}
                    onClick={() => courtActions.shoot(h.id)}
                    onPointerEnter={() => canRotate && courtActions.hover(h.id)}
                    onPointerLeave={() => canRotate && courtActions.hover(null)}
                    onFocus={() => canRotate && courtActions.hover(h.id)}
                    onBlur={() => canRotate && courtActions.hover(null)}
                  >
                    <kbd className="pmx-key">{i + 1}</kbd>
                    {h.live && <span className="pmx-live-dot" aria-hidden="true" />}
                    <span className="pmx-hoop-name">{h.label}</span>
                    {/* il nome accessibile inizia col testo visibile (WCAG 2.5.3) */}
                    <span className="pmx-sr">: {h.description}</span>
                  </button>
                </li>
              ))}
            </ul>
            {/* Navigazione senza 3D: invisibile finché non riceve il focus */}
            <ul className="pmx-all" aria-label="Tutte le pagine del sito">
              {HOOP_ROUTES.map(route => (
                <li key={route}>
                  <a href={route} onClick={follow(route)}>{routeName(route)}</a>
                </li>
              ))}
            </ul>
          </nav>

          <Tutorial />
          <SoonToast />

          <div className="pmx-rotate pmx-dim" inert={busy}>
            {([[-1, left, ChevronLeft, "a sinistra"], [1, right, ChevronRight, "a destra"]] as const).map(
              ([dir, dest, Icon, side]) => (
                <button
                  key={dir}
                  type="button"
                  className="pmx-turn"
                  data-dir={dir}
                  // aria-disabled e non disabled: il focus non si perde durante la rotazione
                  aria-disabled={!canRotate}
                  aria-label={`Ruota ${side}: ${dest.name}`}
                  onClick={() => courtActions.rotate(dir)}
                >
                  <span className="pmx-turn-face">
                    <Icon size={36} strokeWidth={3} aria-hidden="true" />
                  </span>
                  <span className="pmx-turn-dest">{shortView(dest.name)}</span>
                </button>
              ),
            )}
          </div>

      <p className="pmx-sr" role="status">{announcement}</p>
    </div>
  );
}
