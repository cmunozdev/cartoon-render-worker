// The six love emojis of "Emojis de amor según lo que sientes", drawn by hand with the engine's Pen
// (fabula/toon.ts): flat fill, warm crescent away from the light, one plum ink contour.
// Nothing here uses a system emoji font: every image is a PNG data URL from a 1000 x 1000 canvas.
//
// The heart silhouette follows the same two-lobe pattern as emojihearts/hearts.ts (six cubic segments,
// tip at the bottom, a slow hand-drawn wobble), but parameterised so it can be placed at any size and
// tilt. The six designs are deliberately told apart at thumbnail size:
//   💕 two hearts, no sparkles   😘 one eye winking + lips + one small heart
//   🥰 hearts floating, eyes closed, no heart eyes   😍 heart-shaped eyes + open smile
//   💖 a single heart + four-point sparkles   ❤️‍🔥 red heart + three flame tongues behind it
//
// Design space 1000 x 1000. Every silhouette stays inside 90..910 so the sticker can breathe.
import { INK, Pen } from "../fabula/toon";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const LIGHT = rad(-118);

const Y = "#f2c235";
const Y_DARK = "#d39a1e";
const BLUSH = "#f3a3a8";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
const CREAM = "#fdf6e6";

// ---------------------------------------------------------------- geometry
/** closed Catmull-Rom through the control points: the organic silhouette of every drawn shape */
const spline = (pts: P2[], per = 9): P2[] => {
  const n = pts.length, out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let s = 0; s < per; s++) {
      const t = s / per, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return out;
};

const ellipsePts = (cx: number, cy: number, rx: number, ry: number, rotDeg = 0, n = 56): P2[] => {
  const a = rad(rotDeg), out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, x = rx * Math.cos(t), y = ry * Math.sin(t);
    out.push([cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]);
  }
  return out;
};

const arcPts = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 22): P2[] => {
  const out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n);
    out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return out;
};

const rrectPts = (x0: number, y0: number, x1: number, y1: number, r: number, n = 7): P2[] => {
  const pts: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]] as const)
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return pts;
};

/** a soft hand-drawn circle: two low harmonics on the radius, never a perfect ellipse */
const facePts = (cx = 500, cy = 500, rx = 392, ry = 380, ph = 1.1): P2[] => {
  const out: P2[] = [];
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const w = 1 + 0.006 * Math.sin(3 * a + ph) + 0.004 * Math.cos(5 * a + ph * 2.3);
    out.push([cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w]);
  }
  return out;
};

