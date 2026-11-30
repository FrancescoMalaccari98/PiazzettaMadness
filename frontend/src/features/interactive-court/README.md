# interactive-court — Contratti del team

Esperienza 3D in prima persona alla Piazzetta Verde: si naviga il sito tirando a canestro.
Documentazione di progetto: `/GAME_DESIGN.md`, `/DECISIONI.md`, `/RESEARCH_PIAZZETTA.md` (root repo).

## Stack
React 19 + TypeScript, three 0.187, @react-three/fiber 9, @react-three/drei 10, motion 12 (solo HUD HTML).
Nessun motore fisico: le traiettorie sono curve parametriche deterministiche (vedi DECISIONI.md).
Nessun audio. Nessuna dipendenza da servizi esterni (font e texture locali).

## Proprietà dei file (NON modificare file di altri owner: chiedi al Team Leader / all'owner)

| Percorso | Owner |
|---|---|
| `config/hoops.ts`, `state/store.ts`, `README.md` | Team Leader |
| `environment/**` (campo, alberi, bar, recinzioni, lampioni, cielo, luci, personaggi, materiali) | 3d-environment-artist |
| `game/**` (camera, rotazione, mani, palla, canestri interattivi + retine, tiro, traiettorie, volo di camera nella retina, input) | game-engineering |
| `ui/**` (HUD HTML, tutorial, loader, overlay transizione, `ui/world/HoopLabel.tsx` etichette 3D, `ui/theme.ts`) | design-ux |
| `Experience.tsx`, `IntroGate.tsx`, `session.ts`, `routePreload.ts`, `quality.ts`, `webgl.ts`, `src/App.tsx`, `src/components/Navigation.tsx`, `src/components/Footer.tsx`, test | web-engineering |

## Interfacce fra moduli (firma fissa; implementazione libera)

```ts
// environment/PiazzettaVerde.tsx  (artist)
export function PiazzettaVerde(props: { quality: QualityLevel }): JSX.Element
//   tutto lo scenario + cielo + nebbia + luci. NON include i canestri (li possiede game).
//   Esporta anche environment/palette.ts con i colori/materiali condivisi (game li può importare).

// game/PlayerRig.tsx  (game)
export function PlayerRig(): JSX.Element      // camera in prima persona, rotazione, mani, palla, input tiro, volo finale
// game/NavigationHoops.tsx  (game)
export function NavigationHoops(): JSX.Element // 12 canestri (2 reali + 10 mobili), retine, picking, comparsa per visuale

// ui/world/HoopLabel.tsx  (design-ux) — usato da game sopra ogni tabellone
export function HoopLabel(props: {
  hoop: HoopConfig;
  state: "idle" | "hover" | "target" | "inactive";
  /** 0..1, per la comparsa animata insieme al canestro */
  visibility: number;
}): JSX.Element
//   Origine = centro dell'etichetta; guarda verso +z locale (il giocatore). Larghezza max ~1.8 m.

// ui/CourtHUD.tsx  (design-ux) — overlay HTML sopra il canvas
export function CourtHUD(props: { onSkip: () => void }): JSX.Element
//   "Salta esperienza", controlli "Ruota per altri menu" ◀ ▶, indicatore visuale (4 pallini),
//   tutorial breve, messaggio canestro EXTRA, lista accessibile dei canestri (tastiera/screen reader).
// ui/CourtLoader.tsx  (design-ux)
export function CourtLoader(props: { progress: number; onSkip: () => void }): JSX.Element
// ui/TransitionOverlay.tsx (design-ux) — flash/iride brandizzato sopra il canvas durante phase "transition"
export function TransitionOverlay(): JSX.Element

// Experience.tsx  (web) — default export, caricato in lazy
export default function InteractiveCourtExperience(props: { onExit: (route: string) => void }): JSX.Element
```

## Stato
`state/store.ts`: `useCourtStore(sel)` in React, `courtStore.get()` dentro `useFrame`.
Azioni in `courtActions` (rotate, shoot, scored, startTransition, finish, ...). Le fasi sono documentate nel file.
Solo `shoot()` decide se un tiro parte: garantisce un solo tiro e nessun doppio click.

## Coordinate
Vedi fondo di `config/hoops.ts`. Metri, y in alto, origine al centro campo, +x = lato bar.

## Regole
- Niente audio. Niente asset protetti (loghi sponsor reali solo come testo generico, mai Forst ecc.).
- Geometrie condivise e materiali riusati, instancing per elementi ripetuti, niente `new Material` dentro render.
- Ogni useFrame deve essere O(1) senza allocazioni.
- `quality` (low/medium/high) da rispettare: ombre, n° personaggi, densità foglie.
- Mobile verticale è prioritario quanto desktop.
