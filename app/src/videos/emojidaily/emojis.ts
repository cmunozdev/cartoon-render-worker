// Emoji catalogue for EmojiDailyShort, drawn by hand with the engine's Pen (fabula/toon.ts):
// flat fill, warm crescent away from the light, one plum ink contour. Nothing here uses a system
// emoji font: every emoji is a PNG data URL rasterised from a 1000 x 1000 canvas.
//
// Three families, all reachable by key:
//   - the six "used wrong" faces of EmojiMalShort ............ upside, skull, nails, pray, clown, melt
//   - the coloured hearts of EmojiHeartsShort ............... heart_red ... heart_white
//   - the rose of EmojiRosaShort ........................... rose
//   - the fallback sticker for unknown keys ................ generic
//
// `EMOJI_KEYS` maps a key to a React component; `EMOJI_CATALOG` holds the Pen drawing behind it and
// the human name used by the README / debug sheets. Unknown keys resolve to `generic`, never throw.
import React from "react";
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
const MONKEY = "#a9713f";
const MONKEY_DARK = "#7b4c25";
const MONKEY_LIGHT = "#c78e57";
const TAN = "#f2d7ae";
const TAN_DARK = "#cfa87a";
const HAND = "#e7c69b";
const HAND_DARK = "#bb9163";

// ---------------------------------------------------------------- shared geometry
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

// ---------------------------------------------------------------- hearts (EmojiHeartsShort geometry)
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

type HeartPaint = { base: string; dark: string; rim?: string };

/** flat fill + shadow pairs; the darks are the same hue pulled down, never grey */
const HEARTS: Record<string, HeartPaint> = {
  red:     { base: "#e8404f", dark: "#b32a3f" },
  orange:  { base: "#f08a2e", dark: "#c25f14" },
  yellow:  { base: "#f4c23c", dark: "#ca9115" },
  green:   { base: "#4faa67", dark: "#2f7644" },
  blue:    { base: "#4a83d3", dark: "#2c5a9e" },
  purple:  { base: "#9463cf", dark: "#67409c" },
  white:   { base: "#fbf4e6", dark: "#d8c8ae", rim: "#d8c8ae" },
};

const heart = (id: keyof typeof HEARTS) => (p: Pen) => {
  const c = HEARTS[id];
  const pts = heartPts();
  p.ol = 14;
  p.shadedFill(pts, c.base, c.dark, LIGHT, 430, 0.38);
  p.poly(pts, null, 14);
  // a single warm rim on the lit lobe keeps the flat fill from reading as a die-cut
  if (c.rim) p.arc(360, 300, 116, 82, 196, 258, 7, mul(c.rim, [1, 0.98, 0.96]));
};

// ---------------------------------------------------------------- rose (EmojiRosaShort geometry)
const ROSE_RED = "#cf3346";
const ROSE_RED_MID = "#b12a3d";
const ROSE_RED_DARK = "#8c2031";
const ROSE_RED_BRIGHT = "#e0525f";
const ROSE_RED_LIGHT = "#ef7c82";
const ROSE_GREEN = "#4d8a3c";
const ROSE_GREEN_DARK = "#315f29";
const ROSE_GREEN_DEEP = "#244a1f";
const ROSE_GREEN_LIGHT = "#72ab52";

/** one leaf, tip up in local space */
const leafPts = (len: number, wid: number): P2[] => {
  const w = wid / 2;
  return spline([
    [0, 0],
    [w * 0.50, -len * 0.18],
    [w * 0.60, -len * 0.50],
    [w * 0.34, -len * 0.84],
    [0, -len],
    [-w * 0.34, -len * 0.84],
    [-w * 0.60, -len * 0.50],
    [-w * 0.50, -len * 0.18],
  ], 10);
};

const RCX = 500, RCY = 304;
const REY = 0.96; // the bloom is a touch wider than tall

/** the outer mass: a six-lobed flower rim, wider than tall, never a perfect circle */
const roseSilhouette = (): P2[] => {
  const out: P2[] = [];
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2;
    const w = 1 + 0.045 * Math.cos(6 * a + 0.35) + 0.013 * Math.sin(3 * a + 1.1) + 0.007 * Math.cos(11 * a);
    out.push([RCX + Math.cos(a) * 250 * w, RCY + Math.sin(a) * 224 * w]);
  }
  return out;
};