/** four-point sparkle */
const star4 = (cx: number, cy: number, r: number): P2[] => {
  const out: P2[] = [];
  for (let i = 0; i < 8; i++) {
    const a = rad(-90 + i * 45), rr = i % 2 === 0 ? r : r * 0.24;
    out.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return out;
};

// ---------------------------------------------------------------- the heart
const bez = (a: P2, c1: P2, c2: P2, b: P2, n = 28): P2[] => {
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
const HSEG: [P2, P2, P2][] = [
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
  for (const s of HSEG) { pts.push(...bez(cur, s[0], s[1], s[2])); cur = s[2]; }
  return pts.slice(0, -1);
};

/** the silhouette with a slow hand-drawn wobble (never at the tip) */
const HEART = heartBase().map(([x, y], i) => {
  if (x === 500 && y === 905) return [x, y] as P2;
  const a = Math.sin(i * 0.19 + 0.6) * 2.4 + Math.sin(i * 0.47 + 2.2) * 1.1;
  const b = Math.cos(i * 0.23 + 1.1) * 2.2 + Math.cos(i * 0.51 + 0.4) * 1.0;
  return [x + a, y + b] as P2;
});

/** design-space heart centre (bbox 88..912 x 84..905) */
const HCX = 500, HCY = 494;

/** a point of the heart, scaled and tilted about its own centre, then moved to (cx, cy) */
const heartMap = (cx: number, cy: number, s: number, rotDeg = 0) => {
  const a = rad(rotDeg), c = Math.cos(a), si = Math.sin(a);
  return ([x, y]: P2): P2 => {
    const X = (x - HCX) * s, Y2 = (y - HCY) * s;
    return [cx + X * c - Y2 * si, cy + X * si + Y2 * c];
  };
};

const drawHeart = (
  p: Pen,
  o: { cx: number; cy: number; s: number; base: string; dark: string; rot?: number; gloss?: string; ol?: number },
) => {
  const T = heartMap(o.cx, o.cy, o.s, o.rot ?? 0);
  const pts = HEART.map(T);
  p.shadedFill(pts, o.base, o.dark, LIGHT, 430 * o.s, 0.38);
  p.poly(pts, null, o.ol ?? 14);
  // a warm rim on the lit lobe: keeps the flat fill from reading as a die-cut sticker
  if (o.gloss) p.stroke(arcPts(344, 286, 118, 84, 198, 252).map(T), Math.max(4, 9 * o.s), o.gloss);
  return pts;
};

/** the yellow face every smiley in the set starts from */
const face = (p: Pen, cx = 500, cy = 500, rx = 392, ry = 380) => {
  const pts = facePts(cx, cy, rx, ry);
  p.shadedFill(pts, Y, Y_DARK, LIGHT, rx, 0.42);
  p.poly(pts, null, 15);
  p.arc(cx - rx * 0.40, cy - ry * 0.40, rx * 0.36, ry * 0.30, 198, 252, 10, "#ffd35e");
};

// ---------------------------------------------------------------- 1. 💕 two hearts
const dos = (p: Pen) => {
  drawHeart(p, { cx: 452, cy: 612, s: 0.66, base: "#f4869d", dark: "#c9455f", rot: -7, gloss: "#ffb9c9" });
  drawHeart(p, { cx: 768, cy: 268, s: 0.29, base: "#f9b3c4", dark: "#d1637c", rot: 13, gloss: "#ffd3dd", ol: 12 });
};

// ---------------------------------------------------------------- 2. 😘 face blowing a kiss
const beso = (p: Pen) => {
  face(p, 500, 520, 386, 374);
  // left eye open, right eye winking: the wink is the read at small size
  p.ell(378, 424, 33, 43, INK, 0);
  p.arc(620, 432, 56, 36, 200, 340, 16);
  // cheeks
  p.ell(316, 552, 44, 29, BLUSH, 0);
  p.ell(688, 556, 42, 28, BLUSH, 0);
  // puckered lips: two rounded lobes, tilted, pushed to one side like the platform designs
  p.ell(566, 602, 62, 26, "#d9636f", 12, 0, 360, -9);
  p.ell(570, 640, 56, 23, "#d9636f", 12, 0, 360, -9);
  p.arc(568, 652, 26, 10, 200, 340, 6, "#8d2c3c");
  // the blown kiss: one small heart, clearly off the face
  drawHeart(p, { cx: 884, cy: 246, s: 0.17, base: "#e8404f", dark: "#a81f36", rot: 16, gloss: "#ff9aa7", ol: 10 });
};

// ---------------------------------------------------------------- 3. 🥰 smiling face with hearts
const ternura = (p: Pen) => {
  face(p, 500, 594, 348, 344);
  // smiling eyes (closed), the calm version of the set
  p.arc(388, 548, 52, 36, 200, 340, 15);
  p.arc(612, 548, 52, 36, 200, 340, 15);
  p.arc(500, 664, 96, 64, 22, 158, 15);
  p.ell(326, 636, 43, 27, BLUSH, 0);
  p.ell(674, 636, 43, 27, BLUSH, 0);
  // three hearts floating around the head, the Unicode 11 silhouette
  drawHeart(p, { cx: 258, cy: 238, s: 0.155, base: "#ef6a8a", dark: "#bd3c5c", rot: -15, ol: 11 });
  drawHeart(p, { cx: 500, cy: 172, s: 0.125, base: "#f4869d", dark: "#c9455f", rot: 4, ol: 11 });
  drawHeart(p, { cx: 744, cy: 246, s: 0.17, base: "#e8577a", dark: "#b02b4c", rot: 16, ol: 11 });
};

// ---------------------------------------------------------------- 4. 😍 heart-eyes
const flechazo = (p: Pen) => {
  face(p, 500, 512, 384, 372);
  // hearts for eyes
  drawHeart(p, { cx: 366, cy: 462, s: 0.145, base: "#e8404f", dark: "#a81f36", rot: -9, ol: 11 });
  drawHeart(p, { cx: 634, cy: 462, s: 0.145, base: "#e8404f", dark: "#a81f36", rot: 9, ol: 11 });
  p.ell(318, 640, 46, 29, BLUSH, 0);
  p.ell(682, 640, 46, 29, BLUSH, 0);
  // open smile with a tooth band and a tongue
  const mouth = ellipsePts(500, 704, 132, 92);
  p.ell(500, 704, 132, 92, MOUTH, 14);
  p.clip(mouth, () => {
    p.poly(rrectPts(362, 604, 638, 646, 14), CREAM, 0);
    p.ell(500, 762, 72, 38, TONGUE, 0);
  });
};

// ---------------------------------------------------------------- 5. 💖 sparkling heart
const brillo = (p: Pen) => {
  drawHeart(p, { cx: 500, cy: 544, s: 0.79, base: "#ee5d86", dark: "#b62f55", rot: -3, gloss: "#ffc2d2", ol: 15 });
  // four-point sparkles: the one visual trait that separates 💖 from 💕
  for (const [x, y, r] of [[182, 238, 60], [838, 330, 44], [742, 838, 32]] as const) {
    p.poly(star4(x, y, r), "#ffd35e", 8);
  }
  p.dot(258, 786, 13, "#ffd35e");
  p.dot(858, 672, 10, "#ffd35e");
  p.dot(150, 520, 8, "#ffd35e");
};

// ---------------------------------------------------------------- 6. ❤️‍🔥 heart on fire
/** one flame tongue: belly on the left, sharp tip leaning by `lean`, a lick notch on the right */
const flamePts = (cx: number, baseY: number, w: number, h: number, lean: number): P2[] => {
  const L = cx - w * 0.50, R = cx + w * 0.50;
  const a: P2 = [L, baseY];
  const b: P2 = [cx - w * 0.34, baseY - h * 0.50];
  const tip: P2 = [cx + lean, baseY - h];
  const notch: P2 = [cx + w * 0.10, baseY - h * 0.55];
  const d: P2 = [R, baseY];
  return [
    ...bez(a, [cx - w * 0.64, baseY - h * 0.16], [cx - w * 0.46, baseY - h * 0.34], b, 18),
    ...bez(b, [cx - w * 0.22, baseY - h * 0.66], [cx - w * 0.08 + lean * 0.3, baseY - h * 0.86], tip, 18),
    ...bez(tip, [cx + w * 0.22 + lean * 0.3, baseY - h * 0.82], [cx + w * 0.24, baseY - h * 0.66], notch, 14),
    ...bez(notch, [cx + w * 0.32, baseY - h * 0.48], [cx + w * 0.56, baseY - h * 0.28], d, 16),
    [L, baseY] as P2,
  ].slice(0, -1);
};

const fuego = (p: Pen) => {
  // left, right, then the tall centre tongue in front: one fire, not three spikes
  const flames: [number, number, number, number, number][] = [
    [382, 404, 214, 244, -26],
    [618, 402, 208, 266, 30],
    [500, 424, 272, 322, 14],
  ];
  // the back flames first, then the heart over their bases
  for (const [cx, by, w, h, lean] of flames) {
    const pts = flamePts(cx, by, w, h, lean);
    p.shadedFill(pts, "#ef7f2e", "#c4530f", LIGHT, w * 0.85, 0.34);
    p.poly(pts, null, 13);
  }
  for (const [cx, by, w, h, lean] of flames) {
    p.poly(flamePts(cx + lean * 0.08, by - 6, w * 0.46, h * 0.58, lean * 0.6), "#f8cf58", 0);
  }
  p.poly(flamePts(504, 410, 92, 150, 8), "#ffe9a8", 0);
  drawHeart(p, { cx: 500, cy: 606, s: 0.72, base: "#e8404f", dark: "#a81f36", rot: 0, gloss: "#ff9aa7", ol: 15 });
  // embers
  p.dot(292, 196, 9, "#ef7f2e");
  p.dot(706, 140, 7, "#ef7f2e");
  p.dot(552, 78, 5, "#f8cf58");
};

// ---------------------------------------------------------------- registry
export type LoveId = "dos" | "beso" | "ternura" | "flechazo" | "brillo" | "fuego";

export const LOVE_IDS: LoveId[] = ["dos", "beso", "ternura", "flechazo", "brillo", "fuego"];

export const LOVE_META: Record<LoveId, { name: string; level: number; accent: string }> = {
  dos: { name: "DOS CORAZONES", level: 1, accent: "#f4a3b8" },
  beso: { name: "BESO", level: 2, accent: "#ef8fa6" },
  ternura: { name: "CARITA CON CORAZONES", level: 3, accent: "#ea7891" },
  flechazo: { name: "OJOS DE CORAZÓN", level: 4, accent: "#e8577a" },
  brillo: { name: "CORAZÓN BRILLANTE", level: 5, accent: "#e23a5c" },
  fuego: { name: "CORAZÓN EN LLAMAS", level: 6, accent: "#c9203c" },
};

export const drawLove = (p: Pen, id: LoveId) => {
  switch (id) {
    case "dos": return dos(p);
    case "beso": return beso(p);
    case "ternura": return ternura(p);
    case "flechazo": return flechazo(p);
    case "brillo": return brillo(p);
    case "fuego": return fuego(p);
  }
};

const cache: Record<string, string> = {};
const sources: Partial<Record<LoveId, HTMLCanvasElement>> = {};
const boxes: Partial<Record<LoveId, [number, number, number, number]>> = {};

/** draw once at 1000: the raw sheet that loveUrl measures and refits */
const source = (id: LoveId): HTMLCanvasElement => {
  const hit = sources[id];
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1000;
  const g = cv.getContext("2d")!;
  drawLove(new Pen(g), id);
  sources[id] = cv;
  return cv;
};

/** the emoji as a transparent PNG data URL, centred and scaled into a px x px canvas */
export const loveUrl = (id: LoveId, px: number): string => {
  const key = `${id}@${px}`;
  const hit = cache[key];
  if (hit) return hit;
  const src = source(id);
  const box = boxes[id];
  let x0 = 1000, y0 = 1000, x1 = 0, y1 = 0;
  if (box) {
    [x0, y0, x1, y1] = box;
  } else {
    const sg = src.getContext("2d", { willReadFrequently: true })!;
    const d = sg.getImageData(0, 0, 1000, 1000).data;
    for (let y = 0; y < 1000; y++) {
      for (let x = 0; x < 1000; x++) {
        if (d[(y * 1000 + x) * 4 + 3] > 8) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    boxes[id] = [x0, y0, x1, y1];
  }
  const w = Math.max(1, x1 - x0 + 1), h = Math.max(1, y1 - y0 + 1);
  const k = 880 / Math.max(w, h);
  const cv = document.createElement("canvas");
  cv.width = cv.height = px;
  const g = cv.getContext("2d")!;
  g.scale(px / 1000, px / 1000);
  g.translate(500 - k * (x0 + w / 2), 500 - k * (y0 + h / 2));
  g.scale(k, k);
  g.drawImage(src, 0, 0);
  const url = cv.toDataURL("image/png");
  cache[key] = url;
  return url;
};

export const INK_HEX = INK;
