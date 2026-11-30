# GAME_DESIGN — Piazzetta Madness, esperienza 3D di ingresso

> Ultimo aggiornamento: 2026-11-30 (Team Leader, dai contributi di game-engineering, design-ux, web-engineering)
> Stato: meccaniche implementate e in verifica; checkpoint estetico della piazzetta APERTO.

## Concept
Sei al centro del campetto della Piazzetta Verde (Porto Potenza Picena) in una sera d'estate, palla in mano.
Ogni canestro è una sezione del sito: per navigare tiri. Niente punteggio, niente errori: un canestro valido entra sempre.
Stile cartoon 3D sportivo, notturno, nessun audio.

## Visuali e canestri
Configurazione unica: `frontend/src/features/interactive-court/config/hoops.ts`.

| Visuale | Direzione | Sinistra | Centro | Destra |
|---|---|---|---|---|
| 0 · Lato bar (+x) | testata lato bar | HOME `/` | INFO `/info` (canestro reale) | MATCHES `/match` |
| 1 · Lato alberi (+z) | lato lungo | STATS `/statistiche` | ROSTERS `/giocatori` | LIVE `/live` |
| 2 · Lato strada (−x) | testata opposta | PICS `/foto` | CREW `/staff` (canestro reale) | SPONSOR `/sponsor` |
| 3 · Lato tribuna (−z) | lato lungo | 3PTs `/3pt` | HOME `/` | EXTRA (inattivo, "PRESTO") |

**Integrazione nella piazzetta reale (DECISIONI D4)**: i 2 canestri reali alle testate restano fissi. Gli altri 10 sono
canestri mobili da torneo "Madness" (base zavorrata, tabellone bordato arancio, imbottitura blu) che emergono dal terreno
solo quando la loro visuale è attiva e rientrano quando si ruota: mai più di 3 canestri attivi in vista.

## Camera
Prima persona, giocatore fermo al centro (occhi a 1.72 m). 4 visuali a 90°, rotazione reale della camera di 1.0 s con
easing smootherstep senza overshoot (0.35 s con movimento ridotto), lieve respiro. FOV verticale 56° in landscape, 78° in portrait.

## Layout canestri
Canestri reali: ferro a 12.4 m, 3.05 m. Mobili: laterali a ~2/3 della semiapertura orizzontale (max 35°), ferro a 2.85 m;
in portrait scala 0.8 e altezze sfalsate (centro 3.5 m, lati 2.55 m) perché i 3 canestri restino visibili e toccabili.
Etichetta 0.55 m sopra il tabellone.

## Tiro
- **A — automatico**: clic/tap su canestro, etichetta o area interattiva (hitbox generose).
- **B — manuale**: trascina la palla verso l'alto; assistenza mira sul canestro più allineato col gesto (entro 38°),
  traiettoria tratteggiata e canestro evidenziato. Gesto corto o verso il basso: la palla torna in mano, nessuna penalità.
- **Deterministico**: arco parametrico, volo 0.75–1.1 s, backspin; entra sempre. Lo store (`courtActions.shoot`)
  ammette un solo tiro e una sola navigazione: input bloccato da "shooting" fino alla fine.
- **EXTRA**: nessun tiro, il tabellone fa "no" e l'HUD mostra "Nuova sezione in arrivo — presto disponibile".

## Animazioni
Mani/avambracci cartoon (SkinnedMesh, 1 per mano) e palla con cuciture. Sequenza: riposo con respiro → caricamento
(0–0.17 s) → palla sopra la fronte (0.44) → estensione e rilascio (0.56) → polso a collo di cigno (0.72) → braccia fuori campo.
Retina: swish all'ingresso della palla, bagliore del ferro. Canestri mobili: emersione con piccolo rimbalzo.

## Transizione cinematografica
Swish + bagliore → 0.28 s di pausa → volo di camera di 1.4 s dentro la retina con FOV +18° → navigazione React Router.
Overlay (design-ux): un anello-ferro si chiude sulla rete da 0.85 a 1.3 s fino a #141414 (colore di fondo del sito), senza
schermate bianche. Durante il volo si precarica il chunk della pagina di destinazione. Movimento ridotto: dissolvenza 300 ms.

## HUD e interazioni (design-ux)
In alto logo, "Salta esperienza" (anche Esc) e il tabellone della visuale con i tre canestri selezionabili; ai lati in basso i
bottoni di rotazione con il nome della visuale di destinazione; la zona palla resta libera. Insegne 3D sopra i tabelloni in
stile segnapunti: normale, evidenziata (hover), accesa (bersaglio), tratteggiata "EXTRA / PRESTO"; punto verde su LIVE.
Tutorial non bloccante: "Tira a canestro per esplorare Piazzetta Madness." / "Clicca su un canestro oppure trascina la palla."
(mobile: "Tocca…") / "Ruota per scoprire altri menu."; si chiude dopo ~6.5 s, al primo tiro o rotazione, con la X o all'avviso EXTRA.
Caricamento: logo, barra con palla, "Stiamo accendendo i fari della Piazzetta…", Salta sempre attivo.

## Input
- Desktop: clic sui canestri, drag della palla, bottoni ◀ ▶, tastiera.
- Tastiera: ←/→ ruotano e 1/2/3 tirano quando il focus è sull'esperienza (lo riceve all'avvio, WCAG 2.1.4); Esc salta ovunque.
- Mobile verticale: tap sui canestri, drag della palla col dito, swipe orizzontale per ruotare, bottoni grandi ai lati;
  `touch-action: none` e niente scroll involontario; margini `max(12px, env(safe-area-inset-*))`.

## Accessibilità
Annunci aria-live di visuale e tiro; elenco di link a tutte le pagine senza 3D; bottoni HUD ≥ 44 px; contrasto HUD ≥ 5.6:1
(Lighthouse accessibility 100 su desktop); nome accessibile dei tasti coerente col testo visibile (WCAG 2.5.3);
prefers-reduced-motion → animazioni ridotte o in dissolvenza.

## Gestione sessione (web-engineering)
L'esperienza compare in overlay alla prima visita di `/` nella sessione (sessionStorage `pm-court-intro-done`, con ripiego
in memoria se lo storage è bloccato). Salta, Esc o un canestro la segnano completata. `/campo` la riapre (link "3D" nella
navigazione); uscendo da lì la voce di cronologia è sostituita, così Indietro non la riapre. Gli URL diretti (/live,
/scoreboard, /projection, /statistiche/:slug, …) non mostrano il 3D e non scaricano three.js.

## Fallback
Senza WebGL, con download del chunk fallito, errore di render o contesto WebGL perso si va alla Home classica con un avviso
temporaneo; il chunk 3D non viene scaricato se WebGL manca. La perdita di contesto dovuta allo smontaggio volontario è ignorata.
Con prefers-reduced-motion l'esperienza resta disponibile con transizioni semplificate.

## Qualità e prestazioni
Qualità iniziale low/medium/high dal dispositivo, abbassata automaticamente se gli fps calano (PerformanceMonitor); DPR
massimo 2 desktop / 1.5 mobile; niente ombre su low; rendering sospeso a scheda nascosta.
Draw call misurate (Chrome headless 1280x800): scena intera 63–69 (high), 54–59 (low); solo ambiente 24–26 / 19–21.
