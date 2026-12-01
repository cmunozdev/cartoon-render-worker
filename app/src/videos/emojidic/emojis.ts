// The six emojis of "Diccionario rápido": drawn by hand with the engine's Pen (fabula/toon.ts) —
// flat fill, warm crescent away from the light, one plum ink contour. Nothing here uses a system
// emoji font: every emoji is a transparent PNG data URL baked from a 1000 x 1000 canvas.
//
// Design space 1000 x 1000. Every silhouette is kept inside 110..890 so the sticker can breathe in
// the hero box, and every shape is drawn to stay readable at 88 px (the progress strip).
//
// Order of the set follows the script: 😂 laugh, 🔥 fire, 💯 hundred, 😍 heart-eyes, 👀 eyes, ✨ sparkles.
import { INK, Pen, mul } from "../fabula/toon";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const LIGHT = rad(-118);

const Y = "#f2c235";
const Y_DARK = "#d39a1e";
const CREAM = "#fdf6e6";
const CREAM_DARK = "#e4d3b6";
const RED = "#e8404f";
const RED_DARK = "#b32a3f";
const BLUE = "#5cc4e8";
const BLUE_DARK = "#2b93bb";
const ORANGE = "#f2701f";
const ORANGE_DARK = "#c94a17";
const AMBER = "#f9a63a";
const AMBER_DARK = "#d67c18";
const GOLD = "#ffd75e";
const GOLD_DARK = "#f0b52e";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
const IRIS = "#7c5233";
const IRIS_DARK = "#5a3520";

/** closed Catmull-Rom through the control points: the organic silhouette of every drawn shape */
const spline = (pts: P2[], per = 10): P2[] => {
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

const ellipsePts = (cx: number, cy: number, rx: number, ry: number, rotDeg = 0, n = 72): P2[] => {
  const a = rad(rotDeg), out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, x = rx * Math.cos(t), y = ry * Math.sin(t);
    out.push([cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]);
  }
  return out;
};

const arcPts = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 24): P2[] => {
  const out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n);
    out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return out;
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

const rrect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 7): P2[] => {
  const pts: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]] as const)
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return pts;
};

const closed = (pts: P2[]): P2[] => [...pts, pts[0]];
const scalePts = (pts: P2[], k: number, cx: number, cy: number): P2[] => pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k] as P2);
const shine = (p: Pen, cx: number, cy: number, rx: number, ry: number, c = "#ffd35e") => p.arc(cx, cy, rx, ry, 198, 252, 10, c);

/** the yellow face every smiley in the set starts from */
const face = (p: Pen, cx = 500, cy = 500, rx = 392, ry = 380) => {
  const pts = facePts(cx, cy, rx, ry);
  p.shadedFill(pts, Y, Y_DARK, LIGHT, rx, 0.42);
  p.poly(pts, null, 15);
  shine(p, cx - rx * 0.40, cy - ry * 0.40, rx * 0.36, ry * 0.30);
};

/** one open grin: flat upper lip, deep half-disc, teeth along the top and the tongue at the bottom */
const grin = (p: Pen, cx: number, cy: number, rx: number, ry: number, teeth = true) => {
  const mouth: P2[] = [];
  for (let i = 0; i <= 30; i++) {
    const a = (i / 30) * Math.PI;
    mouth.push([cx + rx * Math.cos(Math.PI - a), cy + ry * Math.sin(a)]);
  }
  // the loop above walks from the right corner to the left corner through the bottom; closing the
  // polygon draws the straight upper lip.
  p.poly(mouth, MOUTH, 14);
  p.clip(mouth, () => {
    if (teeth) {
      p.poly(rrect(cx - rx * 0.97, cy - 2, cx + rx * 0.97, cy + ry * 0.34, 12), CREAM, 0);
      for (let i = 1; i < 4; i++) p.stroke([[cx - rx * 0.97 + (i * rx * 1.94) / 4, cy + 4], [cx - rx * 0.97 + (i * rx * 1.94) / 4, cy + ry * 0.31]], 6);
    }
    p.poly(ellipsePts(cx, cy + ry * 0.80, rx * 0.60, ry * 0.34), TONGUE, 0);
    p.arc(cx, cy + ry * 0.74, rx * 0.34, ry * 0.14, 200, 340, 6, mul(TONGUE, [0.82, 0.62, 0.66]));
  });
  p.poly(mouth, null, 14);
};

