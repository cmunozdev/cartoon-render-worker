// The deer: one flat cartoon card in the engine's own idiom (600 x 1000 design units, hooves at y = 975,
// plum ink #241726, two-tone painted coat, stick limbs, brush antlers). Profile view facing screen-right;
// the cast mirrors the card when he faces left. Same skeleton and Pen as fox.ts, with the deer's silhouette
// cues: long slim legs, small tail, long ears, and the branching antlers that will get him caught.
import { Pen, INK, mul } from "./toon";

export const COAT = "#b17a4c";
export const BELLY = "#f0dfc6";
export const HOOF = "#3b2a22";
export const NOSE = "#241a18";
export const EAR_IN = "#dfae95";
export const MOUTH = "#4a1620";
export const TONGUE = "#e8747c";
export const ANTLER = "#c9ab7e";
export const ANTLER_DARK = "#a98a60";

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
type P2 = [number, number];
const lerp = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const rotPts = (pts: P2[], a: number, c: P2): P2[] =>
  pts.map(([x, y]): P2 => [c[0] + (x - c[0]) * Math.cos(a) - (y - c[1]) * Math.sin(a), c[1] + (x - c[0]) * Math.sin(a) + (y - c[1]) * Math.cos(a)]);

export type DeerExpr = "neutral" | "curious" | "determined" | "strain" | "shock" | "pant" | "smug" | "disdain" | "sad" | "happy";
export type DeerArm = "down" | "reach" | "back" | "hip" | "wave" | "shrug";
export type DeerLegs = "stand" | "walk" | "crouch" | "tuck" | "splay" | "run" | "rear";

export type DeerPose = {
  /** hip height in design units (560 = standing on long legs) */
  hip?: number;
  /** body lean in degrees, + = forward (toward the snout) */
  lean?: number;
  /** head pitch in degrees, + = looking up */
  headTilt?: number;
  arm?: DeerArm;
  armK?: number;
  legs?: DeerLegs;
  phase?: number;
  /** tail angle: 0 = small flag up and back, + = raised */
  tail?: number;
  /** antlers: 0 = full, 1 = snapped off at the base (the moral close) */
  antlerBreak?: number;
  /** coat / belly colours */
  fur?: string;
  tip?: string;
  expr?: DeerExpr;
  blink?: number;
  look?: number;
  squash?: number;
  earBack?: number;
  tongue?: boolean;
  pant?: number;
  light?: number;
};

const DEF_LIGHT = rad(-120);

/** the deer's small flag of a tail: a short wedge, white underside */
const tailShape = (root: P2, angle: number, lift: number) => {
  const a = rad(angle + lift * 8);
  const pts: P2[] = [[0, 4], [-30, -26 - lift * 8], [-42, -2 - lift * 5], [-20, 16]];
  return pts.map(([x, y]): P2 => [root[0] + x * Math.cos(a) - y * Math.sin(a), root[1] + x * Math.sin(a) + y * Math.cos(a)]);
};

const hoof = (p: Pen, x: number, y: number, r: number, col: string, ol: number) => {
  p.ell(x, y, r * 0.95, r * 0.72, col, ol, 0, 360, -6);
  p.stroke([[x - r * 0.3, y - r * 0.5], [x - r * 0.34, y + r * 0.5]], 1.8, mul(col, [1.5, 1.4, 1.35]));
};

const deerEye = (p: Pen, x: number, y: number, u: number, expr: DeerExpr, lid: number, look: number) => {
  if (lid > 0.5) { p.stroke([[x - 13 * u, y + 2 * u], [x + 13 * u, y - 2 * u]], 4.6 * u); return; }
  if (expr === "happy") { p.arc(x, y + 4 * u, 14 * u, 9 * u, 200, 340, 4.8 * u); return; }
  if (expr === "strain") { p.stroke([[x + 11 * u, y - 8 * u], [x - 6 * u, y], [x + 11 * u, y + 8 * u]], 4.6 * u); return; }
  if (expr === "shock") { p.ell(x, y, 14 * u, 14 * u, "#ffffff", 3 * u); p.dot(x - 3 * u, y + 2 * u, 5.2 * u); return; }
  const half = expr === "smug" || expr === "disdain";
  if (half) {
    p.ell(x, y + 5 * u, 12 * u, 3.6 * u, INK, 0, 0, 200);
    p.stroke([[x - 13 * u, y + 4 * u], [x + 13 * u, y + 2 * u]], 4 * u);
  } else {
    p.ell(x + look * 2.6 * u, y, 13 * u, 11.5 * u, INK, 0);
  }
  p.stroke([[x - 14 * u, y - (half ? 5 : 10) * u], [x + 1 * u, y - (half ? 8 : 13) * u], [x + 13 * u, y - (half ? 6 : 10) * u]], 3.2 * u);
};

