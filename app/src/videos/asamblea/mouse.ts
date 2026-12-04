// The mice: one flat cartoon card family in the engine's idiom (600 x 1000 design units, soles at y = 975,
// plum ink #241726, painted crescents, stick limbs, ink-dot paws) — same construction, skeleton and leg
// kinematics as cat.ts / fox.ts, so what changes is what makes a mouse read as a mouse:
// a big round ear pair (not pointed), a longer tapering snout with a pink nose at the tip, thin whiskers,
// a hairless whip of a tail and no stripes. Two palettes share the drawing: "field" (warm wheat tan) and
// "city" (blue grey, with a waistcoat, buttons and shoes).
import { Pen, INK, mul } from "./toon";

export type MouseKind = "field" | "city" | "old";

export const PAL: Record<MouseKind, { fur: string; belly: string; ear: string; sock: string; tail: string; nose: string; sh: [number, number, number] }> = {
  field: { fur: "#cba372", belly: "#f7ecd8", ear: "#e6b3a4", sock: "#8a5f45", tail: "#d69a86", nose: "#e08b8b", sh: [0.72, 0.62, 0.64] },
  city: { fur: "#aab1c1", belly: "#f4eee4", ear: "#d9aeb1", sock: "#3f424e", tail: "#c99a9c", nose: "#df8b96", sh: [0.7, 0.62, 0.68] },
  // the old one: bone-grey fur, pale muzzle, no waistcoat; the drawing reads older by palette alone
  old: { fur: "#d7d0c2", belly: "#fbf6ea", ear: "#e2b6b0", sock: "#7d6a5e", tail: "#d8aaa0", nose: "#df8b96", sh: [0.76, 0.7, 0.74] },
};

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

export type MouseExpr = "neutral" | "curious" | "determined" | "strain" | "shock" | "pant" | "smug" | "disdain" | "sad" | "happy";
export type MouseArm = "down" | "reach" | "back" | "hip" | "wave" | "shrug" | "up";
export type MouseLegs = "stand" | "walk" | "crouch" | "tuck" | "splay" | "sit" | "run";

export type MousePose = {
  /** hip height in design units (670 = standing) */
  hip?: number;
  lean?: number;
  headTilt?: number;
  arm?: MouseArm;
  armK?: number;
  legs?: MouseLegs;
  phase?: number;
  /** tail angle: 0 = up and back, + = raised higher */
  tail?: number;
  expr?: MouseExpr;
  blink?: number;
  look?: number;
  squash?: number;
  earBack?: number;
  tongue?: boolean;
  pant?: number;
  light?: number;
  /** something held in the near paw */
  prop?: "grain" | "cheese" | "bell" | null;
};

const DEF_LIGHT = rad(-120);
const VEST = "#7d2f36";
const GOLD = "#e8c45a";
const EYE = "#241726";

/** the hairless whip: one closed silhouette, thin all the way, curling up at the tip */
const tailShape = (root: P2, angle: number, lift: number) => {
  const a = rad(angle);
  const p0: P2 = [0, 6], p1: P2 = [-120, 30 - lift * 0.55], p2: P2 = [-210, -196 - lift];
  const spine = curve(p0, p1, p2, 22).map(([x, y]): P2 => [root[0] + x * Math.cos(a) - y * Math.sin(a), root[1] + x * Math.sin(a) + y * Math.cos(a)]);
  const left: P2[] = [], right: P2[] = [], n = spine.length;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), p = spine[i], q = spine[Math.min(n - 1, i + 1)], r = spine[Math.max(0, i - 1)];
    let nx = q[1] - r[1], ny = r[0] - q[0];
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const w = 7.5 + 3.5 * Math.sin(Math.PI * Math.min(1, t ** 0.7));
    left.push([p[0] + nx * w, p[1] + ny * w]);
    right.push([p[0] - nx * w, p[1] - ny * w]);
  }
  return { all: [...left, ...right.slice().reverse()], spine, n };
};

const paw = (p: Pen, x: number, y: number, r: number, col: string, ol: number, shoe = false) => {
  if (shoe) { p.ell(x, y + r * 0.12, r * 1.18, r * 0.74, "#2b2226", ol * 0.7); return; }
  p.ell(x, y, r * 1.05, r * 0.7, col, ol, 0, 360, -6);
  p.dot(x + r * 0.6, y - r * 0.14, Math.max(1.4, r * 0.14), INK);
};