/** a comma-shaped petal: broad arc at R, rounded fold at a1, tapering to a point near the centre at a0 */
const petalPts = (R: number, r: number, a0: number, a1: number, n = 26): P2[] => {
  const out: P2[] = [];
  const P = (rr: number, a: number): P2 => [RCX + Math.cos(a) * rr, RCY + Math.sin(a) * rr * REY];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push(P(R, rad(a0 + (a1 - a0) * t)));
  }
  const ar = rad(a1), w = (R - r) / 2, mid = (R + r) / 2;
  const cx = RCX + Math.cos(ar) * mid, cy = RCY + Math.sin(ar) * mid * REY;
  const ux = Math.cos(ar), uy = Math.sin(ar) * REY, vx = -Math.sin(ar), vy = Math.cos(ar) * REY;
  for (let k = 1; k < 7; k++) {
    const t = (k / 7) * Math.PI;
    out.push([cx + w * (Math.cos(t) * ux + Math.sin(t) * vx), cy + w * (Math.cos(t) * uy + Math.sin(t) * vy)]);
  }
  for (let i = n; i >= 0; i--) {
    const t = i / n;
    const rr = r + (R - 10 - r) * (1 - t);
    out.push(P(rr, rad(a0 + (a1 - a0) * t)));
  }
  return out;
};

const roseBloom = (p: Pen) => {
  const sil = roseSilhouette();
  p.shadedFill(sil, ROSE_RED_MID, ROSE_RED_DARK, LIGHT, 290, 0.30);
  p.poly(sil, null, 15);

  // six petals, each turned ~62 degrees and smaller than the last: the spiral of a rose
  const petals: Array<[number, number, number, number, string, number]> = [
    [246, 150, -158, 54, ROSE_RED_MID, 13],
    [214, 132, -96, 116, ROSE_RED, 12],
    [184, 112, -34, 178, ROSE_RED_MID, 12],
    [152, 92, 28, 240, ROSE_RED_BRIGHT, 11],
    [118, 70, 90, 302, ROSE_RED, 11],
    [84, 46, 152, 364, ROSE_RED_LIGHT, 10],
  ];
  for (const [R, r, a0, a1, fill, ol] of petals) p.poly(petalPts(R, r, a0, a1), fill, ol);

  // the last fold: a small ink-first spiral, so the very centre reads as rolled, not flat
  const spiral: P2[] = [];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    const a = rad(-120 + t * 1.35 * 360);
    const rr = 30 * (1 - t) + 5 * t;
    spiral.push([RCX + Math.cos(a) * rr, RCY + Math.sin(a) * rr * REY]);
  }
  p.stroke(spiral, 20, INK);
  p.stroke(spiral, 9, ROSE_RED_LIGHT);

  // soft highlight on the lit crown, kept inside the rim
  const gl = p.g.createRadialGradient(RCX - 112, RCY - 132, 6, RCX - 112, RCY - 132, 186);
  gl.addColorStop(0, "rgba(255,216,208,0.24)");
  gl.addColorStop(0.5, "rgba(255,196,190,0.08)");
  gl.addColorStop(1, "rgba(255,196,190,0)");
  p.clip(sil, () => {
    p.g.fillStyle = gl;
    p.g.fillRect(RCX - 320, RCY - 320, 640, 640);
  });

  // a thin second contour keeps the rim crisp after the fills
  p.poly(sil, null, 15);
};

/** green receptacle under the cup + four sepals curling past the rim: the flower sits ON the stem */
const roseCalyx = (p: Pen) => {
  p.poly(spline([[438, 452], [500, 520], [562, 452], [566, 520], [500, 592], [434, 520]], 8), ROSE_GREEN, 14);
  p.stroke(spline([[448, 486], [500, 552], [552, 486]], 8), 8, ROSE_GREEN_DARK);

  const tips: Array<[number, number, number, number]> = [
    [392, 470, -142, 128],
    [608, 466, -38, 124],
    [330, 430, -168, 96],
    [672, 426, -12, 92],
  ];
  for (const [x, y, deg, len] of tips) {
    const pts = rotAll(spline([[0, 0], [22, -len * 0.5], [8, -len], [-18, -len * 0.52]], 8), deg, 0, 0)
      .map(([px, py]) => [px + x, py + y] as P2);
    p.poly(pts, ROSE_GREEN, 11);
    const v = rotAll([[0, -8], [4, -len * 0.86]] as P2[], deg, 0, 0).map(([px, py]) => [px + x, py + y] as P2);
    p.stroke(v, 5, ROSE_GREEN_DARK);
  }
};

