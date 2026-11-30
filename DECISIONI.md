# DECISIONI — Registro delle decisioni (esperienza 3D)

Formato: decisione · motivazione · alternative considerate · stato.

## D1 — Stack 3D: three + @react-three/fiber + @react-three/drei (2026-11-30)
- **Motivazione**: integrazione nativa nell'app React esistente, nessun nuovo framework; fiber e three erano già presenti dal prototipo del 20/11; drei serve per testo 3D con font locale e helper.
- **Alternative**: Babylon.js (secondo framework, bundle più pesante), three "vanilla" (più codice di colla con React), Spline/PlayCanvas (servizi esterni/pagati).
- **Stato**: approvata (Team Leader).

## D2 — Nessun motore fisico (niente Rapier) (2026-11-30)
- **Motivazione**: il requisito è "nessun tiro sbagliato" e navigazione deterministica. Una parabola parametrica con tempo di volo controllato + rotazione della palla + interazione col ferro/retina simulata è più affidabile, più leggera su mobile e sempre a segno.
- **Alternative**: Rapier (WASM ~600 KB, risultato non deterministico, va "truccato" comunque).
- **Stato**: approvata.

## D3 — Ambiente procedurale, niente Blender/GLB generati esternamente (2026-11-30)
- **Motivazione**: Blender non è installato e installarlo non porta vantaggi concreti; geometrie procedurali + texture su canvas = zero download di asset, stile cartoon controllato via codice, istanziamento facile, compatibile con Aruba. Si potranno sostituire singoli elementi con GLB in futuro.
- **Alternative**: GLB da Blender (tool non disponibile), asset store (licenze/coerenza stilistica).
- **Stato**: approvata.

## D4 — Integrazione dei 12 canestri nella piazzetta reale (2026-11-30)
- **Scelta**: i 2 canestri reali (testate del campo) restano fissi e sono i canestri centrali delle visuali 0 (lato bar → INFO) e 2 (lato opposto → CREW). Gli altri 10 sono **canestri mobili da torneo "Madness"** (tipo quelli del contest da tre punti), che emergono dal terreno/si accendono solo quando la loro visuale è attiva e rientrano quando si ruota. Così: la configurazione reale del campo è preservata, non si vedono mai più di 3 canestri attivi, e la "magia" è giustificata come allestimento del torneo.
- **Alternative**: 12 canestri fissi (falso e affollato), canestri olografici (stile sci-fi incoerente col cartoon sportivo), pannelli 2D (non è un vero tiro).
- **Stato**: approvata dal Team Leader, soggetta al checkpoint estetico.

## D5 — Ingresso: overlay sulla homepage `/` alla prima visita della sessione (2026-11-30)
- **Scelta**: la route `/` resta la homepage classica. Alla prima visita di `/` nella sessione (sessionStorage) si monta in overlay l'esperienza 3D (chunk lazy). "Salta esperienza" o un canestro HOME chiudono l'overlay; gli altri canestri navigano con React Router. Gli URL diretti (/live, /scoreboard, /projection, /statistiche/:slug, …) non vedono mai il 3D. Riapertura volontaria da `/campo` e da un link nel sito classico.
- **Sostituisce**: il prototipo del 20/11 (campo 3D sulla `/` e homepage spostata su `/home`) e la vecchia `SplashScreen` (doppia intro ridondante).
- **Stato**: approvata.

## D6 — Ambienti locali (2026-11-30)
- :3000 ufficiale tramite `git worktree` (`../PM-official`, detached su `origin/boschi/main`, nessuna duplicazione del repo), :3001 sperimentale. Proxy `/api-web` → API di produzione in sola lettura (DB non raggiungibile in locale; il frontend non esegue scritture).
- **Stato**: approvata.

## D7 — Anteprima pubblica su GitHub Pages da `malaccari/main` (2026-11-30)
- **Scelta**: GitHub Actions (build Vite con base `/PiazzettaMadness/`) → GitHub Pages, aggiornata a ogni push su `malaccari/main`. È un'anteprima sperimentale: il checkpoint estetico 3D resta aperto.
- **Dati**: API di produzione in sola lettura direttamente dal browser (verificato: CORS `*` su GET, preflight 204). Doppia protezione: il frontend non contiene scritture e `src/preview.ts` blocca comunque qualsiasi metodo diverso da GET/HEAD. Strumenti operativi (`/scoreboard`, `/projection`) disattivati nell'anteprima.
- **Base path**: plugin Vite che riscrive i percorsi assoluti verso `public/` invece di modificare ~35 riferimenti in 11 file di 4 owner diversi: centralizzato, nessun effetto in locale/Aruba. Immagini restituite dall'API (`/img/…`) riscritte sul dominio di produzione a livello di fetch (un solo punto).
- **Refresh/URL diretti**: `404.html` = `index.html` (GitHub Pages non ha rewrite). La risposta HTTP è 404 ma la pagina SPA si carica correttamente.
- **Alternative**: dati mock (meno realistici, da mantenere), HashRouter (URL diversi dal sito vero), branch `gh-pages` (più manuale).
- **Stato**: approvata (richiesta utente 30/11).
