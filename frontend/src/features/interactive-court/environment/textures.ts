// Texture disegnate su canvas: nessun download di asset (solo font e logo del progetto).
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { PALETTE } from "./palette";
import { mulberry32 } from "./bake";

/** Estensione del pavimento sportivo: campo 28x15 + bordo blu. */
export const FLOOR_W = 32.4;
export const FLOOR_D = 20;

function canvas(w: number, h: number) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return { el, ctx: el.getContext("2d")! };
}

function toTexture(el: HTMLCanvasElement, anisotropy = 4) {
  const t = new CanvasTexture(el);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

export function courtTexture(size: 2048 | 1024): CanvasTexture {
  const W = size;
  const H = Math.round((size * FLOOR_D) / FLOOR_W);
  const { el, ctx } = canvas(W, H);
  ctx.scale(W / FLOOR_W, H / FLOOR_D);
  ctx.translate(FLOOR_W / 2, FLOOR_D / 2); // origine al centro, x = lunghezza, y = z mondo

  const L = 14;
  const Wd = 7.5;
  const bo = 1.575; // centro ferro dalla linea di fondo
  const R3 = 6.75;
  const cornerY = Wd - 0.9;
  const cornerA = Math.asin(cornerY / R3);

  ctx.fillStyle = PALETTE.courtBlue;
  ctx.fillRect(-FLOOR_W / 2, -FLOOR_D / 2, FLOOR_W, FLOOR_D);
  ctx.fillStyle = PALETTE.courtOrange;
  ctx.fillRect(-L, -Wd, 28, 15);

  const arc3 = (side: number) => {
    const bx = side * (L - bo);
    ctx.beginPath();
    ctx.moveTo(side * L, -cornerY);
    ctx.lineTo(bx, -cornerY);
    if (side < 0) ctx.arc(bx, 0, R3, -cornerA, cornerA);
    else ctx.arc(bx, 0, R3, Math.PI + cornerA, Math.PI - cornerA, true);
    ctx.lineTo(side * L, cornerY);
  };
  const circle = (x: number, y: number, r: number, a0 = 0, a1 = Math.PI * 2) => {
    ctx.beginPath();
    ctx.arc(x, y, r, a0, a1);
  };

  // campiture gialle
  ctx.fillStyle = PALETTE.courtYellow;
  for (const side of [-1, 1]) {
    arc3(side);
    ctx.closePath();
    ctx.fill();
  }
  circle(0, 0, 1.8);
  ctx.fill();
  for (const side of [-1, 1]) {
    circle(0, side * Wd, 3.3, side < 0 ? 0 : Math.PI, side < 0 ? Math.PI : Math.PI * 2);
    ctx.fill();
  }

  // linee dei campi trasversali (sbiadite, visibili nella foto)
  ctx.strokeStyle = "rgba(90,105,140,0.55)";
  ctx.lineWidth = 0.05;
  ctx.strokeRect(-9, -4.5, 18, 9);
  ctx.beginPath();
  ctx.moveTo(-3, -4.5);
  ctx.lineTo(-3, 4.5);
  ctx.moveTo(3, -4.5);
  ctx.lineTo(3, 4.5);
  ctx.stroke();

  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 0.075;
  ctx.strokeRect(-L, -Wd, 28, 15);
  ctx.beginPath();
  ctx.moveTo(0, -Wd);
  ctx.lineTo(0, Wd);
  ctx.stroke();
  circle(0, 0, 1.8);
  ctx.stroke();

  for (const side of [-1, 1]) {
    const base = side * L;
    const ft = side * (L - 5.8);
    const bx = side * (L - bo);
    arc3(side);
    ctx.stroke();
    ctx.strokeRect(Math.min(base, ft), -2.45, 5.8, 4.9);
    const inward = side < 0 ? [-Math.PI / 2, Math.PI / 2] : [Math.PI / 2, Math.PI * 1.5];
    circle(ft, 0, 1.8, inward[0], inward[1]);
    ctx.stroke();
    circle(bx, 0, 1.25, inward[0], inward[1]);
    ctx.stroke();
    // tacche ai lati dell'area
    for (const d of [1.75, 2.6, 3.6, 4.6]) {
      for (const sy of [-1, 1]) {
        ctx.fillStyle = PALETTE.line;
        ctx.fillRect(side * (L - d) - 0.06, sy * 2.45 + (sy > 0 ? 0 : -0.18), 0.12, 0.18);
      }
    }
    // semicerchi laterali con tratteggi radiali
    const cy = side * Wd;
    const a0 = side < 0 ? 0 : Math.PI;
    circle(0, cy, 3.3, a0, a0 + Math.PI);
    ctx.stroke();
    for (let i = 1; i < 10; i++) {
      const t = a0 + (Math.PI * i) / 10;
      ctx.beginPath();
      ctx.moveTo(Math.cos(t) * 3.65, cy + Math.sin(t) * 3.65);
      ctx.lineTo(Math.cos(t) * 4.15, cy + Math.sin(t) * 4.15);
      ctx.stroke();
    }
  }

  // grana della resina + usura
  const rand = mulberry32(7);
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = rand() < 0.5 ? "rgba(0,0,0,0.07)" : "rgba(255,255,255,0.06)";
    ctx.fillRect((rand() - 0.5) * FLOOR_W, (rand() - 0.5) * FLOOR_D, 0.05, 0.05);
  }
  for (let i = 0; i < 90; i++) {
    const x = (rand() - 0.5) * 28;
    const y = (rand() - 0.5) * 15;
    const r = 0.3 + rand() * 1.4;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() < 0.5 ? "rgba(70,30,10,0.07)" : "rgba(255,240,200,0.08)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // luce dei fari "cotta": calda al centro, bordi in penombra
  ctx.save();
  ctx.scale(1, FLOOR_D / FLOOR_W);
  const light = ctx.createRadialGradient(0, 0, 3, 0, 0, FLOOR_W * 0.62);
  light.addColorStop(0, "rgba(255,236,190,0.10)");
  light.addColorStop(0.55, "rgba(0,0,0,0)");
  light.addColorStop(1, "rgba(6,10,35,0.38)");
  ctx.fillStyle = light;
  ctx.fillRect(-FLOOR_W, -FLOOR_W, FLOOR_W * 2, FLOOR_W * 2);
  ctx.restore();

  return toTexture(el, 16);
}

/** Terreno attorno: erba/terra con alone illuminato attorno al campo. Copre SIZE x SIZE metri. */
export const GROUND_SIZE = 90;
export function groundTexture(): CanvasTexture {
  const S = 1024;
  const { el, ctx } = canvas(S, S);
  const k = S / GROUND_SIZE;
  const X = (x: number) => S / 2 + x * k;
  const rand = mulberry32(11);
  ctx.fillStyle = "#38462a";
  ctx.fillRect(0, 0, S, S);

  const blotch = (cx: number, cz: number, rx: number, rz: number, color: string, n: number, r: number) => {
    ctx.fillStyle = color;
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.arc(X(cx + (rand() - 0.5) * rx), X(cz + (rand() - 0.5) * rz), (0.1 + rand() * r) * k, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  blotch(0, 0, 90, 90, "rgba(25,40,18,0.35)", 900, 0.8);
  blotch(0, 0, 90, 90, "rgba(95,110,55,0.25)", 900, 0.5);
  // terra battuta nella zona bar (+x) e lungo la recinzione
  ctx.fillStyle = "#6d5a3e";
  ctx.fillRect(X(16.2), X(-12), 11 * k, 24 * k);
  ctx.fillRect(X(-19), X(-13), 36 * k, 26 * k);
  blotch(21.5, 0, 12, 24, "rgba(70,90,40,0.35)", 260, 0.5);
  blotch(0, 0, 44, 28, "rgba(40,28,16,0.18)", 700, 0.35);
  blotch(0, 0, 44, 28, "rgba(190,165,120,0.14)", 700, 0.15);
  // strada e marciapiede oltre il lato opposto (-x)
  ctx.fillStyle = "#34383f";
  ctx.fillRect(X(-31), 0, 6.5 * k, S);
  ctx.fillStyle = "#7d7a72";
  ctx.fillRect(X(-24.5), 0, 1.4 * k, S);
  ctx.fillStyle = "#cfc9a8";
  for (let z = -45; z < 45; z += 4) ctx.fillRect(X(-27.9), X(z), 0.18 * k, 2 * k);
  // vialetto blu d'accesso dall'angolo della porta gialla
  ctx.fillStyle = "#2b4a82";
  ctx.fillRect(X(-23.2), X(7.4), 7.2 * k, 2.4 * k);

  const fade = ctx.createRadialGradient(S / 2, S / 2, 14 * k, S / 2, S / 2, 44 * k);
  fade.addColorStop(0, "rgba(5,10,30,0)");
  fade.addColorStop(1, "rgba(5,10,30,0.7)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, S, S);
  return toTexture(el);
}

/** Maglia della rete metallica (alpha). */
export function netTexture(): CanvasTexture {
  const { el, ctx } = canvas(64, 64);
  ctx.strokeStyle = "rgba(190,205,220,0.95)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(64, 64);
  ctx.moveTo(64, 0);
  ctx.lineTo(0, 64);
  ctx.stroke();
  const t = toTexture(el);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/** Alone morbido per fari, lampadine, luna. */
export function glowTexture(): CanvasTexture {
  const { el, ctx } = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,255,255,0.55)");
  g.addColorStop(0.5, "rgba(255,255,255,0.12)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return toTexture(el, 1);
}

// ── Atlante striscioni: una sola texture per tutta la grafica ──
/** riquadri in coordinate UV [u0, v0, u1, v1] (v=0 in basso) */
export const ATLAS = {
  banner: [0, 0.75, 1, 1],
  flag: [0, 0, 0.25, 0.75],
  roll: [0.25, 0, 0.5, 0.75],
  bar: [0.5, 0.5, 1, 0.75],
  torneo: [0.5, 0.25, 1, 0.5],
} satisfies Record<string, [number, number, number, number]>;

/** Disegna subito con font di sistema, poi ridisegna quando font e logo del progetto sono pronti. */
export function bannerAtlas(): CanvasTexture {
  const S = 1024;
  const { el, ctx } = canvas(S, S);
  const tex = toTexture(el, 8);
  let font = "Impact, 'Arial Narrow', sans-serif";
  let logo: HTMLImageElement | null = null;

  const text = (t: string, x: number, y: number, size: number, color: string, maxW: number) => {
    ctx.fillStyle = color;
    ctx.font = `${size}px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(t, x, y, maxW);
  };

  const draw = () => {
    // striscione orizzontale 1024x256
    ctx.fillStyle = PALETTE.orange;
    ctx.fillRect(0, 0, 1024, 256);
    ctx.fillStyle = PALETTE.yellow;
    ctx.fillRect(0, 214, 1024, 22);
    ctx.fillStyle = PALETTE.blue;
    ctx.fillRect(0, 236, 1024, 20);
    text("PIAZZETTA MADNESS", 512, 118, 132, "#fff", 950);

    // beach flag scura 256x768 e roll-up blu 256x768
    for (const [x, bg, accent] of [[0, "#151a26", PALETTE.orange], [256, PALETTE.blue, PALETTE.yellow]] as const) {
      ctx.fillStyle = bg;
      ctx.fillRect(x, 256, 256, 768);
      ctx.fillStyle = accent;
      ctx.fillRect(x, 256, 256, 26);
      ctx.fillRect(x, 998, 256, 26);
      if (logo) ctx.drawImage(logo, x + 28, 300, 200, 200);
      ctx.save();
      ctx.translate(x + 128, 750);
      ctx.rotate(-Math.PI / 2);
      text("PIAZZETTA", 0, -45, 92, "#fff", 440);
      text("MADNESS", 0, 55, 92, accent, 440);
      ctx.restore();
    }

    // insegna del bar 512x256
    ctx.fillStyle = "#2a1b12";
    ctx.fillRect(512, 256, 512, 256);
    ctx.strokeStyle = PALETTE.yellow;
    ctx.lineWidth = 14;
    ctx.strokeRect(526, 270, 484, 228);
    text("BAR", 768, 358, 130, PALETTE.yellow, 440);
    text("DELLA PIAZZETTA", 768, 452, 56, "#fff", 440);

    // striscione torneo 512x256
    ctx.fillStyle = "#f4efe4";
    ctx.fillRect(512, 512, 512, 256);
    ctx.fillStyle = PALETTE.blue;
    ctx.fillRect(512, 512, 512, 36);
    ctx.fillRect(512, 732, 512, 36);
    text("PORTO POTENZA", 768, 600, 70, PALETTE.blue, 470);
    text("STREETBALL", 768, 685, 92, PALETTE.orange, 470);
    tex.needsUpdate = true;
  };
  draw();

  if (typeof FontFace !== "undefined") {
    new FontFace("PMBasketballEnv", `url(${"/assets/Basketball.woff2"})`)
      .load()
      .then(f => {
        document.fonts.add(f);
        font = "PMBasketballEnv, Impact, sans-serif";
        draw();
      })
      .catch(() => {});
  }
  const img = new Image();
  img.onload = () => {
    logo = img;
    draw();
  };
  img.src = "/assets/logo.png";
  return tex;
}
