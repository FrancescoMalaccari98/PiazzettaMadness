# TEST_REPORT — esperienza 3D Piazzetta Madness

Owner: web-engineering. Data: 30/11/2026. Ambiente: server di sviluppo Vite su `:3001`, Playwright MCP
(Chrome), API di produzione in sola lettura. **Nessun test sulla build di produzione né sull'anteprima
GitHub Pages, e nessun test su dispositivi fisici.**

Stato: **parziale**. I test si sono fermati più volte per disco pieno; vedi "Non eseguiti".

## Canestri e navigazione (dopo il fix di uscita, commit `51cd01d` e successivi)
Desktop 1280×800, clic reale del mouse sul ferro, partendo da `/privacy` → `/campo`.
Per ogni canestro: route giusta, canvas smontato, nessun avviso di fallback, "indietro" → `/privacy` senza 3D.

| Canestro | Route | Esito | Tempo clic → overlay chiuso |
|---|---|---|---|
| HOME (visuale 0) | `/` | OK | 7,7 s (primo della serie) |
| INFO | `/info` | OK | 4,3 s |
| MATCHES | `/match` | OK | 3,8 s |
| STATS | `/statistiche` | OK | 3,5 s |
| ROSTERS | `/giocatori` | OK (pagina non più bianca) | 4,0 s |
| LIVE | `/live` | OK | 3,6 s |
| PICS | `/foto` | OK (contenuto pagina scarno, non indagato) | 4,0 s |
| CREW | `/staff` | OK | 3,9 s |
| SPONSOR | `/sponsor` | OK | 3,9 s |
| 3PTs | `/3pt` | OK | 3,7 s |
| HOME (visuale 3) | `/` | OK | 3,6 s |
| EXTRA | nessuna | OK: resta su `/campo`, messaggio "presto disponibile" | — |

| Test | Esito |
|---|---|
| Intro su `/` → canestro INFO → indietro → Home classica; avanti → `/info` | OK |
| "Indietro" del browser a 3D aperto: torna a `/staff`, nessun avviso né rimbalzo | OK |
| Rotazione con frecce, 4 a destra e 4 a sinistra (visuali 1-2-3-0-3-2-1-0) | OK |
| Rotazione con un pulsante a schermo (un solo verso) | OK |
| Richieste `/api-web` | solo GET |

## Ingresso, sessione e fallback
Eseguiti **prima** del fix di uscita. Quel fix tocca l'uscita e la perdita di contesto: le righe
segnate con † andrebbero ripetute.

| Test | Esito |
|---|---|
| Prima visita di `/`: overlay 3D, niente nav né banner cookie | OK |
| "Salta" †: Home classica, canvas smontato, banner cookie dopo, scroll ripristinato | OK |
| Reload e nuova visita di `/` nella stessa sessione: niente 3D | OK |
| Riapertura dal link in barra → `/campo`; salta † ; indietro non riapre il 3D | OK |
| `/home` → `/` | OK |
| Esc a scena pronta † | OK |
| Salta (clic) ed Esc mentre il chunk 3D è ancora in download (rallentato di 4 s) | OK |
| sessionStorage bloccato: si apre e si salta | OK |
| WebGL assente su `/` e `/campo`: Home classica + avviso, nessun download del 3D | OK |
| Download del chunk 3D fallito: Home classica + avviso | OK |
| Contesto WebGL perso a scena aperta †: Home classica + avviso | OK |
| 19 URL diretti con reload: nessun overlay, nessun canvas, nessuna richiesta di three | OK |
| Back/forward fra pagine classiche: niente 3D | OK |

URL diretti provati: `/info /foto /statistiche /statistiche/classifiche /statistiche/rosters /match
/match/calendario /match/gironi /match/bracket /staff /live /scoreboard /projection /privacy /sponsor
/giocatori /3pt /winners /statistiche/slug-di-prova`.

Nota: durante un guasto reale del server di sviluppo (cache `.vite` corrotta per disco pieno) il
fallback ha riportato alla Home, come previsto.

Nota sul metodo: il primo giro non aveva rilevato il bug "ogni canestro torna a `/`" perché non tirava
e non controllava la comparsa dell'avviso. Il bug è stato trovato da game-engineering e design-ux.

## Mobile emulato (390×844, touch, DPR 2) — prima del fix di uscita
| Test | Esito |
|---|---|
| Intro: `isTouch`, portrait, qualità `medium`, DPR di rendering 1.5, nessuno scroll orizzontale | OK |
| Rotazione a 844×390 aggiorna `portrait` | OK |
| `viewport-fit=cover` presente solo a 3D aperto | OK |
| Salta con tap; riapertura dal menu mobile | OK |

Al primo accesso il banner cookie copre la parte bassa del menu mobile (il link 3D si tocca solo dopo
aver risposto al banner).

## Bundle (gzip) — DA RIMISURARE
Misurato con i moduli di gioco, ambiente e UI ancora a stub, quindi **il valore del chunk 3D è superato**.

| Chunk | Prima (`c0c27df`) | Con integrazione |
|---|---|---|
| `index` | 89,18 KB | 88,90 KB |
| `Experience` (solo 3D, include three) | — | 265,56 KB |

`index.html` non precarica il chunk 3D e `index`/`vendor-*` non contengono three.

## Console
- `THREE.Clock` deprecato (avviso dalle librerie).
- Preload di `/assets/campetto.webp` non usato quando si apre direttamente `/campo`.
- 404 dall'API di produzione (vedi sotto).

## Problemi aperti
1. **Rischio deploy del solo frontend**: in produzione mancano `/api-web/editions`, `/api-web/winners`
   e `/api-web/assets/final-cup` (404). `Players.tsx` ora ha una guardia; il resto delle funzioni che
   usano quegli endpoint resta senza dati. Il problema viene dal redesign, non dal 3D.
2. La barra di navigazione sfora in larghezza tra 768 e circa 1100 px anche senza il link 3D
   (preesistente). Il link "3D" in barra compare solo da 1280 px; sotto resta nel footer e nel menu mobile.
3. Avviso React "key" mancante in `Stats` (visto su `/statistiche/rosters`).
4. `optimizeDeps.include` per three/fiber/drei non ancora aggiunto a `vite.config.ts`.

## Non eseguiti
- FPS, draw call e memoria (anche dopo 3 aperture/chiusure).
- Tiro con trascinamento e tiro da tastiera (1/2/3) dopo il fix; tiro e swipe su touch.
- Verifica visiva di mani e canestri dopo la fusione delle geometrie.
- `prefers-reduced-motion`.
- Confronto visivo `:3000` / `:3001` (baseline per le pagine ridisegnate: `c0c27df`).
- Build di produzione aggiornata e anteprima GitHub Pages.
