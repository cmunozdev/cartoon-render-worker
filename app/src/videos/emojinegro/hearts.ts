// The black heart and its two props, drawn by hand with the engine's Pen (fabula/toon.ts).
// Nothing here uses a system emoji font: every sticker is a PNG data URL from a 1000 x 1000 canvas.
//
// The hard problem of this short is legibility: a black heart on paper is a black blob unless it is given
// an edge and a light. So the drawing is built in four passes, outside in:
//   1. a cream die-cut rim (the sticker's paper border),
//   2. the ink contour, which reads as the line between border and body,
//   3. a near-black plum fill, a hair lighter than the ink so the contour still exists,
//   4. a warm gloss on the lit lobe plus a hard specular, which is what makes it read as a HEART.
// The night variant is the same drawing with a tighter, ashier rim for the dark sheet.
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

/** outward normal offset; the sign of the shoelace area says which way is out */
const offset = (pts: P2[], d: number): P2[] => {
  const n = pts.length;
  let A = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    A += a[0] * b[1] - b[0] * a[1];
  }
  const sgn = A > 0 ? 1 : -1;
  const out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    let nx = b[1] - a[1], ny = a[0] - b[0];
    const l = Math.hypot(nx, ny) || 1;
    out.push([pts[i][0] + (nx / l) * d * sgn, pts[i][1] + (ny / l) * d * sgn]);
  }
  return out;
};

const rrect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 8): P2[] => {
  const pts: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]] as const)
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return pts;
};

export type HeartId = "dia" | "noche";

const RIM: Record<HeartId, { rim: string; width: number; body: string; gloss: number }> = {
  dia: { rim: "#f4e6cb", width: 30, body: "#17111c", gloss: 1 },
  noche: { rim: "#cdb99c", width: 22, body: "#0f0a13", gloss: 1.12 },
};

/** the heart's body: fill, ink line, warm gloss and a hard specular on the upper-left lobe */
const body = (p: Pen, id: HeartId) => {
  const c = RIM[id];
  const pts = heartPts();
  p.poly(offset(pts, c.width), c.rim, 0);
  p.poly(pts, c.body, 0);
  p.clip(pts, () => {
    const g = p.g;
    // broad bloom over the lit lobe
    const gr = g.createRadialGradient(330, 292, 8, 330, 292, 372);
    gr.addColorStop(0, `rgba(255,240,214,${0.30 * c.gloss})`);
    gr.addColorStop(0.52, `rgba(255,240,214,${0.09 * c.gloss})`);
    gr.addColorStop(1, "rgba(255,240,214,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 1000, 1000);
    // hard specular: one tilted ellipse, blurred so it reads as a sheen and not as a grey patch
    g.save();
    g.filter = "blur(16px)";
    g.translate(312, 258);
    g.rotate(-0.44);
    g.beginPath();
    g.ellipse(0, 0, 118, 40, 0, 0, Math.PI * 2);
    const sp = g.createLinearGradient(0, -40, 0, 40);
    sp.addColorStop(0, `rgba(255,246,224,${0.52 * c.gloss})`);
    sp.addColorStop(1, "rgba(255,246,224,0.04)");
    g.fillStyle = sp;
    g.fill();
    g.restore();
    // a second, smaller glint on the right lobe keeps the two lobes legible as two
    g.save();
    g.filter = "blur(12px)";
    g.translate(664, 300);
    g.rotate(0.50);
    g.beginPath();
    g.ellipse(0, 0, 46, 20, 0, 0, Math.PI * 2);
    g.fillStyle = "rgba(255,244,220,0.16)";
    g.fill();
    g.restore();
  });
  // the ink, drawn last: a hair lighter than the fill, it is the edge against the cream border
  p.poly(pts, null, 10);
};

/** one tall candle: the only prop, and the mourning card needs it to read as a vigil, not as dark mode */
const candle = (p: Pen) => {
  // flame
  const flame = bez([500, 86], [572, 196], [566, 292], [500, 340], 34).concat(
    bez([500, 340], [434, 292], [428, 196], [500, 86], 34).slice(1),
  );
  p.poly(flame, "#f0a52c", 11);
  p.clip(flame, () => {
    const g = p.g;
    const fg = g.createRadialGradient(500, 300, 6, 500, 300, 150);
    fg.addColorStop(0, "rgba(255,246,206,0.95)");
    fg.addColorStop(1, "rgba(255,236,178,0)");
    g.fillStyle = fg;
    g.fillRect(380, 40, 260, 340);
  });
  p.poly(bez([500, 182], [536, 260], [500, 312], [500, 312], 22).concat(
    bez([500, 312], [500, 312], [464, 260], [500, 182], 22).slice(1),
  ), "#ffe6a2", 0);
  // wick
  p.stroke([[500, 334], [500, 374]], 13);
  // wax column, lit from the left
  const col = rrect(404, 382, 596, 894, 24);
  p.gradFill(col, "#f9ecd1", "#c9ae86", rad(-118), 0.16);
  p.poly(col, null, 14);
  // three drips hanging over the lip, uneven on purpose: tops tucked under the molten top
  for (const [x, len] of [[438, 58], [502, 34], [558, 76]] as const) {
    const d = bez([x - 21, 392], [x - 24, 392 + len], [x - 12, 400 + len], [x, 402 + len], 12).concat(
      bez([x, 402 + len], [x + 12, 400 + len], [x + 24, 392 + len], [x + 21, 392], 12).slice(1),
    );
    p.poly(d, "#f8ebd0", 10);
  }
  // the molten top and its lip
  p.ell(500, 384, 96, 30, "#fbf3e0", 12);
  p.ell(500, 384, 62, 15, "#e9d4ae", 0);
};

/** fit the drawing into px, the way emojis.ts refits its sheets: 88 % of the box, centred */
const render = (draw: (p: Pen) => void, px: number): string => {
  const src = document.createElement("canvas");
  src.width = src.height = 1000;
  const g0 = src.getContext("2d", { willReadFrequently: true })!;
  draw(new Pen(g0));
  let x0 = 1000, y0 = 1000, x1 = 0, y1 = 0;
  const d = g0.getImageData(0, 0, 1000, 1000).data;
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
  const k = 880 / Math.max(w, h);
  const cv = document.createElement("canvas");
  cv.width = cv.height = px;
  const g = cv.getContext("2d")!;
  g.scale(px / 1000, px / 1000);
  g.translate(500 - k * (x0 + w / 2), 500 - k * (y0 + h / 2));
  g.scale(k, k);
  g.drawImage(src, 0, 0);
  return cv.toDataURL("image/png");
};

const cache: Record<string, string> = {};

export const heartUrl = (id: HeartId, px: number): string => {
  const key = `heart_${id}@${px}`;
  if (!cache[key]) cache[key] = render((p) => body(p, id), px);
  return cache[key];
};

/** the candle is drawn to a known frame (x 404..596, y 86..894) so it can be placed by arithmetic */
export const candleUrl = (px: number): string => {
  const key = `candle@${px}`;
  if (!cache[key]) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = px;
    const g = cv.getContext("2d")!;
    const k = px / 1000;
    g.setTransform(k, 0, 0, k, 0, 0);
    candle(new Pen(g));
    cache[key] = cv.toDataURL("image/png");
  }
  return cache[key];
};

export const INK_HEX = INK;
export const BODY_INK = mul("#17111c", [1, 1, 1]);
