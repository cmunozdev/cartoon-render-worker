// The colored hearts, drawn by hand with the engine's Pen (toon.ts): flat fill, soft crescent away from the
// light, one plum ink contour. The silhouette is the same two-lobe heart as the emoji test (emoji/heart.ts),
// copied here so the short owns its geometry and can be rendered on its own.
//
// Nothing here uses a system emoji font: every heart is a PNG data URL generated on a 1000 x 1000 canvas.
import { INK, Pen, mul } from "../fabula/toon";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const bez = (a: P2, c1: P2, c2: P2, b: P2, n: number): P2[] => {
  const out: P2[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([
      s * s * s * a[0] + 3 * s * s * t * c1[0] + 3 * s * t * t * c2[0] + t * t * t * b[0],
      s * s * s * a[1] + 3 * s * s * t * c1[1] + 3 * s * t * t * c2[1] + t * t * t * b[1],
    ]);
  }
  return out;
};

/** classic two-lobe heart, clockwise from the bottom tip, six cubic segments */
const SEGS: [P2, P2, P2][] = [
  [[400, 800], [88, 610], [88, 360]],
  [[88, 172], [225, 84], [370, 118]],
  [[445, 138], [492, 206], [500, 278]],
  [[508, 206], [555, 138], [630, 118]],
  [[775, 84], [912, 172], [912, 360]],
  [[912, 610], [600, 800], [500, 905]],
];

const heartBase = (): P2[] => {
  let cur: P2 = [500, 905];
  const pts: P2[] = [cur];
  for (const s of SEGS) { pts.push(...bez(cur, s[0], s[1], s[2], 30)); cur = s[2]; }
  return pts.slice(0, -1);
};

/** the silhouette with a slow hand-drawn wobble (never at the tip) */
const heartPts = (): P2[] => heartBase().map(([x, y], i) => {
  if (x === 500 && y === 905) return [x, y] as P2;
  const a = Math.sin(i * 0.19 + 0.6) * 2.4 + Math.sin(i * 0.47 + 2.2) * 1.1;
  const b = Math.cos(i * 0.23 + 1.1) * 2.2 + Math.cos(i * 0.51 + 0.4) * 1.0;
  return [x + a, y + b] as P2;
});

export type ColorId = "rojo" | "naranja" | "amarillo" | "azul" | "morado" | "blanco" | "verde" | "negro";
export type HeartColor = { id: ColorId; name: string; base: string; dark: string };

/** flat fill + shadow pairs; the darks are the same hue pulled down, never grey */
export const COLORS: Record<ColorId, HeartColor> = {
  rojo:     { id: "rojo",     name: "ROJO",     base: "#e8404f", dark: "#b32a3f" },
  naranja:  { id: "naranja",  name: "NARANJA",  base: "#f08a2e", dark: "#c25f14" },
  amarillo: { id: "amarillo", name: "AMARILLO", base: "#f4c23c", dark: "#ca9115" },
  azul:     { id: "azul",     name: "AZUL",     base: "#4a83d3", dark: "#2c5a9e" },
  morado:   { id: "morado",   name: "MORADO",   base: "#9463cf", dark: "#67409c" },
  blanco:   { id: "blanco",   name: "BLANCO",   base: "#fbf4e6", dark: "#d8c8ae" },
  verde:    { id: "verde",    name: "VERDE",    base: "#4faa67", dark: "#2f7644" },
  negro:    { id: "negro",    name: "NEGRO",    base: "#3a2c3c", dark: "#241726" },
};

export const COLOR_IDS: ColorId[] = ["rojo", "naranja", "amarillo", "azul", "morado", "blanco", "verde"];

/** draw on the 1000 x 1000 design canvas; the caller owns the canvas transform */
export const drawHeart = (p: Pen, c: HeartColor) => {
  const pts = heartPts();
  p.ol = 14;
  p.shadedFill(pts, c.base, c.dark, rad(-118), 430, 0.38);
  p.poly(pts, null, 14);
  // a single warm rim on the lit lobe keeps the flat fill from reading as a sticker die-cut
  if (c.id === "blanco") p.arc(360, 300, 116, 82, 196, 258, 7, mul(c.dark, [1, 0.98, 0.96]));
  if (c.id === "negro") p.arc(352, 296, 120, 86, 198, 256, 6, "#5a4658");
};

const cache: Record<string, string> = {};
export const heartUrl = (id: ColorId, px: number): string => {
  const key = `${id}@${px}`;
  const hit = cache[key];
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = px; cv.height = px;
  const g = cv.getContext("2d")!;
  const k = px / 1000;
  g.setTransform(k, 0, 0, k, 0, 0);
  drawHeart(new Pen(g), COLORS[id]);
  const url = cv.toDataURL("image/png");
  cache[key] = url;
  return url;
};

export const INK_HEX = INK;
