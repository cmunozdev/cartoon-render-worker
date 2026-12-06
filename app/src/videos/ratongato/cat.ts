// The cat: one flat cartoon card in the engine's own idiom (600 x 1000 design units, soles at y = 975,
// plum ink #241726, two-tone painted crescent, stick limbs, ink-dot paws). Same construction as fox.ts —
// the palette, the shorter muzzle, the tall pointed ears, the tabby stripes and the thin banded tail are
// what make him read as a cat and not as a small fox. Profile view facing screen-right; the cast mirrors
// the card when he faces left (perched on the limb, looking down at the fox).
import { Pen, INK, mul } from "./toon";

export const FUR = "#9aa3b3";
export const BELLY = "#f6f0e2";
export const SOCK = "#3f4450";
export const NOSE = "#3a2b30";
export const EAR_IN = "#e8b3b8";
export const MOUTH = "#5a1e28";
export const STRIPE = "#6f7889";
export const EYE = "#8fc46a";

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
type P2 = [number, number];
const lerp = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const curve = (a: P2, k: P2, b: P2, n = 14): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]);
  }
  return out;
};
const rotPts = (pts: P2[], a: number, c: P2): P2[] =>
  pts.map(([x, y]): P2 => [c[0] + (x - c[0]) * Math.cos(a) - (y - c[1]) * Math.sin(a), c[1] + (x - c[0]) * Math.sin(a) + (y - c[1]) * Math.cos(a)]);

export type CatExpr = "neutral" | "curious" | "determined" | "strain" | "shock" | "pant" | "smug" | "disdain" | "sad" | "happy";
export type CatArm = "down" | "reach" | "back" | "hip" | "wave" | "shrug";
export type CatLegs = "stand" | "walk" | "crouch" | "tuck" | "splay" | "sit";

export type CatPose = {
  /** hip height in design units (640 = standing) */
  hip?: number;
  /** body lean in degrees, + = forward (toward the snout) */
  lean?: number;
  /** head pitch in degrees, + = looking up */
  headTilt?: number;
  arm?: CatArm;
  armK?: number;
  legs?: CatLegs;
  phase?: number;
  /** tail angle: 0 = up and back, + = raised higher */
  tail?: number;
  expr?: CatExpr;
  blink?: number;
  look?: number;
  squash?: number;
  earBack?: number;
  tongue?: boolean;
  pant?: number;
  light?: number;
};

const DEF_LIGHT = rad(-120);

/** long thin banded tail: one closed silhouette, dark tip */
const tailShape = (root: P2, angle: number, lift: number) => {
  const a = rad(angle);
  const p0: P2 = [0, 8], p1: P2 = [-108, 44 - lift * 0.5], p2: P2 = [-196, -206 - lift];
  const spine = curve(p0, p1, p2, 22).map(([x, y]): P2 => [root[0] + x * Math.cos(a) - y * Math.sin(a), root[1] + x * Math.sin(a) + y * Math.cos(a)]);
  const left: P2[] = [], right: P2[] = [], n = spine.length;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), p = spine[i], q = spine[Math.min(n - 1, i + 1)], r = spine[Math.max(0, i - 1)];
    let nx = q[1] - r[1], ny = r[0] - q[0];
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const w = 15 + 20 * Math.sin(Math.PI * Math.min(1, t ** 0.8));
    left.push([p[0] + nx * w, p[1] + ny * w]);
    right.push([p[0] - nx * w, p[1] - ny * w]);
  }
  const all = [...left, ...right.slice().reverse()];
  const i0 = Math.floor(n * 0.82);
  return { all, tip: [...left.slice(i0), ...right.slice(i0).reverse()], spine, n };
};

const paw = (p: Pen, x: number, y: number, r: number, col: string, ol: number) => {
  p.ell(x, y, r * 1.05, r * 0.7, col, ol, 0, 360, -6);
  p.dot(x + r * 0.62, y - r * 0.16, Math.max(1.6, r * 0.15), INK);
};

