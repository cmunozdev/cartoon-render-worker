// Paper backdrops for the black-heart short. Two sheets, same generator: the warm one every card sits on
// and the night one for the mourning card. Seeded, so every render is identical.
const rnd = (() => { let s = 20261202; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();

type Pal = {
  base: string; light: string; mid: string; dark: string;
  fibreA: string; fibreB: string; speck: string; vignette: string; glow?: string;
};

const WARM: Pal = {
  base: "#f2e2c6",
  light: "#fdf6e6", mid: "#f6e9d1", dark: "#e8d2ae",
  fibreA: "rgba(120,88,52,0.045)", fibreB: "rgba(255,252,240,0.07)",
  speck: "rgba(120,86,50,", vignette: "rgba(78,48,24,0.16)",
};

const NIGHT: Pal = {
  base: "#1a1220",
  light: "#2b2032", mid: "#221829", dark: "#120c16",
  fibreA: "rgba(255,240,214,0.030)", fibreB: "rgba(0,0,0,0.22)",
  speck: "rgba(255,238,208,", vignette: "rgba(0,0,0,0.34)",
  glow: "rgba(238,166,86,0.13)",
};

const sheet = (w: number, h: number, p: Pal): string => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const g = cv.getContext("2d")!;
  g.fillStyle = p.base;
  g.fillRect(0, 0, w, h);
  // soft window light, top-left
  const rg = g.createRadialGradient(w * 0.30, h * 0.16, 0, w * 0.30, h * 0.16, Math.hypot(w, h) * 0.72);
  rg.addColorStop(0, p.light);
  rg.addColorStop(0.45, p.mid);
  rg.addColorStop(1, p.dark);
  g.fillStyle = rg;
  g.fillRect(0, 0, w, h);
  // candle bloom, low right: the night sheet reads as one lamp in the room
  if (p.glow) {
    const cg = g.createRadialGradient(w * 0.82, h * 0.44, 0, w * 0.82, h * 0.44, h * 0.36);
    cg.addColorStop(0, p.glow);
    cg.addColorStop(1, "rgba(238,166,86,0)");
    g.fillStyle = cg;
    g.fillRect(0, 0, w, h);
  }
  // fibres
  g.lineCap = "round";
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * w, y = rnd() * h, len = 4 + rnd() * 34, a = (rnd() - 0.5) * 0.5;
    g.strokeStyle = rnd() < 0.5 ? p.fibreA : p.fibreB;
    g.lineWidth = 0.6 + rnd() * 0.9;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  // pulp specks
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `${p.speck}${0.03 + rnd() * 0.05})`;
    g.beginPath();
    g.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.5, 0, Math.PI * 2);
    g.fill();
  }
  // edge vignette
  const vg = g.createRadialGradient(w / 2, h * 0.44, h * 0.28, w / 2, h * 0.44, h * 0.78);
  vg.addColorStop(0, "rgba(90,58,30,0)");
  vg.addColorStop(0.72, "rgba(90,58,30,0.05)");
  vg.addColorStop(1, p.vignette);
  g.fillStyle = vg;
  g.fillRect(0, 0, w, h);
  return cv.toDataURL("image/jpeg", 0.92);
};

const cache: Record<string, string> = {};

/** warm sheet for the hook and every reading but mourning */
export const paperUrl = (w = 1080, h = 1920): string => {
  const k = `w${w}x${h}`;
  if (!cache[k]) cache[k] = sheet(w, h, WARM);
  return cache[k];
};

/** the mourning card's sheet: same paper, lights off */
export const nightUrl = (w = 1080, h = 1920): string => {
  const k = `n${w}x${h}`;
  if (!cache[k]) cache[k] = sheet(w, h, NIGHT);
  return cache[k];
};
