// Texture procedurali su canvas (palla, tabelloni, retina). Create una sola volta.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

export const BRAND_ORANGE = "#ea6324";
export const BRAND_BLUE = "#1d4f9c";

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function once<T>(make: () => T) {
  let v: T | undefined;
  return () => (v ??= make());
}

export const ballTexture = once(() =>
  canvas(512, 256, g => {
    g.fillStyle = "#e8671f";
    g.fillRect(0, 0, 512, 256);
    // grana della pelle (pseudo-casuale deterministica)
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = i % 2 ? "rgba(120,40,0,0.28)" : "rgba(255,170,90,0.22)";
      g.fillRect((i * 193.7) % 512, (i * 71.3 + i * i * 0.37) % 256, 2, 2);
    }
    g.strokeStyle = "#1c120c";
    g.lineWidth = 6;
    g.lineCap = "round";
    const line = (f: (v: number) => number) => {
      g.beginPath();
      for (let i = 0; i <= 64; i++) {
        const v = i / 64;
        const x = f(v) * 512;
        if (i) g.lineTo(x, v * 256);
        else g.moveTo(x, 0);
      }
      g.stroke();
    };
    g.beginPath();
    g.moveTo(0, 128);
    g.lineTo(512, 128);
    g.stroke();
    line(() => 0.003);
    line(() => 0.5);
    line(() => 0.997);
    line(v => 0.25 + 0.14 * Math.sin(Math.PI * v));
    line(v => 0.25 - 0.14 * Math.sin(Math.PI * v));
    line(v => 0.75 + 0.14 * Math.sin(Math.PI * v));
    line(v => 0.75 - 0.14 * Math.sin(Math.PI * v));
  })
);

export const realBoardTexture = once(() =>
  canvas(512, 300, g => {
    g.fillStyle = "#f4f2ec";
    g.fillRect(0, 0, 512, 300);
    // skyline arancio stilizzato, come i tabelloni della piazzetta
    g.fillStyle = BRAND_ORANGE;
    const heights = [70, 110, 85, 130, 95, 60, 120, 90, 140, 75, 105, 65];
    heights.forEach((h, i) => g.fillRect(i * 43, 0, 43, h * 0.7));
    g.strokeStyle = "#16181f";
    g.lineWidth = 12;
    g.strokeRect(6, 6, 500, 288);
    g.lineWidth = 10;
    g.strokeRect(176, 130, 160, 122);
  })
);

export const portableBoardTexture = once(() =>
  canvas(512, 330, g => {
    const grad = g.createLinearGradient(0, 0, 0, 330);
    grad.addColorStop(0, "#fbfaf6");
    grad.addColorStop(1, "#dfe3ee");
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 330);
    g.strokeStyle = BRAND_ORANGE;
    g.lineWidth = 34;
    g.strokeRect(17, 17, 478, 296);
    g.strokeStyle = BRAND_BLUE;
    g.lineWidth = 12;
    g.strokeRect(176, 140, 160, 125);
    g.fillStyle = BRAND_BLUE;
    g.font = "bold 46px Basketball, Impact, sans-serif";
    g.textAlign = "center";
    g.fillText("MADNESS", 256, 96);
  })
);

export const netTexture = once(() => {
  const t = canvas(64, 64, g => {
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = "#ffffff";
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(64, 64);
    g.moveTo(64, 0);
    g.lineTo(0, 64);
    g.stroke();
  });
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(12, 4);
  return t;
});
