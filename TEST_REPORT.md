# TEST_REPORT — esperienza 3D Piazzetta Madness

Owner: web-engineering. Data: 30/11/2026. Ambiente: server di sviluppo Vite su `:3001`, Playwright MCP
(Chrome 158, Apple M1), API di produzione in sola lettura. Memoria, bundle e confronto visivo sono
misurati sulla build di produzione (`vite preview`). **Nessun test sull'anteprima GitHub Pages né su
dispositivi fisici o browser diversi da Chrome.**

Stato: i test elencati sono stati eseguiti; quanto manca è in "Non eseguiti".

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
Le righe segnate con † sono state ripetute dopo il fix di uscita (stesso esito).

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

## Mobile emulato (390×844, touch, DPR 2)
| Test | Esito |
|---|---|
| Intro: `isTouch`, portrait, qualità `medium`, DPR di rendering 1.5, nessuno scroll orizzontale | OK |
| Rotazione a 844×390 aggiorna `portrait` | OK |
| `viewport-fit=cover` presente solo a 3D aperto | OK |
| Salta con tap; riapertura dal menu mobile | OK |

Al primo accesso il banner cookie copre la parte bassa del menu mobile (il link 3D si tocca solo dopo
aver risposto al banner).

## Meccaniche (dopo il fix di uscita)
| Test | Esito |
|---|---|
| Tiro da tastiera (`2`) → `/info`, nessun avviso | OK |
| Tiro con trascinamento del mouse → `/match` | OK |
| Touch: swipe nei due versi cambia visuale (0 → 1 → 0) | OK |
| Touch: trascinamento della palla → `/info` | OK |
| Touch: tap sul canestro → `/info` | OK |
| `prefers-reduced-motion`: flag attivo, tiro → `/info` in 2,4 s | OK |
| Skip ed Esc durante il download del chunk e a scena pronta | OK |
| Contesto WebGL perso: Home classica + avviso | OK |
| Mani, palla e canestri a schermo dopo la fusione delle geometrie (screenshot desktop, visuale 0) | OK |

Gli eventi touch sono sintetici (CDP): non sostituiscono la prova su un telefono.

## FPS e draw call
`requestAnimationFrame`, 10 s per visuale; rotazione = 4 passi; tiro = dal clic/tap all'inizio della transizione.

| Scenario | FPS | p95 / max frame | Draw call | Triangoli max | Qualità / DPR |
|---|---|---|---|---|---|
| Desktop 1280×800, 4 visuali | 60 | 17,4 / 18 ms | 63–69 | 281 k | high / 1 |
| Desktop, rotazione | 60 | 17,4 / 18 ms | 47–69 | 281 k | high / 1 |
| Desktop, tiro | 60 | 17,6 / 18 ms | 58–66 | 281 k | high / 1 |
| 390×844, CPU 4×, 4 visuali | 60 | 17,6 / 18 ms | 59–63 | 189 k | medium / 1.5 |
| 390×844, CPU 4×, rotazione | 59,3 | 17,6 / 33 ms | 33–64 | 189 k | medium / 1.5 |
| 390×844, CPU 4×, tiro | 59 | 17,5 / 51 ms | 54–62 | 190 k | medium / 1.5 |

Limiti: il rallentamento 4× riguarda solo la CPU, la GPU resta quella di un M1, quindi **questi numeri
non dicono come va su un telefono di fascia bassa**. Draw call lette da `gl.info.render.calls` (non ho
verificato se include il passaggio delle ombre). Misure fatte sul server di sviluppo.

## Memoria (build di produzione, aperture/chiusure di `/campo` senza reload, dopo garbage collection)
**Trovata e corretta una perdita**: ogni chiusura lasciava in memoria overlay e canvas (+115 nodi DOM,
+19 listener, ~0,45 MB a ciclo, 8 overlay staccati dopo 8 cicli). Il confronto senza 3D non cresceva.
Causa: le risorse three condivise a livello di modulo conservavano i listener `dispose` del renderer.
Correzione: `releaseResources.ts`, richiamato alla chiusura da `Experience.tsx`.

| | Heap (MB) | Nodi DOM | Listener |
|---|---|---|---|
| Home, mai aperto il 3D | 3,3 | 382 | 190 |
| Dopo 1 ciclo (chunk caricato) | 9,1 | 507 | 217 |
| Dopo 8 cicli | 10,8 | 507 | 217 |

Nodi e listener sono stabili. L'heap sale ancora di poco (circa 0,1 MB negli ultimi cicli). Sul server di
sviluppo, prima del fix, i contesti WebGL risultavano tutti rilasciati dopo la chiusura; a scena aperta
36 geometrie, 19 texture e 27 programmi, identici al primo e al sesto ciclo.

## Bundle (gzip), build normale con base `/`
| Chunk | Prima (`c0c27df`) | Dopo |
|---|---|---|
| `index` | 89,18 KB | 89,72 KB |
| CSS | 12,92 KB | 15,25 KB |
| `Experience` (solo 3D, include three) | — | 277,99 KB |

`index.html` non precarica il chunk 3D; `index` e `vendor-*` non contengono three. Nessun `vendor-three`
separato: il chunk lazy basta.

## Regressioni visive (build di produzione, animazioni ridotte, fascia 100–800 px, senza barra)
Confronto con `c0c27df` (redesign senza 3D), desktop 1280:

- **Identiche (0% di pixel diversi)**: `/`, `/info`, `/match`, `/statistiche`, `/staff`, `/sponsor`, `/live`,
  `/3pt`, `/winners`, `/privacy`, `/foto` (con 9 s di attesa per le immagini; con 3 s differiva per il caricamento).
- `/giocatori`: diversa perché in `c0c27df` la pagina va in errore (bianca); la guardia la corregge.
- A 390 px identiche: `/`, `/info`, `/match`, `/statistiche`, `/live`, `/staff`.

Confronto con la versione ufficiale `:3000` (server di sviluppo, con dati): `/info` e `/privacy` identiche;
`/`, `/match`, `/statistiche`, `/giocatori`, `/staff`, `/sponsor` differiscono (4–13% nella fascia
confrontata, spesso anche in altezza). Sono le pagine del redesign `302d8af`, precedente al 3D.
Le differenze non sono state esaminate una per una.

## Console
- `THREE.Clock` deprecato (avviso dalle librerie).
- Preload di `/assets/campetto.webp` non usato quando si apre direttamente `/campo`.
- 404 dall'API di produzione (vedi sotto).

## Problemi aperti
1. **Rischio deploy del solo frontend**: in produzione mancano `/api-web/editions`, `/api-web/winners`
   e `/api-web/assets/final-cup` (404). `Players.tsx` ora ha una guardia; le funzioni che usano quegli
   endpoint restano senza dati. Il problema viene dal redesign, non dal 3D.
2. La barra di navigazione sfora in larghezza tra 768 e circa 1100 px anche senza il link 3D
   (preesistente). Il link "3D" in barra compare solo da 1280 px; sotto resta nel footer e nel menu mobile.
3. Avviso React "key" mancante in `Stats` (visto su `/statistiche/rosters`).
4. `optimizeDeps.include` per three/fiber/drei non aggiunto a `vite.config.ts` (riguarda solo lo sviluppo).

## Non eseguiti
- Anteprima GitHub Pages.
- Dispositivi fisici, Safari, Firefox.
- Test automatici ripetibili: le prove sono script Playwright eseguiti a mano, non salvati nel repo.
