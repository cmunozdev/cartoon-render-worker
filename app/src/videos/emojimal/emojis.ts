// The six emojis of "Emojis que usas mal todos los días", drawn by hand with the engine's Pen
// (fabula/toon.ts): flat fill, warm crescent away from the light, one plum ink contour.
// Nothing here uses a system emoji font: every emoji is a PNG data URL from a 1000 x 1000 canvas.
//
// Design space 1000 x 1000. The silhouette of each face stays inside 110..890 so the sticker can
// breathe inside the hero box. Order matters: hair/puddle first, then the body, then the features.
import { INK, Pen, mul } from "../fabula/toon";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const LIGHT = rad(-118);

const Y = "#f2c235";
const Y_DARK = "#d39a1e";
const BONE = "#f3e9d3";
const BONE_DARK = "#d2c2a2";
const CREAM = "#fdf6e6";
const CREAM_DARK = "#e4d3b6";
const RED = "#e8404f";
const RED_DARK = "#b32a3f";
const HAIR = "#ef7f2e";
const HAIR_DARK = "#c65a17";
const BLUSH = "#f3a3a8";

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

const ellipsePts = (cx: number, cy: number, rx: number, ry: number, rotDeg = 0, n = 64): P2[] => {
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

const rotAll = (pts: P2[], deg: number, cx: number, cy: number): P2[] => {
  const a = rad(deg), c = Math.cos(a), s = Math.sin(a);
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c] as P2);
};

const shine = (p: Pen, cx: number, cy: number, rx: number, ry: number) => p.arc(cx, cy, rx, ry, 198, 252, 10, "#ffd35e");

/** the yellow face every smiley in the set starts from */
const face = (p: Pen, cx = 500, cy = 500, rx = 392, ry = 380) => {
  const pts = facePts(cx, cy, rx, ry);
  p.shadedFill(pts, Y, Y_DARK, LIGHT, rx, 0.42);
  p.poly(pts, null, 15);
  shine(p, cx - rx * 0.40, cy - ry * 0.40, rx * 0.36, ry * 0.30);
};

// ---------------------------------------------------------------- 1. upside-down face
/** a normal smiley, turned over: the eyes end up low, the smile ends up high and reads as a frown */
const upside = (p: Pen) => {
  face(p);
  p.rot = [Math.PI, 500, 500];
  p.ell(392, 372, 31, 41, INK, 0);
  p.ell(608, 372, 31, 41, INK, 0);
  p.arc(500, 556, 134, 94, 22, 158, 18);
  p.rot = null;
};

// ---------------------------------------------------------------- 2. skull
const skull = (p: Pen) => {
  const pts = spline([
    [500, 128], [640, 148], [756, 216], [816, 320], [828, 430], [822, 520], [800, 580], [760, 606],
    [716, 614], [706, 660], [700, 720], [692, 780], [666, 820], [610, 842], [500, 848], [390, 842],
    [334, 820], [308, 780], [300, 720], [294, 660], [284, 614], [240, 606], [200, 580], [172, 520],
    [166, 430], [178, 320], [238, 216], [354, 148],
  ], 9);
  p.shadedFill(pts, BONE, BONE_DARK, LIGHT, 400, 0.44);
  p.poly(pts, null, 15);
  // sockets, slightly teardropped toward the nose
  for (const [x, t] of [[372, -7], [628, 7]] as const) p.poly(ellipsePts(x, 442, 104, 116, t), INK, 0);
  // nose: a soft inverted heart
  p.poly(spline([[500, 518], [558, 622], [500, 652], [442, 622]], 8), INK, 0);
  // teeth: a bone plate divided by four thin ink lines, the way the emoji reads at small size
  p.poly(rrect(372, 678, 628, 800, 32), BONE, 10);
  for (let i = 0; i < 4; i++) p.stroke([[434 + i * 44, 694], [434 + i * 44, 786]], 7);
};

// ---------------------------------------------------------------- 3. nail polish
/** four long fingers over a palm and a tucked thumb, tilted, nails painted: the 💅 hand */
const HAND_FINGERS = [
  { x: 352, w: 74, tip: 306 },
  { x: 450, w: 78, tip: 262 },
  { x: 546, w: 76, tip: 280 },
  { x: 636, w: 68, tip: 352 },
];