const deerMouth = (p: Pen, mx: number, my: number, u: number, expr: DeerExpr, tongue: boolean) => {
  if (expr === "pant" || tongue) {
    p.ell(mx, my + 5 * u, 15 * u, 13 * u, MOUTH, 3 * u);
    p.ell(mx + 2 * u, my + 16 * u, 9 * u, 15 * u, TONGUE, 2.6 * u);
    p.ell(mx - 4 * u, my + 1 * u, 8.5 * u, 3 * u, "#ffffff", 0);
  } else if (expr === "shock") {
    p.ell(mx, my + 2 * u, 8 * u, 10 * u, MOUTH, 3.2 * u);
  } else if (expr === "smug" || expr === "disdain") {
    p.stroke([[mx - 15 * u, my + 5 * u], [mx + 1 * u, my - 3 * u], [mx + 15 * u, my + 3 * u]], 4.2 * u);
  } else if (expr === "strain" || expr === "sad") {
    p.arc(mx - 2 * u, my + 8 * u, 11 * u, 5 * u, 200, 340, 4.2 * u);
  } else if (expr === "happy") {
    p.arc(mx - 2 * u, my - 2 * u, 13 * u, 8 * u, 20, 160, 4.2 * u);
  } else {
    p.stroke([[mx - 15 * u, my], [mx + 2 * u, my + 3 * u], [mx + 14 * u, my - 1 * u]], 3.8 * u);
  }
};

/** one antler: a main beam with four tines, drawn as ink-rimmed brush strokes */
const antler = (p: Pen, x0: number, y0: number, dir: number, s: number, col: string) => {
  const B: P2[] = [[x0, y0], [x0 + dir * 12 * s, y0 - 66 * s], [x0 + dir * 30 * s, y0 - 132 * s], [x0 + dir * 46 * s, y0 - 196 * s]];
  p.line(B, col, 9 * s);
  p.line([B[1], [B[1][0] - dir * 48 * s, B[1][1] - 24 * s]], col, 7.5 * s);
  p.line([[x0 + dir * 16 * s, y0 - 92 * s], [x0 + dir * 76 * s, y0 - 122 * s]], col, 7 * s);
  p.line([B[2], [B[2][0] + dir * 50 * s, B[2][1] - 20 * s]], col, 6.5 * s);
  p.line([B[3], [B[3][0] - dir * 6 * s, B[3][1] - 52 * s]], col, 6 * s);
  p.line([B[3], [B[3][0] + dir * 34 * s, B[3][1] + 12 * s]], col, 5.5 * s);
  p.dot(B[3][0], B[3][1] - 4 * s, 5 * s, mul(col, [0.86, 0.8, 0.8]));
};

