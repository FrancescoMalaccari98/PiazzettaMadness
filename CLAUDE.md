# CLAUDE.md — Contesto operativo PiazzettaMadness

Sito del torneo di basket **Piazzetta Madness** (Piazzetta Verde, Porto Potenza Picena).
Produzione: https://www.piazzettamadness.it — hosting Aruba Linux (Apache + PHP 8 + MySQL 8).
Dettagli backend/DB: `CONTEXT.md`. Stato lavori: `DEVELOPMENT_STATUS.md`. Decisioni: `DECISIONI.md`.

## Branch
- `origin/boschi/main` = riferimento ufficiale del sito. **Mai modificarlo, mai fare merge verso di esso.**
- `malaccari/main` = branch di sviluppo/test (esperienza 3D). Tutti i commit vanno qui.
- Push su `origin/malaccari/main` autorizzato (30/11/2026) per l'anteprima GitHub Pages. Nessun altro push, nessun deploy su Aruba senza autorizzazione esplicita di Francesco.

## Architettura frontend
- React 19 + TypeScript, Vite 6, Tailwind v4 (tema in `src/index.css`), React Router 7, motion, lucide.
- Pagine in `src/pages/` (lazy in `src/App.tsx`), API via `src/lib/api.ts` su `/api-web/*`.
- **Esperienza 3D**: `src/features/interactive-court/` — three + @react-three/fiber + @react-three/drei.
  Configurazione menu a canestri UNICA in `config/hoops.ts`. Contratti e ownership: `src/features/interactive-court/README.md`.
  three.js è caricato solo in lazy quando serve l'esperienza: le altre pagine non lo scaricano.

## Ambienti locali (vedi DEVELOPMENT_STATUS.md per i comandi)
- :3000 → versione ufficiale (git worktree `../PM-official` su `origin/boschi/main`, detached)
- :3001 → versione sperimentale 3D (questo repo, `malaccari/main`)
- Entrambi fanno proxy di `/api-web` verso l'API di produzione **in sola lettura** (il frontend non fa POST/PUT/DELETE).
  Il DB MySQL di produzione non è raggiungibile dalla rete locale. Mai scrivere sul DB di produzione.

## Anteprima pubblica (GitHub Pages)
- URL: https://francescomalaccari98.github.io/PiazzettaMadness/ — anteprima SPERIMENTALE, non il sito ufficiale.
- Workflow `.github/workflows/preview-pages.yml`: a ogni push su `malaccari/main` → tsc + build con
  `VITE_BASE_PATH=/PiazzettaMadness/`, `VITE_API_URL=https://www.piazzettamadness.it`, `VITE_PREVIEW=true` → deploy Pages.
- `vite.config.ts`: `base` da `VITE_BASE_PATH` (default `/`); il plugin `pm-base-path-literals` antepone il base path
  alle stringhe `"/assets/…"`, `"/logo.png"`, `href="/…"` nel codice (solo se base ≠ `/`). Router: `basename` da `BASE_URL`.
  Nuovi riferimenti a file di `public/` possono restare assoluti (`"/assets/x.png"`): il plugin li gestisce.
- `src/preview.ts` (solo anteprima): blocca ogni richiesta non GET/HEAD, riscrive le immagini API `/img/…` sul dominio
  di produzione, `noindex`. `/scoreboard` e `/projection` disattivati. Il workflow rimuove sitemap, .htaccess e il
  redirect a phpMyAdmin, mette `robots.txt` Disallow e `404.html` (= index.html) per refresh/link diretti.
- In locale (:3000/:3001) e nella build per Aruba nulla cambia (base `/`, VITE_PREVIEW assente).

## Regole
- Niente credenziali nel repo (`backend/config/database.php` è gitignored).
- Niente audio nell'esperienza 3D. Niente asset protetti (marchi sponsor reali, foto altrui) incorporati.
- Build: `cd frontend && npm run build`; type check: `npm run lint` (tsc --noEmit).
- Zip per Aruba: contenuto di `dist/` alla root dello zip (non la cartella `dist/`).
- Test browser: Playwright MCP / Chrome DevTools MCP su localhost:3001.

## Team (sessione "piazzetta-madness-3d")
Team Leader (Opus) + 4 agenti Sonnet: 3d-environment-artist, game-engineering, design-ux, web-engineering.
Ownership dei file: tabella in `src/features/interactive-court/README.md`.