const handPts = (): P2[] => {
  const F = HAND_FINGERS;
  const valley = 512, palmL = 304, palmR = 700;
  const out: P2[] = [[346, 900], [332, 812], [palmL, 706], [252, 672], [226, 612], [238, 556], [278, 538], [palmL - 2, 568]];
  for (let i = 0; i < F.length; i++) {
    const f = F[i], l = f.x - f.w / 2, r = f.x + f.w / 2;
    out.push([l, valley - (i === 0 ? 12 : 4)]);
    out.push([l + 2, f.tip + f.w * 0.34]);
    for (let k = 1; k <= 10; k++) {
      const a = Math.PI + (Math.PI * k) / 10;
      out.push([f.x + Math.cos(a) * (f.w / 2), f.tip + Math.sin(a) * (f.w / 2) * 0.96]);
    }
    out.push([r - 2, f.tip + f.w * 0.34]);
    if (i < F.length - 1) out.push([r, valley - 8], [F[i + 1].x - F[i + 1].w / 2, valley - 4]);
  }
  out.push([palmR - 8, 568], [palmR + 2, 706], [672, 812], [656, 900]);
  return out;
};

const nails = (p: Pen) => {
  p.rot = [rad(-11), 500, 520];
  p.shadedFill(handPts(), Y, Y_DARK, LIGHT, 380, 0.36);
  p.poly(handPts(), null, 15);
  // nails: an oval at the fingertip, with a wet highlight
  for (const f of HAND_FINGERS) {
    p.ell(f.x, f.tip + 2, f.w * 0.30, f.w * 0.36, RED, 7);
    p.arc(f.x - f.w * 0.09, f.tip - f.w * 0.10, f.w * 0.13, f.w * 0.14, 200, 300, 6, "#f7a3ab");
  }
  // the valleys between the fingers: short dark strokes, read as separations, never as a face
  for (const x of [398, 496, 592]) p.stroke([[x, 520], [x, 574]], 6, mul(Y_DARK, [0.70, 0.58, 0.34]));
  // wrist crease
  p.arc(500, 870, 92, 20, 200, 340, 6, mul(Y_DARK, [0.72, 0.60, 0.36]));
  p.rot = null;
};

// ---------------------------------------------------------------- 4. folded hands
/** four fingertips of one hand, staggered, notched where they meet */
const fingertips = (x0: number, x1: number, tips: number[]): P2[] => {
  const n = tips.length, w = (x1 - x0) / n, out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const c = x0 + (i + 0.5) * w, ty = tips[i];
    out.push([c - w * 0.5, ty + 34]);
    for (let k = 1; k <= 8; k++) {
      const a = Math.PI + (Math.PI * k) / 8;
      out.push([c + Math.cos(a) * w * 0.5, ty + Math.sin(a) * w * 0.46]);
    }
    out.push([c + w * 0.5, ty + 34]);
    if (i < n - 1) out.push([c + w * 0.5, 322]);
  }
  return out;
};

/** one hand seen from the back, fingers together and pointing up; mirror = the other hand */
const prayHalf = (mirror: boolean): P2[] => {
  const pts: P2[] = [
    [500, 890], [500, 780], [503, 650], [505, 520], [505, 330],
    ...fingertips(505, 688, [168, 146, 162, 214]),
    [694, 300], [700, 430], [692, 570], [678, 696], [660, 798], [640, 868], [584, 896],
  ];
  return mirror ? pts.map(([x, y]) => [1000 - x, y] as P2) : pts;
};

const pray = (p: Pen) => {
  // far hand in shadow, near hand lit: the pair reads as one gesture, not as two leaves
  p.shadedFill(prayHalf(true), Y_DARK, mul(Y_DARK, [0.88, 0.86, 0.84]), LIGHT, 340, 0.38);
  p.poly(prayHalf(true), null, 14);
  p.shadedFill(prayHalf(false), Y, Y_DARK, LIGHT, 340, 0.40);
  p.poly(prayHalf(false), null, 14);
  // finger creases: three per hand, short, from the notch down
  for (const s of [-1, 1]) {
    for (const x of [553, 602, 651]) {
      const X = s < 0 ? 1000 - x : x;
      p.stroke([[X, 330], [X, 436]], 6, mul(Y_DARK, [0.70, 0.58, 0.34]));
    }
  }
  // wrists part under the palms: a short crease on each side
  for (const s of [-1, 1]) p.arc(500 + s * 66, 860, 40, 14, s < 0 ? 300 : 200, s < 0 ? 60 : 340, 6, mul(Y_DARK, [0.72, 0.60, 0.36]));
};