const roseStem = (p: Pen) => {
  const path = spline([[500, 470], [497, 580], [508, 690], [502, 806], [512, 900], [516, 950]], 12);
  p.line(path, ROSE_GREEN, 46);
  p.line(path.map(([x, y]) => [x + 13, y] as P2), ROSE_GREEN_DARK, 13, false);
  p.line(path.map(([x, y]) => [x - 13, y] as P2), ROSE_GREEN_LIGHT, 6, false);

  // three thorns, alternating sides
  const thorns: Array<[number, number, number]> = [[507, 620, -1], [504, 748, 1], [510, 862, -1]];
  for (const [x, y, dir] of thorns) {
    const pts = spline([
      [x + dir * 12, y - 34],
      [x + dir * 62, y - 8],
      [x + dir * 82, y + 4],
      [x + dir * 38, y + 14],
      [x + dir * 14, y + 26],
    ], 8);
    p.poly(pts, ROSE_GREEN, 9);
    p.poly(spline([[x + dir * 22, y - 14], [x + dir * 56, y - 3], [x + dir * 32, y + 3]], 6), ROSE_GREEN_DARK, 0);
  }

  // two leaves, one each side, with a vein and three pairs of side veins
  const leaf = (x: number, y: number, deg: number, len: number, wid: number) => {
    const pts = rotAll(leafPts(len, wid), deg, 0, 0).map(([px, py]) => [px + x, py + y] as P2);
    p.shadedFill(pts, ROSE_GREEN, ROSE_GREEN_DEEP, LIGHT, 110, 0.3);
    p.poly(pts, null, 13);
    const vein = rotAll([[0, 4], [0, -len * 0.94]] as P2[], deg, 0, 0).map(([px, py]) => [px + x, py + y] as P2);
    p.stroke(vein, 7, ROSE_GREEN_DARK);
    for (const k of [0.30, 0.50, 0.70]) {
      for (const s of [1, -1]) {
        const v = rotAll([[0, -len * k], [s * wid * 0.36, -len * (k + 0.15)]] as P2[], deg, 0, 0)
          .map(([px, py]) => [px + x, py + y] as P2);
        p.stroke(v, 5, ROSE_GREEN_DARK);
      }
    }
  };
  leaf(494, 700, -54, 214, 124);
  leaf(510, 806, 50, 196, 112);
};

const rose = (p: Pen) => {
  roseStem(p);
  roseCalyx(p);
  roseBloom(p);
};

// ---------------------------------------------------------------- 7. face with tears of joy (2026-12-04)
/** the laughing-crying face: squeezed eyes, a mouth wide open, two tears flying out of the corners */
const laugh = (p: Pen) => {
  face(p);
  // eyes shut by the laugh: an upward arc each, heavy enough to read at 70 px
  p.arc(388, 430, 64, 46, 196, 344, 22);
  p.arc(612, 430, 64, 46, 196, 344, 22);
  // the mouth: a wide dark oval, tilted a hair so the face keeps the house wobble
  p.poly(ellipsePts(500, 664, 158, 132, -4), INK, 0);
  // tongue inside the mouth, bottom left of the dark
  p.poly(ellipsePts(516, 726, 92, 48, -8), "#c1314a", 0);
  // two tears, thrown out and down from the outer corners of the eyes
  const tear = (mirror: boolean): P2[] => {
    const pts = spline([[332, 470], [300, 520], [276, 578], [280, 622], [312, 646], [346, 626], [348, 582], [340, 520]], 9);
    return mirror ? pts.map(([x, y]) => [1000 - x, y] as P2) : pts;
  };
  for (const m of [false, true]) {
    p.shadedFill(tear(m), "#5fb8e8", "#3a8fc0", LIGHT, 90, 0.34);
    p.poly(tear(m), null, 11);
  }
};