/** cat eye: almond lid, green iris, vertical slit pupil */
const catEye = (p: Pen, x: number, y: number, u: number, expr: CatExpr, lid: number, look: number) => {
  if (lid > 0.5) { p.stroke([[x - 12 * u, y + 2 * u], [x + 12 * u, y - 2 * u]], 4.6 * u); return; }
  if (expr === "happy" || expr === "smug") { p.arc(x, y + 4 * u, 13 * u, 9 * u, 200, 340, 4.8 * u); return; }
  if (expr === "strain") { p.stroke([[x + 10 * u, y - 7 * u], [x - 6 * u, y], [x + 10 * u, y + 7 * u]], 4.6 * u); return; }
  if (expr === "shock") { p.ell(x, y, 14 * u, 14 * u, "#ffffff", 3 * u); p.ell(x + look * 2 * u, y, 4 * u, 11 * u, INK, 0); return; }
  const half = expr === "disdain";
  if (half) {
    p.ell(x, y + 5 * u, 11 * u, 3.4 * u, INK, 0, 0, 200);
    p.stroke([[x - 12 * u, y + 4 * u], [x + 12 * u, y + 2 * u]], 4 * u);
    return;
  }
  p.ell(x + look * 2.2 * u, y, 13 * u, 10.5 * u, EYE, 2.6 * u);
  p.ell(x + look * 2.6 * u, y, 3.6 * u, 9.5 * u, INK, 0);
  p.stroke([[x - 13 * u, y - 9 * u], [x + 1 * u, y - 12 * u], [x + 12 * u, y - 9 * u]], 3.2 * u);
};

const catMouth = (p: Pen, mx: number, my: number, u: number, expr: CatExpr, tongue: boolean) => {
  if (expr === "pant" || tongue) {
    p.ell(mx, my + 5 * u, 15 * u, 13 * u, MOUTH, 3 * u);
    p.ell(mx + 2 * u, my + 15 * u, 9 * u, 15 * u, "#f0808a", 2.6 * u);
    p.ell(mx - 4 * u, my + 1 * u, 9 * u, 3 * u, "#ffffff", 0);
  } else if (expr === "shock") {
    p.ell(mx, my + 2 * u, 8 * u, 11 * u, MOUTH, 3.2 * u);
  } else if (expr === "smug" || expr === "disdain") {
    p.stroke([[mx - 13 * u, my + 5 * u], [mx + 1 * u, my - 3 * u], [mx + 13 * u, my + 3 * u]], 4.2 * u);
  } else if (expr === "strain" || expr === "sad") {
    p.arc(mx - 2 * u, my + 9 * u, 11 * u, 5 * u, 200, 340, 4.2 * u);
  } else if (expr === "happy") {
    p.arc(mx - 2 * u, my - 2 * u, 12 * u, 8 * u, 20, 160, 4.2 * u);
  } else {
    p.stroke([[mx - 14 * u, my], [mx + 2 * u, my + 3 * u], [mx + 13 * u, my - 1 * u]], 3.8 * u);
  }
};