// ---------------------------------------------------------------- 5. clown
const clown = (p: Pen) => {
  const tuft = (mirror: boolean) => {
    const pts: P2[] = [
      [300, 296], [214, 274], [150, 314], [140, 372], [110, 412], [122, 474], [160, 508],
      [146, 556], [196, 578], [244, 548], [252, 494], [298, 470],
    ];
    const q = spline(pts, 9);
    return mirror ? q.map(([x, y]) => [1000 - x, y] as P2) : q;
  };
  for (const m of [true, false]) {
    p.shadedFill(tuft(m), HAIR, HAIR_DARK, LIGHT, 300, 0.4);
    p.poly(tuft(m), null, 14);
  }
  const fp = facePts(500, 494, 292, 326, 2.4);
  p.shadedFill(fp, CREAM, CREAM_DARK, LIGHT, 310, 0.42);
  p.poly(fp, null, 14);
  // painted cheeks, no outline
  p.ell(336, 566, 40, 30, BLUSH, 0);
  p.ell(664, 566, 40, 30, BLUSH, 0);
  // exaggerated eyes
  for (const x of [398, 602]) {
    p.ell(x, 432, 66, 74, "#ffffff", 10);
    p.dot(x, 444, 27, INK);
  }
  // red nose
  p.poly(ellipsePts(500, 542, 62, 58), RED, 12);
  p.arc(478, 520, 22, 18, 200, 300, 8, "#f7a3ab");
  // painted smile: one red crescent, outline and all
  const mouth = [...arcPts(500, 604, 156, 108, 16, 164), ...arcPts(500, 596, 118, 58, 164, 16)];
  p.poly(mouth, RED, 10);
};

// ---------------------------------------------------------------- 6. melting face
const melt = (p: Pen) => {
  p.poly(facePts(500, 806, 352, 80, 3.1), Y, 13);
  const body = spline([
    [500, 112], [652, 142], [772, 242], [822, 362], [818, 472], [800, 560], [788, 642],
    [760, 700], [706, 656], [664, 736], [620, 786], [578, 716], [540, 762], [500, 698],
    [460, 762], [422, 716], [380, 786], [336, 736], [294, 656], [240, 700], [208, 642],
    [190, 560], [172, 472], [170, 362], [222, 242], [342, 142],
  ], 9);
  p.shadedFill(body, Y, Y_DARK, LIGHT, 400, 0.42);
  p.poly(body, null, 15);
  shine(p, 372, 296, 132, 94);
  // eyes slipped down, closed
  p.arc(402, 424, 46, 34, 18, 162, 17);
  p.arc(598, 424, 46, 34, 18, 162, 17);
  // a wavy mouth that is trying to smile
  const mouth: P2[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    mouth.push([428 + 144 * t, 556 + 13 * Math.sin(t * Math.PI * 3)]);
  }
  p.stroke(mouth, 17);
};

// ---------------------------------------------------------------- registry
export type EmojiId = "upside" | "skull" | "nails" | "pray" | "clown" | "melt";

export const EMOJI_IDS: EmojiId[] = ["upside", "skull", "nails", "pray", "clown", "melt"];

export const EMOJI_META: Record<EmojiId, { name: string; accent: string }> = {
  upside: { name: "CARA AL REVÉS", accent: "#f2c235" },
  skull: { name: "CALAVERA", accent: "#cfc2a4" },
  nails: { name: "ESMALTE", accent: "#e8404f" },
  pray: { name: "MANOS JUNTAS", accent: "#e8b445" },
  clown: { name: "PAYASO", accent: "#ef7f2e" },
  melt: { name: "DERRITIÉNDOSE", accent: "#f2c235" },
};

export const drawEmoji = (p: Pen, id: EmojiId) => {
  switch (id) {
    case "upside": return upside(p);
    case "skull": return skull(p);
    case "nails": return nails(p);
    case "pray": return pray(p);
    case "clown": return clown(p);
    case "melt": return melt(p);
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
