import { CanvasTexture, SRGBColorSpace, RepeatWrapping } from "three";
import { mulberry32 } from "./random";

// Misure FIBA del campo (metri). Il campo della Piazzetta è un 28 x 15.
export const COURT_LENGTH = 28;
export const COURT_WIDTH = 15;

// Colori presi dal reel del drone (luce del tramonto).
const ORANGE = "#d8743f";
const YELLOW = "#e9b862";
const LINE = "rgba(255,255,255,0.92)";

/**
 * Disegna il campo su un canvas in coordinate "metri".
 * Il canvas è 2048x1024 ma viene mappato su un piano 28x15: la scala non uniforme
 * del canvas viene compensata dal piano, quindi i cerchi restano cerchi.
 */
export function createCourtTexture(): CanvasTexture {
  const W = 2048;
  const H = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  ctx.scale(W / COURT_LENGTH, H / COURT_WIDTH);
  // Origine al centro del campo: x lungo la lunghezza, y lungo la larghezza.
  ctx.translate(COURT_LENGTH / 2, COURT_WIDTH / 2);

  const L = COURT_LENGTH / 2;
  const Wd = COURT_WIDTH / 2;

  // Fondo arancio
  ctx.fillStyle = ORANGE;
  ctx.fillRect(-L, -Wd, COURT_LENGTH, COURT_WIDTH);

  const basketOffset = 1.575;
  const threeR = 6.75;
  const cornerY = Wd - 0.9;
  const cornerX = Math.sqrt(threeR * threeR - cornerY * cornerY);

  // Area da 3 punti (gialla) a entrambe le estremità
  for (const side of [-1, 1]) {
    const bx = side * (L - basketOffset);
    ctx.save();
    ctx.fillStyle = YELLOW;
    ctx.beginPath();
    const a = Math.atan2(cornerY, cornerX);
    if (side < 0) {
      ctx.moveTo(-L, -cornerY);
      ctx.lineTo(bx, -cornerY);
      ctx.arc(bx, 0, threeR, -a, a);
      ctx.lineTo(-L, cornerY);
    } else {
      ctx.moveTo(L, -cornerY);
      ctx.lineTo(bx, -cornerY);
      ctx.arc(bx, 0, threeR, Math.PI + a, Math.PI - a, true);
      ctx.lineTo(L, cornerY);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Cerchio di centrocampo pieno
  ctx.fillStyle = YELLOW;
  ctx.beginPath();
  ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Mezzelune laterali (minibasket) a metà campo sui lati lunghi
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(0, side * Wd, 3.6, side < 0 ? 0 : Math.PI, side < 0 ? Math.PI : Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }

  // ── Linee ─────────────────────────────────────────────
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 0.07;
  ctx.lineCap = "butt";

  // Perimetro e linea di metà campo
  ctx.strokeRect(-L, -Wd, COURT_LENGTH, COURT_WIDTH);
  ctx.beginPath();
  ctx.moveTo(0, -Wd);
  ctx.lineTo(0, Wd);
  ctx.stroke();

  // Cerchio centrale
  ctx.beginPath();
  ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
  ctx.stroke();

  for (const side of [-1, 1]) {
    const bx = side * (L - basketOffset);
    const base = side * L;
    const keyLen = 5.8;
    const keyHalf = 2.45;
    const ftX = base - side * keyLen;

    // Linea da 3 punti
    const a = Math.atan2(cornerY, cornerX);
    ctx.beginPath();
    ctx.moveTo(base, -cornerY);
    ctx.lineTo(bx, -cornerY);
    if (side < 0) ctx.arc(bx, 0, threeR, -a, a);
    else ctx.arc(bx, 0, threeR, Math.PI + a, Math.PI - a, true);
    ctx.lineTo(base, cornerY);
    ctx.stroke();

    // Area dei 3 secondi
    ctx.strokeRect(Math.min(base, ftX), -keyHalf, keyLen, keyHalf * 2);

    // Lunetta del tiro libero
    ctx.beginPath();
    ctx.arc(ftX, 0, 1.8, side < 0 ? -Math.PI / 2 : Math.PI / 2, side < 0 ? Math.PI / 2 : Math.PI * 1.5);
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([0.35, 0.3]);
    ctx.beginPath();
    ctx.arc(ftX, 0, 1.8, side < 0 ? Math.PI / 2 : -Math.PI / 2, side < 0 ? Math.PI * 1.5 : Math.PI / 2);
    ctx.stroke();
    ctx.restore();

    // Semicerchio di no-sfondamento
    ctx.beginPath();
    ctx.arc(bx, 0, 1.25, side < 0 ? -Math.PI / 2 : Math.PI / 2, side < 0 ? Math.PI / 2 : Math.PI * 1.5);
    ctx.stroke();

    // Vecchia area trapezoidale, sbiadita (si vede nel reel)
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 0.05;
    ctx.strokeRect(Math.min(base, ftX), -3, keyLen, 6);
    ctx.restore();
  }

  // Mezzelune laterali: arco + tacche tratteggiate
  for (const side of [-1, 1]) {
    const cy = side * Wd;
    const start = side < 0 ? 0 : Math.PI;
    const end = side < 0 ? Math.PI : Math.PI * 2;
    ctx.beginPath();
    ctx.arc(0, cy, 3.6, start, end);
    ctx.stroke();
    // Tacche radiali appena fuori dall'arco
    for (let i = 1; i < 10; i++) {
      const t = start + ((end - start) * i) / 10;
      const r0 = 3.85;
      const r1 = i % 2 === 0 ? 4.6 : 4.25;
      ctx.beginPath();
      ctx.moveTo(Math.cos(t) * r0, cy + Math.sin(t) * r0);
      ctx.lineTo(Math.cos(t) * r1, cy + Math.sin(t) * r1);
      ctx.stroke();
    }
  }

  // ── Usura e macchie: rendono il campo "vissuto" ─────────
  const rand = mulberry32(7);
  for (let i = 0; i < 260; i++) {
    const x = (rand() - 0.5) * COURT_LENGTH;
    const y = (rand() - 0.5) * COURT_WIDTH;
    const r = 0.2 + rand() * 1.4;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rand() < 0.5;
    g.addColorStop(0, dark ? "rgba(60,30,10,0.08)" : "rgba(255,240,210,0.07)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Grande macchia scura vicino a un angolo (visibile nel reel)
  const stain = ctx.createRadialGradient(10.5, -5.2, 0, 10.5, -5.2, 2.6);
  stain.addColorStop(0, "rgba(40,20,10,0.45)");
  stain.addColorStop(0.6, "rgba(40,20,10,0.18)");
  stain.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = stain;
  ctx.fillRect(7, -7.5, 7, 6);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Texture di rumore per prato/terra, ripetuta. */
export function createNoiseTexture(base: string, spots: string[], seed: number): CanvasTexture {
  const S = 256;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);
  const rand = mulberry32(seed);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = spots[Math.floor(rand() * spots.length)];
    ctx.globalAlpha = 0.15 + rand() * 0.25;
    const r = 1 + rand() * 6;
    ctx.beginPath();
    ctx.arc(rand() * S, rand() * S, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = tex.wrapT = RepeatWrapping;
  return tex;
}