// ---------------------------------------------------------------- 8. eyes (2026-12-05)
/** 👀: two wide-open eyeballs with brown irises pushed to the left, the sideways glance of the emoji */
const eyes = (p: Pen) => {
  const WHITE = "#fdf7ea";
  const WHITE_DARK = "#ddcdb2";
  const IRIS = "#8a5227";
  const IRIS_DARK = "#5d3013";
  for (const cx of [330, 670]) {
    const cy = 512;
    p.shadedFill(ellipsePts(cx, cy, 150, 168, 0, 72), WHITE, WHITE_DARK, LIGHT, 168, 0.40);
    p.poly(ellipsePts(cx, cy, 150, 168, 0, 72), null, 15);
    // the iris slides left on both eyes: that is the "sideways glance" of the real emoji
    p.shadedFill(ellipsePts(cx - 34, cy, 96, 100, 0, 60), IRIS, IRIS_DARK, LIGHT, 100, 0.36);
    p.poly(ellipsePts(cx - 34, cy, 96, 100, 0, 60), null, 10);
    p.ell(cx - 38, cy + 4, 46, 50, INK, 0);
    p.dot(cx - 62, cy - 44, 19, WHITE);
    // a heavy upper lid so the eye reads "open" and not like a ball at 200 px
    p.arc(cx, cy, 150, 168, 208, 332, 17);
  }
};

// ---------------------------------------------------------------- 9. the three wise monkeys (2026-12-06)
/** brown monkey head with the tan face patch of the set: ears, muzzle, nostrils and a smile */
const monkeyHead = (p: Pen) => {
  // ears first, they sit behind the head
  for (const [cx, cy] of [[218, 470], [782, 470]] as P2[]) {
    p.shadedFill(ellipsePts(cx, cy, 110, 118, 0, 56), MONKEY, MONKEY_DARK, LIGHT, 118, 0.40);
    p.poly(ellipsePts(cx, cy, 110, 118, 0, 56), null, 14);
    p.shadedFill(ellipsePts(cx, cy, 60, 66, 0, 48), TAN, TAN_DARK, LIGHT, 66, 0.34);
    p.poly(ellipsePts(cx, cy, 60, 66, 0, 48), null, 10);
  }
  const head = facePts(500, 500, 346, 338, 1.4);
  p.shadedFill(head, MONKEY, MONKEY_DARK, LIGHT, 338, 0.42);
  p.poly(head, null, 15);
  // a thin moon of light on the rim keeps the brown from reading flat at 200 px
  p.arc(500, 500, 300, 296, 200, 262, 13, MONKEY_LIGHT);
  // the tan face patch: eyes and muzzle live inside it, as in the real emoji
  const patch = spline([
    [500, 232], [612, 250], [690, 322], [716, 432], [698, 560], [646, 678],
    [558, 740], [500, 750], [442, 740], [354, 678], [302, 560], [284, 432], [310, 322], [388, 250],
  ], 10);
  p.shadedFill(patch, TAN, TAN_DARK, LIGHT, 300, 0.34);
  p.poly(patch, null, 12);
  // eyes: two dark ovals with a glint, big enough to survive the thumbnail
  for (const cx of [404, 596]) {
    p.ell(cx, 452, 38, 46, INK, 0);
    p.dot(cx - 11, 434, 12, "#fdf7ea");
  }
  // nostrils + smile
  p.ell(474, 604, 15, 20, INK, 0);
  p.ell(526, 604, 15, 20, INK, 0);
  p.arc(500, 636, 92, 60, 24, 156, 16);
};

/** a flat paw with three finger pads: the hand that covers the feature of each monkey */
const paw = (p: Pen, cx: number, cy: number, rx: number, ry: number, deg: number) => {
  const a = rad(deg), c = Math.cos(a), s = Math.sin(a);
  const T = (x: number, y: number): P2 => [cx + x * c - y * s, cy + x * s + y * c];
  const blob = (sx: number, sy: number, ox: number, oy: number, n = 56): P2[] => {
    const out: P2[] = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      const w = 1 + 0.035 * Math.cos(3 * t + 0.7);
      out.push(T(ox + Math.cos(t) * sx * w, oy + Math.sin(t) * sy * w));
    }
    return out;
  };
  // palm first, then the three finger pads that break the top edge into knuckles
  const palm = blob(rx, ry, 0, 0);
  p.shadedFill(palm, HAND, HAND_DARK, LIGHT, ry, 0.40);
  p.poly(palm, null, 15);
  for (const k of [-0.66, 0, 0.66]) {
    const pad = blob(rx * 0.29, ry * 0.30, k * rx * 0.74, -ry * 0.58, 40);
    p.shadedFill(pad, HAND, HAND_DARK, LIGHT, ry * 0.30, 0.34);
    p.poly(pad, null, 12);
  }
  // crease where the fingers fold over the palm
  p.stroke([T(-rx * 0.84, -ry * 0.2), T(0, -ry * 0.28), T(rx * 0.84, -ry * 0.16)], 9, HAND_DARK);
};

