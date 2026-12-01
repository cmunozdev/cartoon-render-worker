// The red rose of "La rosa roja en WhatsApp", drawn with the engine's Pen (fabula/toon.ts):
// flat fills, one plum ink contour, a soft crescent away from the light. No system emoji font.
//
// Design space 1000 x 1000, silhouette inside 60..950. The bloom is a scalloped base plus six
// comma-shaped petals that shrink and turn as they spiral into the centre: a petal is a broad arc
// with a rounded fold at one end and a point at the other, which is what separates a rose from a
// concentric ribbon. A green calyx under the cup, a tapered stem, thorns and two leaves keep the
// silhouette legible at 120 px.
import { INK, Pen, mul } from "../fabula/toon";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const LIGHT = rad(-118);

const RED = "#cf3346";
const RED_MID = "#b12a3d";
const RED_DARK = "#8c2031";
const RED_DEEP = "#741a29";
const RED_BRIGHT = "#e0525f";
const RED_LIGHT = "#ef7c82";
const GREEN = "#4d8a3c";
const GREEN_DARK = "#315f29";
const GREEN_DEEP = "#244a1f";
const GREEN_LIGHT = "#72ab52";

/** closed Catmull-Rom through the control points, like the rest of the emoji set */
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

const rotAll = (pts: P2[], deg: number, cx: number, cy: number): P2[] => {
  const a = rad(deg), c = Math.cos(a), s = Math.sin(a);
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c] as P2);
};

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

const CX = 500, CY = 304;
const EY = 0.96; // the bloom is a touch wider than tall

/** the outer mass: a six-lobed flower rim, wider than tall, never a perfect circle */
const silhouette = (): P2[] => {
  const out: P2[] = [];
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2;
    const w = 1 + 0.045 * Math.cos(6 * a + 0.35) + 0.013 * Math.sin(3 * a + 1.1) + 0.007 * Math.cos(11 * a);
    out.push([CX + Math.cos(a) * 250 * w, CY + Math.sin(a) * 224 * w]);
  }
  return out;
};

/**
 * A comma-shaped petal: broad arc at R, rounded fold at a1, tapering to a point near the centre
 * at a0. Drawn in polar space around (CX, CY) and smoothed once at the end.
 */
const petalPts = (R: number, r: number, a0: number, a1: number, n = 26): P2[] => {
  const out: P2[] = [];
  const P = (rr: number, a: number): P2 => [CX + Math.cos(a) * rr, CY + Math.sin(a) * rr * EY];

  // outer edge, a0 -> a1
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push(P(R, rad(a0 + (a1 - a0) * t)));
  }
  // rounded fold at a1, from the outer edge to the inner edge, bulging forward
  const ar = rad(a1), w = (R - r) / 2, mid = (R + r) / 2;
  const cx = CX + Math.cos(ar) * mid, cy = CY + Math.sin(ar) * mid * EY;
  const ux = Math.cos(ar), uy = Math.sin(ar) * EY, vx = -Math.sin(ar), vy = Math.cos(ar) * EY;
  for (let k = 1; k < 7; k++) {
    const t = (k / 7) * Math.PI;
    out.push([cx + w * (Math.cos(t) * ux + Math.sin(t) * vx), cy + w * (Math.cos(t) * uy + Math.sin(t) * vy)]);
  }
  // inner edge back to a0, narrowing to a point so the tail disappears under the next petal
  for (let i = n; i >= 0; i--) {
    const t = i / n;
    const rr = r + (R - 10 - r) * (1 - t);
    out.push(P(rr, rad(a0 + (a1 - a0) * t)));
  }
  return out;
};

const bloom = (p: Pen) => {
  const sil = silhouette();
  p.shadedFill(sil, RED_MID, RED_DARK, LIGHT, 290, 0.30);
  p.poly(sil, null, 15);

  // six petals, each turned ~62 degrees and smaller than the last: the spiral of a rose
  const petals: Array<[number, number, number, number, string, number]> = [
    [246, 150, -158, 54, RED_MID, 13],
    [214, 132, -96, 116, RED, 12],
    [184, 112, -34, 178, RED_MID, 12],
    [152, 92, 28, 240, RED_BRIGHT, 11],
    [118, 70, 90, 302, RED, 11],
    [84, 46, 152, 364, RED_LIGHT, 10],
  ];
  for (const [R, r, a0, a1, fill, ol] of petals) p.poly(petalPts(R, r, a0, a1), fill, ol);

  // the last fold: a small ink-first spiral, so the very centre reads as rolled, not flat
  const spiral: P2[] = [];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    const a = rad(-120 + t * 1.35 * 360);
    const rr = 30 * (1 - t) + 5 * t;
    spiral.push([CX + Math.cos(a) * rr, CY + Math.sin(a) * rr * EY]);
  }
  p.stroke(spiral, 20, INK);
  p.stroke(spiral, 9, RED_LIGHT);

  // soft highlight on the lit crown, kept inside the rim
  const gl = p.g.createRadialGradient(CX - 112, CY - 132, 6, CX - 112, CY - 132, 186);
  gl.addColorStop(0, "rgba(255,216,208,0.24)");
  gl.addColorStop(0.5, "rgba(255,196,190,0.08)");
  gl.addColorStop(1, "rgba(255,196,190,0)");
  p.clip(sil, () => {
    p.g.fillStyle = gl;
    p.g.fillRect(CX - 320, CY - 320, 640, 640);
  });

  // a thin second contour keeps the rim crisp after the fills
  p.poly(sil, null, 15);
};