/** one cat in profile facing screen-right, on the 600 x 1000 design canvas */
export const catSide = (p: Pen, o: CatPose) => {
  const hipY0 = o.hip ?? 660, lean = o.lean ?? 0, headTilt = o.headTilt ?? 0;
  const light = o.light ?? DEF_LIGHT, expr = o.expr ?? "neutral", lid = o.blink ?? 0, tongue = !!o.tongue;
  const squash = o.squash ?? 0, pant = o.pant ?? 0, earBack = o.earBack ?? 0;
  const u = 1.7;
  const ow = 5 * u;
  const hip: P2 = [270, hipY0 + squash * 24];
  const line = (pts: P2[], col: string, w: number) => p.line(pts, col, w);

  // ---------------- tail ----------------
  const { all: tailAll, tip: tailTip, spine, n: tn } = tailShape([hip[0] - 22, hip[1] - 8], -18 + (o.tail ?? 0), o.tail ?? 0);
  p.shadedFill(tailAll, FUR, mul(FUR, [0.68, 0.6, 0.66]), light, 170, 0.4);
  p.poly(tailTip, SOCK, 0);
  // tabby bands across the tail
  for (const k of [0.36, 0.54, 0.7]) {
    const i = Math.min(tn - 2, Math.max(1, Math.floor(k * tn)));
    const a = spine[i - 1], b = spine[i + 1];
    let nx = b[1] - a[1], ny = a[0] - b[0];
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const w = 22;
    p.poly([[b[0] + nx * w, b[1] + ny * w], [b[0] - nx * w, b[1] - ny * w], [b[0] - nx * w * 0.7 + (b[0] - a[0]) * 0.5, b[1] - ny * w * 0.7 + (b[1] - a[1]) * 0.5], [b[0] + nx * w * 0.7 + (b[0] - a[0]) * 0.5, b[1] + ny * w * 0.7 + (b[1] - a[1]) * 0.5]], STRIPE, 0);
  }
  p.poly(tailAll, null, ow);

  // ---------------- hind legs (far, then near) ----------------
  const legs = o.legs ?? "stand", phase = o.phase ?? 0;
  type L = { hip: P2; knee: P2; hock: P2; toe: P2 };
  const legPts = (side: number, walk: number): L => {
    const hx = hip[0] + side * 16, hy = hip[1];
    if (legs === "tuck") return { hip: [hx, hy], knee: [hx + 34, hy + 46], hock: [hx - 44, hy + 80], toe: [hx - 104, hy + 118] };
    if (legs === "splay") return { hip: [hx, hy], knee: [hx + 66, hy + 86], hock: [hx + 46, hy + 172], toe: [hx + 104, 944] };
    if (legs === "sit") return { hip: [hx - 6, hy + 26], knee: [hx + 84, hy + 74], hock: [hx + 18, hy + 128], toe: [hx + 104, 956] };
    if (legs === "crouch") return { hip: [hx, hy], knee: [hx + 72, hy + 96], hock: [hx + 12, hy + 196], toe: [hx + 80, 962] };
    const sw = legs === "walk" ? Math.sin(Math.PI * 2 * (phase + walk)) : 0;
    return {
      hip: [hx, hy],
      knee: [hx + 56 + sw * 30, hy + 90],
      hock: [hx + 18 + sw * 46, hy + 176],
      toe: [hx + 78 + sw * 58, 962],
    };
  };
  const haunch = (side: number) => {
    const c: P2 = [hip[0] + side * 2, hip[1] + 18];
    p.ell(c[0], c[1], 78, 86, side < 0 ? mul(FUR, [0.78, 0.72, 0.76]) : mul(FUR, [0.94, 0.9, 0.92]), 0);
  };
  const drawHind = (L: L, col: string, sock: string, w: number) => {
    line([L.hip, L.knee, L.hock], col, w * 1.35);
    line([L.hock, L.toe], sock, w * 0.44);
    paw(p, L.toe[0], L.toe[1], 18 * (w / 38), sock, 3.2);
  };
  haunch(-1); haunch(1);
  drawHind(legPts(-1, 0.5), mul(FUR, [0.74, 0.68, 0.72]), mul(SOCK, [0.8, 0.78, 0.82]), 32);
  drawHind(legPts(1, 0), FUR, SOCK, 38);

  // ---------------- arms ----------------
  const shoulderY = hipY0 - 150;
  const armPts = (side: number, kind: CatArm, k: number): P2[] => {
    const S: P2 = [316 + side * 14, shoulderY];
    if (kind === "reach") {
      const E = lerp([330, 452], [398, 424], k), H = lerp([356, 540], [520, 336], k);
      return [S, E, H];
    }
    if (kind === "back") return [S, [S[0] - 40, S[1] + 58], [S[0] - 62, S[1] + 112]];
    if (kind === "hip") return [S, [S[0] + 40, S[1] + 52], [S[0] + 26, S[1] + 98]];
    if (kind === "wave") return [S, [S[0] + 46, S[1] + 14], [S[0] + 70, S[1] - 44]];
    if (kind === "shrug") return [S, [S[0] + 48, S[1] + 12], [S[0] + 72, S[1] + 2]];
    if (legs === "sit") return [S, [S[0] + 40, S[1] + 150], [S[0] + 26, 950]];
    return [S, [S[0] + 40, S[1] + 62], [S[0] + 52, S[1] + 116]];
  };
  const arm = o.arm ?? "down", armK = clamp(o.armK ?? 1, 0, 1);
  const far = armPts(-1, arm, armK).map(([x, y]): P2 => [x - 10, y + 2]);
  line(far, mul(FUR, [0.74, 0.68, 0.72]), 20);
  paw(p, far[2][0], far[2][1], 12, mul(SOCK, [0.85, 0.82, 0.86]), 2.4);

  // ---------------- torso ----------------
  const torsoC: P2 = [286, hipY0 - 82];
  const torsoPts: P2[] = [];
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    const e = 2 / (s < 0 ? 2.25 : 1.9);
    const X = Math.sign(c) * Math.abs(c) ** e, Y = Math.sign(s) * Math.abs(s) ** e;
    torsoPts.push([torsoC[0] + 98 * X * (1 + 0.07 * Y), torsoC[1] + 116 * Y]);
  }
  const torso = rotPts(torsoPts, rad(lean), hip);
  p.shadedFill(torso, FUR, mul(FUR, [0.68, 0.6, 0.66]), light, 140, 0.42);
  const bib: P2[] = [[torsoC[0] + 26, torsoC[1] - 84], [torsoC[0] + 70, torsoC[1] - 26], [torsoC[0] + 64, torsoC[1] + 58],
    [torsoC[0] + 26, torsoC[1] + 104], [torsoC[0] - 2, torsoC[1] + 52], [torsoC[0] + 4, torsoC[1] - 24]];
  p.poly(rotPts(bib, rad(lean), hip), BELLY, 0);
  // back stripes
  for (const [dx, dy, w2, h2, rt] of [[-56, -44, 13, 40, -24], [-72, 16, 12, 36, -12], [-54, 74, 10, 28, 2]] as const) {
    const box: P2[] = [[torsoC[0] + dx - w2, torsoC[1] + dy - h2], [torsoC[0] + dx + w2, torsoC[1] + dy - h2],
      [torsoC[0] + dx + w2, torsoC[1] + dy + h2], [torsoC[0] + dx - w2, torsoC[1] + dy + h2]];
    p.poly(rotPts(rotPts(box, rad(rt), torsoC), rad(lean), hip), STRIPE, 0);
  }
  p.poly(torso, null, ow);

  // ---------------- neck + head ----------------
  const neckBase: P2 = [326, hipY0 - 184];
  const neckPts: P2[] = [[neckBase[0] - 42, neckBase[1] + 42], [neckBase[0] + 44, neckBase[1] + 26], [neckBase[0] + 58, neckBase[1] - 44],
    [neckBase[0] + 10, neckBase[1] - 76], [neckBase[0] - 36, neckBase[1] - 34]];
  p.rot = [rad(lean), hip[0], hip[1]];
  p.shadedFill(neckPts, FUR, mul(FUR, [0.7, 0.62, 0.68]), light, 90, 0.4);
  p.poly(neckPts, null, ow);
  p.rot = null;
  const ruff: P2[] = [[neckBase[0] + 16, neckBase[1] - 36], [neckBase[0] + 52, neckBase[1] - 46], [neckBase[0] + 46, neckBase[1] - 4],
    [neckBase[0] + 70, neckBase[1] + 10], [neckBase[0] + 36, neckBase[1] + 32], [neckBase[0] + 10, neckBase[1] + 6]];
  p.poly(rotPts(ruff, rad(lean), hip), BELLY, 2.4);

  const headPivot: P2 = [332, hipY0 - 204];
  const hx = 362, hy = hipY0 - 306; // skull centre
  p.rot = [rad(lean) - rad(headTilt), headPivot[0], headPivot[1]];
  // far ear: tall, pointed, wide at the base
  const eb = earBack * 42;
  const farEar: P2[] = [[hx - 56 - eb * 0.6, hy - 48], [hx - 74 - eb, hy - 176 + eb * 0.25], [hx - 8, hy - 66]];
  p.poly(farEar, mul(FUR, [0.8, 0.72, 0.78]), ow);
  p.poly([[hx - 48 - eb * 0.5, hy - 66], [hx - 62 - eb * 0.8, hy - 150 + eb * 0.2], [hx - 20, hy - 74]], mul(FUR, [0.58, 0.42, 0.44]), 0);
  // near ear
  const nearEar: P2[] = [[hx - 6 - eb, hy - 58], [hx + 26 - eb, hy - 212 + eb * 0.2], [hx + 76, hy - 56]];
  p.shadedFill(nearEar, FUR, mul(FUR, [0.7, 0.6, 0.66]), light, 88, 0.35);
  p.poly(nearEar, null, ow);
  p.poly([[hx + 20 - eb * 0.5, hy - 80], [hx + 30 - eb * 0.6, hy - 176 + eb * 0.2], [hx + 58, hy - 72]], EAR_IN, 0);
  p.poly([[hx + 22 - eb * 0.6, hy - 186 + eb * 0.2], [hx + 28 - eb * 0.6, hy - 212 + eb * 0.2], [hx + 42 - eb * 0.4, hy - 172]], SOCK, 0);
  // skull: rounder than the fox's
  const skull: P2[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    const e = 2 / (s < 0 ? 2.0 : 1.85);
    const X = Math.sign(c) * Math.abs(c) ** e, Y = Math.sign(s) * Math.abs(s) ** e;
    skull.push([hx + 100 * X * (1 - 0.05 * Y), hy + 94 * Y]);
  }
  p.shadedFill(skull, FUR, mul(FUR, [0.7, 0.62, 0.68]), light, 110, 0.4);
  // forehead stripes
  for (const [dx, w1] of [[-18, 7], [6, 8], [30, 7]] as const) p.poly([[hx + dx - w1, hy - 84], [hx + dx + w1, hy - 88], [hx + dx + w1 * 0.5, hy - 44], [hx + dx - w1 * 0.5, hy - 44]], STRIPE, 0);
  // short muzzle (much shorter than the fox's)
  const snout: P2[] = [[hx + 44, hy - 40], [hx + 108, hy - 14], [hx + 138, hy - 2], [hx + 106, hy + 22], [hx + 50, hy + 36]];
  p.poly(snout, FUR, ow);
  p.poly([[hx + 52, hy + 32], [hx + 104, hy + 16], [hx + 136, hy - 1], [hx + 128, hy + 24], [hx + 100, hy + 44], [hx + 62, hy + 52]], BELLY, 2.8);
  // nose: small and pink-grey
  p.poly([[hx + 138, hy - 10], [hx + 152, hy - 4], [hx + 138, hy + 6]], NOSE, 2.4);
  p.dot(hx + 141, hy - 5, 2.2, "#ffffff");
  // eye + brow
  const ex = hx + 52, ey = hy - 16;
  catEye(p, ex, ey, u, expr, lid, o.look ?? 0);
  const by = ey - 32;
  const tilt = expr === "determined" || expr === "strain" ? 8 : expr === "disdain" ? -5 : expr === "sad" ? -7 : 0;
  p.stroke([[ex - 16 * u, by + tilt], [ex + 1 * u, by - 4], [ex + 16 * u, by + 5 - tilt]], 3.6);
  catMouth(p, hx + 104, hy + 28, u, expr, tongue);
  // long whiskers
  for (const s of [-1, 1]) p.stroke([[hx + 104, hy + 10], [hx + 186, hy + 2 + s * 16]], 1.3);
  p.stroke([[hx + 104, hy + 18], [hx + 182, hy + 26]], 1.2);
  p.rot = null;

  // ---------------- near arm ----------------
  const near = armPts(1, arm, armK);
  line(near, FUR, 24);
  paw(p, near[2][0], near[2][1], 14, SOCK, 2.6);

  // ---------------- acting extras ----------------
  if (expr === "strain" && pant > 0) p.ell(hx - 34, hy - 44, 5, 9, "#9fd4ff", 2.2);
  if (pant > 0.05) {
    for (let i = 0; i < 3; i++) {
      const a = pant * 6 + i * 1.7;
      p.arc(hx + 172 + i * 13, hy + 20 - i * 7 + Math.sin(a) * 3, 9 + i * 2, 7 + i * 2, 200, 340, 2.2, "#ffffff");
    }
  }
};