/** one deer in profile facing screen-right, on the 600 x 1000 design canvas */
export const deerSide = (p: Pen, o: DeerPose) => {
  const hipY0 = o.hip ?? 560, lean = o.lean ?? 0, headTilt = o.headTilt ?? 0;
  const light = o.light ?? DEF_LIGHT, expr = o.expr ?? "neutral", lid = o.blink ?? 0, tongue = !!o.tongue;
  const squash = o.squash ?? 0, pant = o.pant ?? 0, earBack = o.earBack ?? 0, brk = clamp(o.antlerBreak ?? 0, 0, 1);
  const u = 1.7;
  const FUR = o.fur ?? COAT, TIP = o.tip ?? BELLY;
  const ow = 5 * u;
  const hip: P2 = [276, hipY0 + squash * 24];
  const line = (pts: P2[], col: string, w: number) => p.line(pts, col, w);

  // ---------------- tail ----------------
  const tail = tailShape([hip[0] - 22, hip[1] - 34], -6 + (o.tail ?? 0), o.tail ?? 0);
  p.shadedFill(tail, FUR, mul(FUR, [0.68, 0.6, 0.66]), light, 120, 0.4);
  p.poly(tail, null, ow);
  p.stroke([[tail[1][0] + 6, tail[1][1] + 8], [tail[2][0] + 8, tail[2][1] + 6]], 3, TIP);

  // ---------------- hind legs (far, then near) ----------------
  const legs = o.legs ?? "stand", phase = o.phase ?? 0;
  type L = { hip: P2; knee: P2; hock: P2; toe: P2 };
  const legPts = (side: number, walk: number): L => {
    const hx = hip[0] + side * 15, hy = hip[1];
    if (legs === "tuck") return { hip: [hx, hy], knee: [hx + 30, hy + 56], hock: [hx - 40, hy + 96], toe: [hx - 96, hy + 140] };
    if (legs === "rear") return { hip: [hx, hy], knee: [hx + 40, hy + 40], hock: [hx + 10, hy + 120], toe: [hx + 30, hy + 190] };
    if (legs === "splay") return { hip: [hx, hy], knee: [hx + 74, hy + 96], hock: [hx + 52, hy + 210], toe: [hx + 112, 958] };
    if (legs === "crouch") return { hip: [hx, hy + 26], knee: [hx + 70, hy + 116], hock: [hx + 10, hy + 232], toe: [hx + 76, 962] };
    const sw = legs === "walk" || legs === "run" ? Math.sin(Math.PI * 2 * (phase + walk)) : 0;
    const k = legs === "run" ? 1.5 : 1;
    return {
      hip: [hx, hy],
      knee: [hx + 54 + sw * 26 * k, hy + 126],
      hock: [hx + 14 + sw * 44 * k, hy + 252],
      toe: [hx + 70 + sw * 62 * k, 964],
    };
  };
  const haunch = (side: number) => {
    const c: P2 = [hip[0] + side * 2, hip[1] + 16];
    p.ell(c[0], c[1], 58, 70, side < 0 ? mul(FUR, [0.78, 0.72, 0.76]) : mul(FUR, [0.94, 0.9, 0.92]), 0);
  };
  const drawHind = (L: L, col: string, sock: string, w: number) => {
    line([L.hip, L.knee, L.hock], col, w);
    line([L.hock, L.toe], sock, w * 0.5);
    hoof(p, L.toe[0], L.toe[1], 15 * (w / 26), sock, 3);
  };
  haunch(-1); haunch(1);
  drawHind(legPts(-1, 0.5), mul(FUR, [0.74, 0.68, 0.72]), mul(HOOF, [0.8, 0.78, 0.82]), 23);
  drawHind(legPts(1, 0), FUR, HOOF, 26);

  // ---------------- front legs (the card's "arms") ----------------
  const shoulderY = hipY0 - 168;
  const armPts = (side: number, kind: DeerArm, k: number): P2[] => {
    const S: P2 = [322 + side * 13, shoulderY];
    if (kind === "reach") {
      const E = lerp([336, 400], [402, 372], k), H = lerp([360, 500], [522, 300], k);
      return [S, E, H];
    }
    if (kind === "back") return [S, [S[0] - 42, S[1] + 64], [S[0] - 62, S[1] + 124]];
    if (kind === "hip") return [S, [S[0] + 38, S[1] + 56], [S[0] + 24, S[1] + 104]];
    if (kind === "wave") return [S, [S[0] + 46, S[1] + 12], [S[0] + 72, S[1] - 48]];
    if (kind === "shrug") return [S, [S[0] + 48, S[1] + 10], [S[0] + 74, S[1] + 0]];
    if (legs === "rear") return [S, [S[0] + 26, S[1] - 34], [S[0] + 6, S[1] - 96]];
    const stra = legs === "run" ? 1.35 : 1;
    return [S, [S[0] + 40 + 22 * (stra - 1), S[1] + 116], [S[0] + 46 + 26 * (stra - 1), S[1] + 232]];
  };
  const arm = o.arm ?? "down", armK = clamp(o.armK ?? 1, 0, 1);
  const far = armPts(-1, arm, armK).map(([x, y]): P2 => [x - 10, y + 2]);
  line(far, mul(FUR, [0.74, 0.68, 0.72]), 14);
  hoof(p, far[2][0], far[2][1], 9, mul(HOOF, [0.85, 0.82, 0.86]), 2.4);

  // ---------------- torso ----------------
  const torsoC: P2 = [288, hipY0 - 78];
  const torsoPts: P2[] = [];
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    const e = 2 / (s < 0 ? 2.25 : 1.9);
    const X = Math.sign(c) * Math.abs(c) ** e, Y = Math.sign(s) * Math.abs(s) ** e;
    torsoPts.push([torsoC[0] + 72 * X * (1 + 0.07 * Y), torsoC[1] + 100 * Y]);
  }
  const torso = rotPts(torsoPts, rad(lean), hip);
  p.shadedFill(torso, FUR, mul(FUR, [0.68, 0.6, 0.66]), light, 130, 0.42);
  const bib: P2[] = [[torsoC[0] + 14, torsoC[1] - 62], [torsoC[0] + 44, torsoC[1] - 14], [torsoC[0] + 38, torsoC[1] + 44],
    [torsoC[0] + 12, torsoC[1] + 76], [torsoC[0] - 2, torsoC[1] + 34], [torsoC[0] + 2, torsoC[1] - 16]];
  p.poly(rotPts(bib, rad(lean), hip), TIP, 0);
  p.poly(torso, null, ow);

  // ---------------- neck + head ----------------
  const neckBase: P2 = [330, hipY0 - 178];
  const neckPts: P2[] = [[neckBase[0] - 34, neckBase[1] + 46], [neckBase[0] + 40, neckBase[1] + 22], [neckBase[0] + 54, neckBase[1] - 70],
    [neckBase[0] + 16, neckBase[1] - 96], [neckBase[0] - 28, neckBase[1] - 44]];
  p.rot = [rad(lean), hip[0], hip[1]];
  p.shadedFill(neckPts, FUR, mul(FUR, [0.7, 0.62, 0.68]), light, 84, 0.4);
  p.poly(neckPts, null, ow);
  p.rot = null;

  const headPivot: P2 = [334, hipY0 - 198];
  const hx = 372, hy = hipY0 - 320; // skull centre
  p.rot = [rad(lean) - rad(headTilt), headPivot[0], headPivot[1]];
  const eb = earBack * 46;

  // far ear (behind the skull)
  p.poly([[hx - 34 - eb * 0.6, hy - 44], [hx - 66 - eb, hy - 104 + eb * 0.2], [hx - 76 - eb * 0.6, hy - 66]], mul(FUR, [0.8, 0.72, 0.78]), ow);
  // far antler, drawn a shade darker so the pair reads in depth
  antler(p, hx - 6, hy - 58, -1, 0.78 * (1 - brk * 0.82), mul(ANTLER_DARK, [0.95, 0.92, 0.95]));

  // skull
  const skull: P2[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    const e = 2 / (s < 0 ? 2.05 : 1.7);
    const X = Math.sign(c) * Math.abs(c) ** e, Y = Math.sign(s) * Math.abs(s) ** e;
    skull.push([hx + 88 * X * (1 - 0.06 * Y), hy + 74 * Y]);
  }
  p.shadedFill(skull, FUR, mul(FUR, [0.7, 0.62, 0.68]), light, 104, 0.4);

  // muzzle: long and narrow, tipped with the nose
  const snout: P2[] = [[hx + 26, hy - 40], [hx + 104, hy - 22], [hx + 152, hy - 10], [hx + 118, hy + 16], [hx + 32, hy + 34]];
  p.poly(snout, FUR, ow);
  p.poly([[hx + 36, hy + 30], [hx + 106, hy + 12], [hx + 150, hy - 8], [hx + 142, hy + 20], [hx + 104, hy + 40], [hx + 44, hy + 48]], TIP, 2.8);
  p.ell(hx + 152, hy - 10, 12, 10, NOSE, 2.6, 0, 360, -8);
  p.dot(hx + 147, hy - 13, 2.4, "#ffffff");

  // eye + brow
  const ex = hx + 46, ey = hy - 14;
  deerEye(p, ex, ey, u, expr, lid, o.look ?? 0);
  const by = ey - 30;
  const tilt = expr === "determined" || expr === "strain" ? 8 : expr === "disdain" ? -5 : expr === "sad" ? -7 : 0;
  p.stroke([[ex - 16 * u, by + tilt], [ex + 1 * u, by - 4], [ex + 16 * u, by + 5 - tilt]], 3.6);
  deerMouth(p, hx + 112, hy + 26, u, expr, tongue);

  // near ear, leaf-shaped and tipped with dark — drawn before the near antler so the beam starts in front
  const nearEar: P2[] = [[hx + 2, hy - 40], [hx - 24, hy - 88], [hx - 58, hy - 122], [hx - 74, hy - 118],
    [hx - 60, hy - 74], [hx - 34, hy - 30]];
  p.shadedFill(nearEar, FUR, mul(FUR, [0.7, 0.6, 0.66]), light, 80, 0.35);
  p.poly(nearEar, null, ow);
  p.poly([[hx - 8, hy - 44], [hx - 28, hy - 82], [hx - 56, hy - 110], [hx - 60, hy - 82], [hx - 42, hy - 50]], EAR_IN, 0);
  // near antler, in front of the skull and the ear
  antler(p, hx + 6, hy - 56, 1, 0.94 * (1 - brk * 0.86), ANTLER);
  p.rot = null;

  // ---------------- near front leg ----------------
  const near = armPts(1, arm, armK);
  line(near, FUR, 17);
  hoof(p, near[2][0], near[2][1], 10.5, HOOF, 2.6);

  // ---------------- acting extras ----------------
  if (expr === "strain" && pant > 0) p.ell(hx - 20, hy - 30, 5, 9, "#9fd4ff", 2.2);
  if (pant > 0.05) {
    for (let i = 0; i < 3; i++) {
      const a = pant * 6 + i * 1.7;
      p.arc(hx + 178 + i * 13, hy + 26 - i * 7 + Math.sin(a) * 3, 9 + i * 2, 7 + i * 2, 200, 340, 2.2, "#ffffff");
    }
  }
};