// ---------------------------------------------------------------- 1. 😂 face with tears of joy
const laugh = (p: Pen) => {
  face(p);
  // eyes squeezed shut by the laugh: two upward arcs
  p.arc(368, 410, 66, 48, 202, 338, 23);
  p.arc(632, 410, 66, 48, 202, 338, 23);
  grin(p, 500, 556, 204, 150, true);
  // the tears that give the emoji its name: two drops thrown outward from the eye corners
  const tear = (cx: number, cy: number, r: number, lean: number): P2[] =>
    spline([[cx + lean, cy - r * 2.15], [cx + r * 0.92, cy - r * 0.45], [cx + r * 0.74, cy + r * 0.55], [cx, cy + r * 1.02], [cx - r * 0.74, cy + r * 0.55], [cx - r * 0.92, cy - r * 0.45]], 10);
  for (const [cx, lean] of [[205, -34], [795, 34]] as const) {
    const pts = tear(cx, 620, 62, lean);
    p.shadedFill(pts, BLUE, BLUE_DARK, LIGHT, 84, 0.40);
    p.poly(pts, null, 12);
    p.arc(cx - 14, 588, 15, 20, 200, 300, 7, "#bfeaf7");
  }
};

// ---------------------------------------------------------------- 2. 🔥 fire
// A leaning tip, a shorter secondary tongue on the left and a wavy base: the three cues that make a
// blob read as fire at 88 px. No symmetry on purpose.
const flamePts = (): P2[] =>
  spline([
    [516, 96], [516, 96], [566, 186], [572, 262], [634, 322], [700, 404], [734, 500], [728, 600],
    [696, 690], [640, 764], [574, 806], [548, 772], [500, 808], [452, 772], [428, 808],
    [362, 764], [306, 690], [272, 600], [266, 500], [300, 404], [366, 322],
    [412, 274], [398, 214], [440, 150], [440, 150], [474, 118],
  ], 9);


const fire = (p: Pen) => {
  const outer = flamePts();
  p.shadedFill(outer, ORANGE, ORANGE_DARK, LIGHT, 380, 0.42);
  p.poly(outer, null, 15);
  // the inner tongues carry no ink contour: an outline between two warm layers turns the flame into
  // an onion, so they are flat colour inside the same silhouette
  const mid = scalePts(outer, 0.66, 500, 790);
  p.shadedFill(mid, AMBER, AMBER_DARK, LIGHT, 250, 0.40);
  const core = scalePts(outer, 0.36, 500, 782);
  p.shadedFill(core, GOLD, GOLD_DARK, LIGHT, 150, 0.38);
  shine(p, 412, 372, 46, 96, "#ffb36b");
};

// ---------------------------------------------------------------- 3. 💯 hundred points
const hundred = (p: Pen) => {
  // the digits are strokes, not text: a flag, a stem, a serif and two closed rings
  const stem: P2[] = [[300, 636], [300, 300]];
  p.line(stem, RED, 66, true);
  p.line([[302, 300], [216, 374]], RED, 62, true);
  p.line([[214, 640], [404, 640]], RED, 46, true);
  for (const cx of [520, 762]) p.line(closed(ellipsePts(cx, 452, 84, 178, 0, 96)), RED, 50, true);
  // two underlines, the mark of the perfect score
  p.line([[172, 706], [828, 706]], RED, 28, true);
  p.line([[172, 766], [828, 766]], RED, 28, true);
  // a wet highlight on the upper-left of each ring, the only non-flat note
  for (const cx of [520, 762]) p.arc(cx - 26, 322, 26, 34, 196, 268, 8, "#f4919a");
};

// ---------------------------------------------------------------- 4. 😍 smiling face with heart-eyes
const heartPts = (cx: number, cy: number, w: number): P2[] => {
  const raw: P2[] = [];
  for (let i = 0; i < 120; i++) {
    const t = (i / 120) * Math.PI * 2;
    raw.push([16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]);
  }
  const xs = raw.map((q) => q[0]), ys = raw.map((q) => q[1]);
  const minx = Math.min(...xs), maxx = Math.max(...xs), miny = Math.min(...ys), maxy = Math.max(...ys);
  const k = w / (maxx - minx);
  return raw.map(([x, y]) => [cx + (x - (minx + maxx) / 2) * k, cy + (y - (miny + maxy) / 2) * k] as P2);
};