/** mouse eye: a round bead with a highlight; wide when frightened, a dash when content */
const mouseEye = (p: Pen, x: number, y: number, u: number, expr: MouseExpr, lid: number, look: number) => {
  if (lid > 0.5) { p.stroke([[x - 11 * u, y + 1 * u], [x + 11 * u, y - 1 * u]], 4.2 * u); return; }
  if (expr === "happy" || expr === "smug") { p.arc(x, y + 3 * u, 12 * u, 8 * u, 200, 340, 4.4 * u); return; }
  if (expr === "strain") { p.stroke([[x + 9 * u, y - 6 * u], [x - 5 * u, y], [x + 9 * u, y + 6 * u]], 4.2 * u); return; }
  if (expr === "shock") { p.ell(x, y, 13 * u, 13 * u, "#ffffff", 2.8 * u); p.dot(x + look * 2.4 * u, y, 5.4 * u, INK); return; }
  if (expr === "disdain") {
    p.ell(x, y + 4 * u, 10 * u, 3.2 * u, INK, 0, 0, 200);
    p.stroke([[x - 11 * u, y + 3 * u], [x + 11 * u, y + 1 * u]], 3.8 * u);
    return;
  }
  p.ell(x + look * 1.6 * u, y, 9.5 * u, 9.8 * u, EYE, 2.2 * u);
  p.dot(x + look * 1.6 * u + 3 * u, y - 3.4 * u, 3 * u, "#ffffff");
  p.stroke([[x - 11 * u, y - 10 * u], [x + 1 * u, y - 12 * u], [x + 10 * u, y - 9 * u]], 2.8 * u);
};

const mouseMouth = (p: Pen, mx: number, my: number, u: number, expr: MouseExpr, tongue: boolean) => {
  if (expr === "pant" || tongue) {
    p.ell(mx, my + 4 * u, 13 * u, 11 * u, "#5a1e28", 2.8 * u);
    p.ell(mx + 1 * u, my + 13 * u, 8 * u, 13 * u, "#f0808a", 2.4 * u);
  } else if (expr === "shock") {
    p.ell(mx, my + 2 * u, 7 * u, 10 * u, "#5a1e28", 3 * u);
  } else if (expr === "smug" || expr === "disdain") {
    p.stroke([[mx - 12 * u, my + 4 * u], [mx + 1 * u, my - 3 * u], [mx + 12 * u, my + 2 * u]], 3.8 * u);
  } else if (expr === "strain" || expr === "sad") {
    p.arc(mx - 2 * u, my + 8 * u, 10 * u, 4.6 * u, 200, 340, 4 * u);
  } else if (expr === "happy") {
    p.arc(mx - 2 * u, my - 2 * u, 11 * u, 7 * u, 20, 160, 4 * u);
  } else {
    p.stroke([[mx - 12 * u, my], [mx + 2 * u, my + 3 * u], [mx + 11 * u, my - 1 * u]], 3.6 * u);
  }
};