/** 🙈 Mizaru: hands over the eyes */
const monkeySee = (p: Pen) => {
  monkeyHead(p);
  paw(p, 392, 466, 104, 118, -24);
  paw(p, 608, 466, 104, 118, 24);
};

/** 🙉 Kikazaru: hands over the ears, the face stays open */
const monkeyHear = (p: Pen) => {
  monkeyHead(p);
  paw(p, 214, 468, 116, 132, -8);
  paw(p, 786, 468, 116, 132, 8);
};

/** 🙊 Iwazaru: one hand over the mouth */
const monkeySay = (p: Pen) => {
  monkeyHead(p);
  paw(p, 500, 668, 158, 132, 4);
};

// ---------------------------------------------------------------- nazar amulet
const NAZAR_BLUE = "#1f5fb8";
const NAZAR_BLUE_DARK = "#123f85";
const NAZAR_LIGHT = "#5aa8e8";
const NAZAR_PALE = "#f7f2e4";

/** 🧿 nazar: the blue glass bead of the Turkish evil-eye tradition, four concentric rings */
const nazar = (p: Pen) => {
  const bead = facePts(500, 500, 396, 396, 0.4);
  p.shadedFill(bead, NAZAR_BLUE, NAZAR_BLUE_DARK, LIGHT, 396, 0.42);
  p.poly(bead, null, 16);
  p.ell(500, 500, 310, 310, NAZAR_PALE, 12);
  p.ell(500, 500, 212, 212, NAZAR_LIGHT, 12);
  p.ell(500, 500, 110, 110, INK, 10);
  p.dot(452, 450, 24, "#dff0ff");
  p.arc(500, 500, 352, 352, 202, 248, 14, "#8cc3f2");
};

// ---------------------------------------------------------------- hundred points
const HUNDRED = "#e63a34";
const HUNDRED_LIGHT = "#f2705f";

/** 💯: the red 100 of the school paper, underlined twice — drawn as three thick limbs */
const hundred = (p: Pen) => {
  p.ol = 16;
  p.rot = [rad(-2.2), 500, 500];
  // the "1": flag up to the shoulder, then the stem, one round-capped polyline
  p.line([[150, 322], [262, 214], [262, 688]], HUNDRED, 90);
  // the two zeros: a closed ellipse stroked thick reads as a ring with an ink rim
  p.line(ellipsePts(472, 452, 112, 238, 0, 72), HUNDRED, 78);
  p.line(ellipsePts(718, 452, 112, 238, 0, 72), HUNDRED, 78);
  // the double underline that names the emoji, rising slightly to the right
  p.line([[158, 808], [812, 756]], HUNDRED, 40);
  p.line([[168, 874], [818, 824]], HUNDRED, 32);
  // lit edges on the left of each digit keep the flat red from reading as a stamp
  p.stroke([[196, 332], [246, 262], [234, 590]], 18, HUNDRED_LIGHT);
  p.arc(472, 452, 112, 238, 188, 242, 16, HUNDRED_LIGHT);
  p.arc(718, 452, 112, 238, 188, 242, 16, HUNDRED_LIGHT);
  p.rot = null;
};

// ---------------------------------------------------------------- peach
const PEACH = "#f58f6b";
const PEACH_DARK = "#d76a48";
const PEACH_CREASE = "#bd5638";
const LEAF = "#57a866";
const LEAF_DARK = "#3d7b4a";
const STEM = "#8a5a34";