/** green receptacle under the cup + four sepals curling past the rim: the flower sits ON the stem */
const calyx = (p: Pen) => {
  p.poly(spline([[438, 452], [500, 520], [562, 452], [566, 520], [500, 592], [434, 520]], 8), GREEN, 14);
  p.stroke(spline([[448, 486], [500, 552], [552, 486]], 8), 8, GREEN_DARK);

  const tips: Array<[number, number, number, number]> = [
    [392, 470, -142, 128],
    [608, 466, -38, 124],
    [330, 430, -168, 96],
    [672, 426, -12, 92],
  ];
  for (const [x, y, deg, len] of tips) {
    const pts = rotAll(spline([[0, 0], [22, -len * 0.5], [8, -len], [-18, -len * 0.52]], 8), deg, 0, 0)
      .map(([px, py]) => [px + x, py + y] as P2);
    p.poly(pts, GREEN, 11);
    const v = rotAll([[0, -8], [4, -len * 0.86]] as P2[], deg, 0, 0).map(([px, py]) => [px + x, py + y] as P2);
    p.stroke(v, 5, GREEN_DARK);
  }
};

const stem = (p: Pen) => {
  const path = spline([[500, 470], [497, 580], [508, 690], [502, 806], [512, 900], [516, 950]], 12);
  p.line(path, GREEN, 46);
  p.line(path.map(([x, y]) => [x + 13, y] as P2), GREEN_DARK, 13, false);
  p.line(path.map(([x, y]) => [x - 13, y] as P2), GREEN_LIGHT, 6, false);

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
    p.poly(pts, GREEN, 9);
    p.poly(spline([[x + dir * 22, y - 14], [x + dir * 56, y - 3], [x + dir * 32, y + 3]], 6), GREEN_DARK, 0);
  }

  // two leaves, one each side, with a vein and three pairs of side veins
  const leaf = (x: number, y: number, deg: number, len: number, wid: number) => {
    const pts = rotAll(leafPts(len, wid), deg, 0, 0).map(([px, py]) => [px + x, py + y] as P2);
    p.shadedFill(pts, GREEN, GREEN_DEEP, LIGHT, 110, 0.3);
    p.poly(pts, null, 13);
    const vein = rotAll([[0, 4], [0, -len * 0.94]] as P2[], deg, 0, 0).map(([px, py]) => [px + x, py + y] as P2);
    p.stroke(vein, 7, GREEN_DARK);
    for (const k of [0.30, 0.50, 0.70]) {
      for (const s of [1, -1]) {
        const v = rotAll([[0, -len * k], [s * wid * 0.36, -len * (k + 0.15)]] as P2[], deg, 0, 0)
          .map(([px, py]) => [px + x, py + y] as P2);
        p.stroke(v, 5, GREEN_DARK);
      }
    }
  };
  leaf(494, 700, -54, 214, 124);
  leaf(510, 806, 50, 196, 112);
};

export const drawRose = (p: Pen) => {
  stem(p);
  calyx(p);
  bloom(p);
};

// ---------------------------------------------------------------- registry / cache
const cache: Record<string, string> = {};
let sheet: HTMLCanvasElement | null = null;

const source = (): HTMLCanvasElement => {
  if (sheet) return sheet;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1000;
  drawRose(new Pen(cv.getContext("2d")!));
  sheet = cv;
  return cv;
};

/** the rose as a transparent PNG, trimmed to its ink and fitted into px x px */
export const roseUrl = (px: number): string => {
  const key = `rose@${px}`;
  const hit = cache[key];
  if (hit) return hit;
  const src = source();
  const d = src.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, 1000, 1000).data;
  let x0 = 1000, y0 = 1000, x1 = 0, y1 = 0;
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
  const w = Math.max(1, x1 - x0 + 1), h = Math.max(1, y1 - y0 + 1);
  const k = 900 / Math.max(w, h);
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

/** one petal alone, for the drifting decoration */
export const petalUrl = (px: number): string => {
  const key = `petal@${px}`;
  const hit = cache[key];
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 200;
  const g = cv.getContext("2d")!;
  const p = new Pen(g);
  const pts = spline([[100, 16], [148, 62], [156, 118], [128, 166], [100, 184], [72, 166], [44, 118], [52, 62]], 10);
  p.shadedFill(pts, RED, RED_DARK, LIGHT, 90, 0.3);
  p.poly(pts, null, 11);
  p.stroke([[100, 40], [100, 168]], 5, mul(RED_DARK, [0.85, 0.85, 0.85]));
  const out = document.createElement("canvas");
  out.width = out.height = px;
  out.getContext("2d")!.drawImage(cv, 0, 0, px, px);
  const url = out.toDataURL("image/png");
  cache[key] = url;
  return url;
};