/** one mouse in profile facing screen-right, on the 600 x 1000 design canvas */
export const mouseSide = (p: Pen, o: MousePose, kind: MouseKind = "field") => {
  const C = PAL[kind];
  const FUR = C.fur, BELLY = C.belly, SOCK = C.sock, NOSE = C.nose, EAR_IN = C.ear;
  const hipY0 = o.hip ?? 670, lean = o.lean ?? 0, headTilt = o.headTilt ?? 0;
  const light = o.light ?? DEF_LIGHT, expr = o.expr ?? "neutral", lid = o.blink ?? 0, tongue = !!o.tongue;
  const squash = o.squash ?? 0, pant = o.pant ?? 0, earBack = o.earBack ?? 0;
  const u = 1.7;
  const ow = 5 * u;
  const hip: P2 = [270, hipY0 + squash * 22];
  const line = (pts: P2[], col: string, w: number) => p.line(pts, col, w);

  // ---------------- tail ----------------
  const { all: tailAll, spine, n: tn } = tailShape([hip[0] - 20, hip[1] - 6], -14 + (o.tail ?? 0), o.tail ?? 0);
  p.shadedFill(tailAll, C.tail, mul(C.tail, [0.72, 0.62, 0.66]), light, 150, 0.42);
  p.poly(tailAll, null, ow * 0.8);
  {
    const i = Math.min(tn - 2, Math.max(1, Math.floor(0.85 * tn)));
    const a = spine[i - 1], b = spine[i + 1];
    let nx = b[1] - a[1], ny = a[0] - b[0];
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    p.poly([[b[0] + nx * 8, b[1] + ny * 8], [b[0] - nx * 8, b[1] - ny * 8], [b[0] - nx * 7 + (b[0] - a[0]) * 0.5, b[1] - ny * 7 + (b[1] - a[1]) * 0.5], [b[0] + nx * 7 + (b[0] - a[0]) * 0.5, b[1] + ny * 7 + (b[1] - a[1]) * 0.5]], mul(C.tail, [0.86, 0.78, 0.82]), 0);
  }

  // ---------------- hind legs (far, then near) ----------------
  const legs = o.legs ?? "stand", phase = o.phase ?? 0;
  type L = { hip: P2; knee: P2; hock: P2; toe: P2 };
  const legPts = (side: number, walk: number): L => {
    const hx = hip[0] + side * 16, hy = hip[1];
    if (legs === "tuck") return { hip: [hx, hy], knee: [hx + 34, hy + 46], hock: [hx - 44, hy + 80], toe: [hx - 104, hy + 118] };
    if (legs === "splay") return { hip: [hx, hy], knee: [hx + 66, hy + 86], hock: [hx + 46, hy + 172], toe: [hx + 104, 944] };
    if (legs === "sit") return { hip: [hx - 6, hy + 26], knee: [hx + 84, hy + 74], hock: [hx + 18, hy + 128], toe: [hx + 104, 956] };
    if (legs === "crouch") return { hip: [hx, hy], knee: [hx + 72, hy + 96], hock: [hx + 12, hy + 196], toe: [hx + 80, 962] };
    if (legs === "run") {
      const sw = Math.sin(Math.PI * 2 * (phase + walk));
      return { hip: [hx, hy], knee: [hx + 40 + sw * 54, hy + 88], hock: [hx + 10 + sw * 62, hy + 176], toe: [hx + 62 + sw * 92, 950] };
    }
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
    p.ell(c[0], c[1], 72, 80, side < 0 ? mul(FUR, [0.78, 0.72, 0.76]) : mul(FUR, [0.94, 0.9, 0.92]), 0);
  };
  const drawHind = (L: L, col: string, sock: string, w: number) => {
    line([L.hip, L.knee, L.hock], col, w * 1.35);
    line([L.hock, L.toe], sock, w * 0.46);
    paw(p, L.toe[0], L.toe[1], 16 * (w / 38), kind === "city" ? "#2b2226" : sock, 3.2, kind === "city");
  };
  haunch(-1); haunch(1);
  drawHind(legPts(-1, 0.5), mul(FUR, [0.74, 0.68, 0.72]), mul(FUR, [0.72, 0.62, 0.66]), 32);
  drawHind(legPts(1, 0), FUR, SOCK, 38);

  // ---------------- arms ----------------
  const shoulderY = hipY0 - 150;
  const armPts = (side: number, k2: MouseArm, k: number): P2[] => {
    const S: P2 = [316 + side * 14, shoulderY];
    if (k2 === "reach") {
      const E = lerp([330, 452], [398, 424], k), H = lerp([356, 540], [520, 336], k);
      return [S, E, H];
    }
    if (k2 === "up") return [S, [S[0] + 34, S[1] - 58], [S[0] + 46, S[1] - 118]];
    if (k2 === "back") return [S, [S[0] - 40, S[1] + 58], [S[0] - 62, S[1] + 112]];
    if (k2 === "hip") return [S, [S[0] + 40, S[1] + 52], [S[0] + 26, S[1] + 98]];
    if (k2 === "wave") return [S, [S[0] + 46, S[1] + 14], [S[0] + 70, S[1] - 44]];
    if (k2 === "shrug") return [S, [S[0] + 48, S[1] + 12], [S[0] + 72, S[1] + 2]];
    if (legs === "sit") return [S, [S[0] + 40, S[1] + 150], [S[0] + 26, 950]];
    return [S, [S[0] + 40, S[1] + 62], [S[0] + 52, S[1] + 116]];
  };
  const arm = o.arm ?? "down", armK = clamp(o.armK ?? 1, 0, 1);
  const far = armPts(-1, arm, armK).map(([x, y]): P2 => [x - 10, y + 2]);
  line(far, mul(FUR, [0.74, 0.68, 0.72]), 20);
  paw(p, far[2][0], far[2][1], 12, mul(FUR, [0.82, 0.76, 0.8]), 2.4, kind === "city");

  // ---------------- torso ----------------
  const torsoC: P2 = [286, hipY0 - 78];
  const torsoPts: P2[] = [];
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    const e = 2 / (s < 0 ? 2.25 : 1.9);
    const X = Math.sign(c) * Math.abs(c) ** e, Y = Math.sign(s) * Math.abs(s) ** e;
    torsoPts.push([torsoC[0] + 104 * X * (1 + 0.06 * Y), torsoC[1] + 120 * Y]);
  }
  const torso = rotPts(torsoPts, rad(lean), hip);
  p.shadedFill(torso, FUR, mul(FUR, C.sh), light, 140, 0.42);
  const bib: P2[] = [[torsoC[0] + 26, torsoC[1] - 78], [torsoC[0] + 66, torsoC[1] - 22], [torsoC[0] + 60, torsoC[1] + 54],
    [torsoC[0] + 24, torsoC[1] + 96], [torsoC[0] - 2, torsoC[1] + 48], [torsoC[0] + 4, torsoC[1] - 22]];
  p.poly(rotPts(bib, rad(lean), hip), BELLY, 0);
  if (kind === "city") {
    const vest: P2[] = [[torsoC[0] + 30, torsoC[1] - 96], [torsoC[0] + 84, torsoC[1] - 24], [torsoC[0] + 78, torsoC[1] + 58],
      [torsoC[0] + 34, torsoC[1] + 100], [torsoC[0] + 12, torsoC[1] + 36], [torsoC[0] + 16, torsoC[1] - 40]];
    p.poly(rotPts(vest, rad(lean), hip), VEST, 2.4);
    for (const [dx, dy] of [[62, -12], [56, 44]] as const) p.dot(torsoC[0] + dx, torsoC[1] + dy, 5, GOLD);
  }
  p.poly(torso, null, ow);

  // ---------------- neck + head ----------------
  const neckBase: P2 = [320, hipY0 - 166];
  const neckPts: P2[] = [[neckBase[0] - 58, neckBase[1] + 54], [neckBase[0] + 62, neckBase[1] + 34], [neckBase[0] + 76, neckBase[1] - 34],
    [neckBase[0] + 16, neckBase[1] - 70], [neckBase[0] - 50, neckBase[1] - 28]];
  p.rot = [rad(lean), hip[0], hip[1]];
  p.shadedFill(neckPts, FUR, mul(FUR, C.sh), light, 90, 0.4);
  p.poly(neckPts, null, ow);
  p.rot = null;
  // a bib of pale fur under the chin, kept inside the neck silhouette
  const ruff: P2[] = [[neckBase[0] + 20, neckBase[1] - 40], [neckBase[0] + 50, neckBase[1] - 26], [neckBase[0] + 46, neckBase[1] + 8],
    [neckBase[0] + 26, neckBase[1] + 20], [neckBase[0] + 18, neckBase[1] - 12]];
  p.poly(rotPts(ruff, rad(lean), hip), BELLY, 0);

  const headPivot: P2 = [334, hipY0 - 190];
  const hx = 366, hy = hipY0 - 282; // skull centre
  p.rot = [rad(lean) - rad(headTilt), headPivot[0], headPivot[1]];
  const eb = earBack * 40;
  // far ear: a round disc, tilted back
  p.ell(hx - 48 - eb * 0.6, hy - 54, 40, 40, mul(FUR, [0.8, 0.72, 0.78]), ow);
  p.ell(hx - 48 - eb * 0.6, hy - 54, 26, 26, mul(EAR_IN, [0.74, 0.64, 0.68]), 0);
  // skull: a small round head
  const skull: P2[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    const e = 2 / (s < 0 ? 2.0 : 1.85);
    const X = Math.sign(c) * Math.abs(c) ** e, Y = Math.sign(s) * Math.abs(s) ** e;
    skull.push([hx + 96 * X * (1 - 0.05 * Y), hy + 90 * Y]);
  }
  p.shadedFill(skull, FUR, mul(FUR, C.sh), light, 110, 0.4);
  // the long tapering snout: the whole point of the silhouette
  const snout: P2[] = [[hx + 26, hy - 34], [hx + 104, hy - 24], [hx + 152, hy + 2], [hx + 148, hy + 22], [hx + 96, hy + 30], [hx + 28, hy + 30]];
  p.poly(snout, FUR, ow);
  // nose at the tip + a tooth when he is pleased
  p.ell(hx + 152, hy + 5, 12, 10, NOSE, 2.4);
  p.dot(hx + 149, hy + 2, 2.6, "#ffffff");
  if (expr === "happy" || expr === "smug" || tongue) p.poly([[hx + 120, hy + 28], [hx + 131, hy + 28], [hx + 127, hy + 44]], "#ffffff", 2);
  // whiskers from the nose
  for (const s of [-1, 1]) p.stroke([[hx + 116, hy + 12], [hx + 202, hy + 2 + s * 20]], 1.4);
  p.stroke([[hx + 116, hy + 18], [hx + 196, hy + 30]], 1.3);
  p.stroke([[hx + 114, hy + 6], [hx + 194, hy - 12]], 1.3);
  // near ear: the big round one, over the skull
  const earC: P2 = [hx - 2 - eb * 0.8, hy - 88];
  p.shadedFill(
    (() => { const c: P2[] = []; for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; c.push([earC[0] + 50 * Math.cos(a), earC[1] + 48 * Math.sin(a)]); } return c; })(),
    FUR, mul(FUR, C.sh), light, 96, 0.36);
  p.ell(earC[0], earC[1], 50, 48, null, ow);
  p.ell(earC[0] + 1, earC[1] + 3, 32, 30, EAR_IN, 0);
  // eye + brow
  const ex = hx + 36, ey = hy - 44;
  mouseEye(p, ex, ey, u, expr, lid, o.look ?? 0);
  const by = ey - 26;
  const tilt = expr === "determined" || expr === "strain" ? 8 : expr === "disdain" ? -5 : expr === "sad" ? -7 : 0;
  p.stroke([[ex - 16 * u, by + tilt], [ex + 1 * u, by - 4], [ex + 16 * u, by + 5 - tilt]], 3.6);
  mouseMouth(p, hx + 110, hy + 26, u, expr, tongue);
  p.rot = null;

  // ---------------- near arm ----------------
  const near = armPts(1, arm, armK);
  line(near, FUR, 24);
  const hand = near[2];
  paw(p, hand[0], hand[1], 14, kind === "city" ? "#2b2226" : SOCK, 2.6, kind === "city");

  // ---------------- what he is holding ----------------
  if (o.prop === "grain") {
    p.ell(hand[0] + 10, hand[1] - 12, 7, 15, "#d8a94e", 2.6, 0, 360, -20);
    p.stroke([[hand[0] + 2, hand[1] - 24], [hand[0] + 10, hand[1] - 34]], 1.6);
  } else if (o.prop === "cheese") {
    // a big wedge in the paw: it has to read at a metre of distance
    p.poly([[hand[0] - 16, hand[1] - 30], [hand[0] + 84, hand[1] - 54], [hand[0] + 104, hand[1] + 10], [hand[0] + 4, hand[1] + 34]], "#f0c85a", 4.5);
    p.poly([[hand[0] - 16, hand[1] - 30], [hand[0] + 84, hand[1] - 54], [hand[0] + 92, hand[1] - 34], [hand[0] - 6, hand[1] - 12]], "#e0b445", 0);
    for (const [dx, dy, r] of [[30, -6, 8], [58, 2, 6], [14, 16, 5]] as const) p.dot(hand[0] + dx, hand[1] + dy, r, "#c9a03a");
  } else if (o.prop === "bell") {
    // a brass bell hanging from the paw, clear of the muzzle so the face still reads
    const bx = hand[0] + 30, by = hand[1] + 95, S = 1.45;
    p.stroke([[hand[0] + 4, hand[1] + 8], [bx, by - 44 * S]], 3.4);
    p.poly([[bx - 30 * S, by + 40 * S], [bx + 30 * S, by + 40 * S], [bx + 22 * S, by - 24 * S], [bx - 22 * S, by - 24 * S]], "#e8c45a", 4.2);
    p.ell(bx, by, 26 * S, 10 * S, "#e8c45a", 3.6);
    p.ell(bx, by - 24 * S, 22 * S, 8 * S, "#f2d77e", 2.8);
    p.ell(bx, by + 42 * S, 11 * S, 8 * S, "#8a6a24", 3);
    p.ell(bx - 10, by + 6, 5 * S, 9 * S, "#fdf0bd", 0);
  }

  // ---------------- acting extras ----------------
  if (pant > 0.05) {
    for (let i = 0; i < 3; i++) {
      const a = pant * 6 + i * 1.7;
      p.arc(hx + 178 + i * 12, hy + 18 - i * 6 + Math.sin(a) * 3, 8 + i * 2, 6 + i * 2, 200, 340, 2, "#ffffff");
    }
  }
  if (expr === "strain" && pant > 0) p.ell(hx - 30, hy - 40, 4.4, 8, "#9fd4ff", 2);
};