/** 🍑 peach: two soft lobes, the crease that gives it its name, stem and a single leaf */
const peach = (p: Pen) => {
  const body = spline([
    [500, 300], [608, 306], [706, 356], [778, 462], [792, 588], [748, 700],
    [652, 772], [540, 798], [460, 798], [348, 772], [252, 700], [208, 588],
    [222, 462], [294, 356], [392, 306],
  ], 9);
  // stem first: it sits behind the fruit and the leaf
  p.line([[470, 318], [500, 236], [536, 186]], STEM, 30);
  p.shadedFill(body, PEACH, PEACH_DARK, LIGHT, 380, 0.42);
  p.poly(body, null, 16);
  // the cleft: one deep crease plus a thin echo on the left lobe
  p.stroke(spline([[500, 322], [474, 430], [506, 540], [478, 664], [500, 782]], 10), 17, PEACH_CREASE);
  p.stroke(spline([[404, 352], [382, 470], [400, 596]], 8), 9, PEACH_CREASE);
  // lit rim on the upper left, the same tell every sticker in the set carries
  p.arc(500, 560, 300, 268, 196, 244, 16, "#ffc0a0");
  // leaf: one closed ellipse, a vein down the middle, tilted off the stem
  const leaf = rotAll(ellipsePts(618, 236, 176, 68), -24, 618, 236);
  p.shadedFill(leaf, LEAF, LEAF_DARK, LIGHT, 176, 0.4);
  p.poly(leaf, null, 12);
  p.stroke(rotAll([[470, 268], [640, 232], [790, 204]], -24, 618, 236), 8, LEAF_DARK);
};

// ---------------------------------------------------------------- generic fallback
/** a cream sticker with a hand-drawn "?": readable at 70 px and obviously not a real emoji */
const generic = (p: Pen) => {
  const pts = facePts(500, 500, 372, 372, 0.7);
  p.shadedFill(pts, CREAM, CREAM_DARK, LIGHT, 380, 0.42);
  p.poly(pts, null, 15);
  // the hook of the question mark: left side, over the top, down the right
  p.arc(500, 420, 104, 100, 158, 372, 26);
  p.stroke([[596, 468], [574, 528], [520, 556], [512, 604]], 26);
  p.dot(505, 668, 30, INK);
};

// ---------------------------------------------------------------- registry
export type EmojiSpec = {
  key: string;
  /** human name, Spanish, used by the README and the debug sheet */
  name: string;
  /** the emoji's own colour, used as the default accent when the props omit accentColor */
  accent: string;
  draw: (p: Pen) => void;
};

export const EMOJI_CATALOG: Record<string, EmojiSpec> = {
  upside:       { key: "upside",       name: "CARA AL REVÉS", accent: "#f2c235", draw: upside },
  skull:        { key: "skull",        name: "CALAVERA",      accent: "#cfc2a4", draw: skull },
  nails:        { key: "nails",        name: "ESMALTE",       accent: "#e8404f", draw: nails },
  pray:         { key: "pray",         name: "MANOS JUNTAS",  accent: "#e8b445", draw: pray },
  clown:        { key: "clown",        name: "PAYASO",        accent: "#ef7f2e", draw: clown },
  melt:         { key: "melt",         name: "DERRITIÉNDOSE", accent: "#f2c235", draw: melt },
  heart_red:    { key: "heart_red",    name: "CORAZÓN ROJO",    accent: "#e8404f", draw: heart("red") },
  heart_orange: { key: "heart_orange", name: "CORAZÓN NARANJA", accent: "#f08a2e", draw: heart("orange") },
  heart_yellow: { key: "heart_yellow", name: "CORAZÓN AMARILLO", accent: "#f4c23c", draw: heart("yellow") },
  heart_green:  { key: "heart_green",  name: "CORAZÓN VERDE",   accent: "#4faa67", draw: heart("green") },
  heart_blue:   { key: "heart_blue",   name: "CORAZÓN AZUL",    accent: "#4a83d3", draw: heart("blue") },
  heart_purple: { key: "heart_purple", name: "CORAZÓN MORADO",  accent: "#9463cf", draw: heart("purple") },
  heart_white:  { key: "heart_white",  name: "CORAZÓN BLANCO",  accent: "#d8c8ae", draw: heart("white") },
  rose:         { key: "rose",         name: "ROSA",            accent: "#cf3346", draw: rose },
  laugh:        { key: "laugh",        name: "RISA LLORANDO",   accent: "#f2c235", draw: laugh },
  eyes:         { key: "eyes",         name: "OJOS",            accent: "#5b7fc7", draw: eyes },
  monkey_see:   { key: "monkey_see",   name: "MONO NO VE",      accent: "#a9713f", draw: monkeySee },
  monkey_hear:  { key: "monkey_hear",  name: "MONO NO OYE",     accent: "#a9713f", draw: monkeyHear },
  monkey_say:   { key: "monkey_say",   name: "MONO NO HABLA",   accent: "#a9713f", draw: monkeySay },
  nazar:        { key: "nazar",        name: "OJO TURCO",      accent: "#1f5fb8", draw: nazar },
  hundred:      { key: "hundred",      name: "CIEN PUNTOS",    accent: "#e03a2f", draw: hundred },
  peach:        { key: "peach",        name: "MELOCOTÓN",      accent: "#ef7a4e", draw: peach },
  generic:      { key: "generic",      name: "EMOJI GENÉRICO",  accent: "#d9a441", draw: generic },
};

