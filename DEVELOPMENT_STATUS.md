# DEVELOPMENT_STATUS — Esperienza 3D Piazzetta Madness

> Ultimo aggiornamento: 2026-11-30 sera (Team Leader)

## Fase corrente
**Fase 3 — checkpoint estetico APERTO** (screenshot pronti, in attesa di approvazione utente). Meccaniche e integrazione in verifica. Anteprima pubblica GitHub Pages attiva.

## Completato
- Analisi repository, branch, routing, asset, splash, API, dipendenze.
- Snapshot del prototipo del 20/11 (commit `08f32d5`) prima del redesign.
- Worktree ufficiale `../PM-official` (origin/boschi/main) e server locali :3000 / :3001.
- Installato `@react-three/drei` 10.7.9.
- Contratti del team: `frontend/src/features/interactive-court/` (config/hoops.ts, state/store.ts, README.md con ownership), stub dei moduli, route temporanea `/campo`.
- Documenti: CLAUDE.md, DECISIONI.md, questo file.

## In corso (agenti in background)
| Agente | Attività |
|---|---|
| 3d-environment-artist | Ricerca (RESEARCH_PIAZZETTA.md) + ricostruzione `environment/` |
| game-engineering | Camera, rotazione, mani, palla, 12 canestri, tiro auto/manuale, volo nella retina (`game/`) |
| design-ux | HUD, etichette 3D, tutorial, loader, overlay transizione, accessibilità (`ui/`) |
| web-engineering | IntroGate/sessione, /campo, fallback, preload, qualità, build, test (TEST_REPORT.md) |

## Da fare
- Checkpoint estetico con l'utente → Fase 4 integrazione → Fase 5 test e revisione critica.
- GAME_DESIGN.md (Team Leader, dai contributi degli agenti).

## Problemi noti
- Disco quasi pieno (1-2 GB liberi al 30/11, scende rapidamente): niente zip/asset pesanti, profili Chrome da cancellare dopo ogni screenshot. Se Vite resta senza spazio corrompe la cache deps → "Failed to fetch dynamically imported module": `rm -rf frontend/node_modules/.vite` e riavvio con `--force`.
- DB di produzione non raggiungibile in locale → le API passano dall'API di produzione (solo GET).

## Anteprima pubblica
https://francescomalaccari98.github.io/PiazzettaMadness/ — si aggiorna da sola a ogni `git push origin malaccari/main`
(workflow "Anteprima GitHub Pages", tab Actions del repo). Dettagli in CLAUDE.md e DECISIONI.md D7.
**Verificata online il 30/11 (commit 5aa7b04, run 46460625967):** desktop 1280x800 e iPhone emulato 390x844 touch —
esperienza 3D caricata, tiro su INFO → /info, tap su MATCHES → /match, refresh su /info, link diretto /giocatori con foto
dal dominio di produzione, Indietro senza 3D, solo richieste GET, robots Disallow, sitemap e redirect phpMyAdmin assenti.
Le route profonde rispondono HTTP 404 (fallback 404.html di Pages) ma la pagina si carica: comportamento atteso.
Problema noto: in produzione mancano gli endpoint `/api-web/editions`, `/winners`, `/assets/final-cup` usati dal redesign
302d8af → alcune sezioni (Winners, finale) mostrano dati parziali in anteprima; `/giocatori` ha una guardia.

## Server locali — comandi di avvio
Finestre tmux `pm-official` e `pm-3d`. Per riavviarli da zero:
```bash
R=~/Desktop/PiazzettaMadness
# versione ufficiale (crea il worktree solo la prima volta)
cd $R/PiazzettaMadness && git fetch origin boschi/main && git worktree add ../PM-official origin/boschi/main --detach
(cd $R/PM-official/frontend && npm ci)
# boschi/main non ha il proxy /api-web nel suo vite.config: si usa un config LOCALE non tracciato
# ($R/PM-official/frontend/vite.local.config.ts, importa vite.config e aggiunge il proxy verso l'API di produzione)
tmux new-window -d -n pm-official "cd $R/PM-official/frontend && npx vite --config vite.local.config.ts --port=3000 --strictPort --host=0.0.0.0"
# versione 3D
tmux new-window -d -n pm-3d "cd $R/PiazzettaMadness/frontend && VITE_BACKEND_URL=https://www.piazzettamadness.it npx vite --port=3001 --strictPort --host=0.0.0.0"
```
Aggiornare la versione ufficiale: `cd $R/PM-official && git fetch origin && git checkout --detach origin/boschi/main`.
- http://localhost:3000 — ufficiale · http://localhost:3001 — 3D · http://localhost:3001/campo — esperienza diretta (`?view=0..3`).

## Ultimi commit
- `5aa7b04` Docs GAME_DESIGN/TEST_REPORT · `998bd48` Anteprima GitHub Pages · `51cd01d` fix uscita dopo canestro
- `08f32d5` WIP: snapshot prototipo campo 3D

## Risultati test
Vedi TEST_REPORT.md (in compilazione da web-engineering).