const hearteyes = (p: Pen) => {
  face(p);
  for (const cx of [366, 634]) {
    const h = heartPts(cx, 418, 224);
    p.shadedFill(h, RED, RED_DARK, LIGHT, 110, 0.42);
    p.poly(h, null, 13);
    p.arc(cx - 34, 366, 24, 18, 200, 300, 8, "#f79aa2");
  }
  grin(p, 500, 576, 176, 128, true);
};

// ---------------------------------------------------------------- 5. 👀 eyes
const eyes = (p: Pen) => {
  for (const cx of [296, 704]) {
    const sclera = ellipsePts(cx, 500, 186, 232, 0, 96);
    p.shadedFill(sclera, "#fdfaf2", "#ded1bc", LIGHT, 230, 0.42);
    p.poly(sclera, null, 14);
    // iris pushed left: the sideways glance that makes this emoji "look"
    const ix = cx - 64;
    p.poly(ellipsePts(ix, 512, 108, 112), IRIS, 10);
    p.poly(ellipsePts(ix, 512, 54, 58), INK, 0);
    p.dot(ix - 34, 474, 23, "#ffffff");
    p.dot(ix + 28, 548, 10, "rgba(255,255,255,0.55)");
  }
};

// ---------------------------------------------------------------- 6. ✨ sparkles
const star4 = (cx: number, cy: number, r: number, waist = 0.17, rot = 0): P2[] => {
  const pts: P2[] = [];
  for (let i = 0; i < 4; i++) {
    const a = rot + (i * Math.PI) / 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    const b = a + Math.PI / 4;
    pts.push([cx + Math.cos(b) * r * waist, cy + Math.sin(b) * r * waist]);
  }
  return spline(pts, 9);
};

const sparkles = (p: Pen) => {
  const stars: [number, number, number, number][] = [[506, 500, 268, -0.09], [268, 282, 142, 0.20], [746, 750, 124, 0.44]];
  for (const [cx, cy, r, rot] of stars) {
    const pts = star4(cx, cy, r, 0.165, rot);
    p.shadedFill(pts, GOLD, GOLD_DARK, LIGHT, r, 0.40);
    p.poly(pts, null, 12);
  }
  // the three stars are the whole emoji: no extra glints, so the cluster survives at 88 px
};

// ---------------------------------------------------------------- registry
export type EmojiId = "laugh" | "fire" | "hundred" | "hearteyes" | "eyes" | "sparkles";

export const EMOJI_IDS: EmojiId[] = ["laugh", "fire", "hundred", "hearteyes", "eyes", "sparkles"];

export const EMOJI_META: Record<EmojiId, { name: string; accent: string; label: string; fit?: number }> = {
  laugh: { name: "LLANTO DE RISA", accent: "#f2c235", label: "😂" },
  fire: { name: "FUEGO", accent: "#f2701f", label: "🔥" },
  // the digit block is wide and heavy: at the same optical height it reads larger than the faces
  hundred: { name: "CIEN PUNTOS", accent: "#e8404f", label: "💯", fit: 0.88 },
  hearteyes: { name: "OJOS DE CORAZÓN", accent: "#e8404f", label: "😍" },
  eyes: { name: "OJOS", accent: "#8a6a4a", label: "👀" },
  sparkles: { name: "BRILLOS", accent: "#f2c235", label: "✨" },
};

export const drawEmoji = (p: Pen, id: EmojiId) => {
  switch (id) {
    case "laugh": return laugh(p);
    case "fire": return fire(p);
    case "hundred": return hundred(p);
    case "hearteyes": return hearteyes(p);
    case "eyes": return eyes(p);
    case "sparkles": return sparkles(p);
  }
};

const cache: Record<string, string> = {};
const sources: Partial<Record<EmojiId, HTMLCanvasElement>> = {};
const boxes: Partial<Record<EmojiId, [number, number, number, number]>> = {};

/** draw once at 1000: the raw sheet that emojiUrl measures and refits */
const source = (id: EmojiId): HTMLCanvasElement => {
  const hit = sources[id];
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1000;
  const g = cv.getContext("2d")!;
  drawEmoji(new Pen(g), id);
  sources[id] = cv;
  return cv;
};

/** the emoji as a transparent PNG data URL, centred and scaled into a px x px canvas */
export const emojiUrl = (id: EmojiId, px: number): string => {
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
  const k = (880 * (EMOJI_META[id].fit ?? 1)) / Math.max(w, h);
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