export const DEFAULT_EMOJI_KEY = "generic";
export const EMOJI_KEY_LIST: string[] = Object.keys(EMOJI_CATALOG);

/** an unknown / missing / non-string key becomes "generic": the composition never throws on data */
export const resolveEmojiKey = (key: unknown): string =>
  typeof key === "string" && Object.prototype.hasOwnProperty.call(EMOJI_CATALOG, key) ? key : DEFAULT_EMOJI_KEY;

export const emojiMeta = (key: unknown): EmojiSpec => EMOJI_CATALOG[resolveEmojiKey(key)];

// ---------------------------------------------------------------- raster cache
const cache: Record<string, string> = {};
const sources: Record<string, HTMLCanvasElement> = {};
const boxes: Record<string, [number, number, number, number]> = {};

/** draw once at 1000: the raw sheet that emojiUrl measures and refits */
const source = (id: string): HTMLCanvasElement => {
  const hit = sources[id];
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1000;
  const g = cv.getContext("2d")!;
  EMOJI_CATALOG[id].draw(new Pen(g));
  sources[id] = cv;
  return cv;
};

/** the emoji as a transparent PNG data URL, centred and scaled into a px x px canvas */
export const emojiUrl = (key: unknown, px: number): string => {
  const id = resolveEmojiKey(key);
  const k = `${id}@${px}`;
  const hit = cache[k];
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
  const s = 880 / Math.max(w, h);
  const cv = document.createElement("canvas");
  cv.width = cv.height = px;
  const g = cv.getContext("2d")!;
  g.scale(px / 1000, px / 1000);
  g.translate(500 - s * (x0 + w / 2), 500 - s * (y0 + h / 2));
  g.scale(s, s);
  g.drawImage(src, 0, 0);
  const url = cv.toDataURL("image/png");
  cache[k] = url;
  return url;
};

// ---------------------------------------------------------------- React surface
export type EmojiProps = {
  /** display size in px; the PNG is rasterised at 2x for the 1080-wide canvas */
  size: number;
  emojiKey?: string;
  style?: React.CSSProperties;
};

/** one catalogue emoji as an <img>: every key is a real React component */
export const Emoji: React.FC<EmojiProps> = ({ size, emojiKey, style }) =>
  React.createElement("img", {
    src: emojiUrl(emojiKey, size * 2),
    alt: "",
    width: size,
    height: size,
    style: { display: "block", width: size, height: size, ...style },
  });

export const EMOJI_KEYS: Record<string, React.FC<EmojiProps>> = Object.fromEntries(
  EMOJI_KEY_LIST.map((key) => {
    const C: React.FC<EmojiProps> = (props) => React.createElement(Emoji, { ...props, emojiKey: key });
    C.displayName = `Emoji_${key}`;
    return [key, C];
  }),
);

/** key -> component, falling back to the generic sticker for unknown keys */
export const emojiComponent = (key: unknown): React.FC<EmojiProps> =>
  EMOJI_KEYS[resolveEmojiKey(key)] ?? EMOJI_KEYS[DEFAULT_EMOJI_KEY];

export const INK_HEX = INK;
