// The fable cast: one flat cartoon card per animal, drawn with toon.ts's Pen so the line weight,
// palette logic and two-tone painted crescents match fox.ts exactly (600 x 1000 design units,
// soles at y = 975, plum ink #241726, profile view facing screen-right).
//
// Every character shares one acting vocabulary — CastPose — with three body attitudes:
//   neutral : standing, relaxed limbs, mouth shut
//   talk    : mouth/beak open, head forward or up, one limb gesturing
//   react   : eyes wide, body recoiled or braced, ears/wings/antennae thrown back
// The animal-specific silhouette does the recognition work at phone size: the mouse's round ears
// and whip tail, the crow's beak and tail fan, the ant's antennae and segmented body, the tortoise's
// dome, the wolf's long grey muzzle and low tail, the hen's comb and wattle.
import { Pen, INK, mul } from "./toon";
import { foxSide, FoxPose } from "./fox";

const rad = (d: number) => (d * Math.PI) / 180;
type P2 = [number, number];
const curve = (a: P2, k: P2, b: P2, n = 16): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]);
  }
  return out;
};
const rotPts = (pts: P2[], a: number, c: P2): P2[] =>
  pts.map(([x, y]): P2 => [c[0] + (x - c[0]) * Math.cos(a) - (y - c[1]) * Math.sin(a), c[1] + (x - c[0]) * Math.sin(a) + (y - c[1]) * Math.cos(a)]);

// ---------------- the acting vocabulary ----------------
export type CastPoseName = "neutral" | "talk" | "react";
export type CastExpr = "neutral" | "happy" | "shock" | "sad" | "smug" | "strain" | "pant" | "determined";
export type CastPose = {
  /** body attitude; default neutral */
  pose?: CastPoseName;
  /** optional face override (the scene maps the fox's expressions into it) */
  expr?: CastExpr;
  /** 0 open, 1 shut */
  blink?: number;
  /** -1 .. 1, pupil drift toward the snout (+) or the tail (-) */
  look?: number;
  /** canvas radians the light comes FROM (matches foxSide) */
  light?: number;
  /** stride phase in turns, 0 = standing still */
  walk?: number;
};

export const CAST_KEYS = ["fox", "mouse", "crow", "ant", "tortoise", "wolf", "hen"] as const;
export type CharacterKey = (typeof CAST_KEYS)[number];
export type CharacterDraw = (p: Pen, o: CastPose) => void;

export const CHARACTER_NAMES: Record<CharacterKey, string> = {
  fox: "Zorro",
  mouse: "Ratón",
  crow: "Cuervo",
  ant: "Hormiga",
  tortoise: "Tortuga",
  wolf: "Lobo",
  hen: "Gallina",
};

export const CAST_POSES: CastPoseName[] = ["neutral", "talk", "react"];

/** unknown keys fall back to the fox, so an old render never breaks */
export const isCharacterKey = (k: unknown): k is CharacterKey => typeof k === "string" && (CAST_KEYS as readonly string[]).includes(k);
export const resolveCastKey = (k?: string | null): CharacterKey => (isCharacterKey(k) ? k : "fox");

const DEF_LIGHT = rad(-120);
const eyeWhite = "#fdf7ea";
const mouthDark = "#4a1520";
const tongueRed = "#e8747c";

// ---------------- shared little parts ----------------
const paw = (p: Pen, x: number, y: number, r: number, col: string, ol: number) => {
  p.ell(x, y, r * 1.05, r * 0.7, col, ol, 0, 360, -6);
  p.dot(x + r * 0.6, y - r * 0.16, Math.max(1.4, r * 0.14), INK);
};

/** one bead eye with a highlight; wide white when startled, a dash when shut, an arc when happy */
const beadEye = (p: Pen, x: number, y: number, u: number, o: CastPose, white = false) => {
  const expr = o.expr ?? "neutral";
  if ((o.blink ?? 0) > 0.5) { p.stroke([[x - 11 * u, y + 1 * u], [x + 11 * u, y - 1 * u]], 4.4 * u); return; }
  if (o.pose === "react" || expr === "shock") {
    p.ell(x, y, 12.5 * u, 12.5 * u, eyeWhite, 3 * u);
    p.dot(x + 3 * u, y + (expr === "sad" ? 2 : 0) * u, 5 * u, INK);
    return;
  }
  if (expr === "happy" || expr === "smug") { p.arc(x, y + 3 * u, 12 * u, 8 * u, 200, 340, 4.4 * u); return; }
  p.ell(x, y, 11 * u, 10.5 * u, white ? eyeWhite : INK, white ? 2.4 * u : 0);
  p.dot(x + 3.2 * u, y - 3.2 * u, 3 * u, "#ffffff");
};

const openMouth = (p: Pen, x: number, y: number, w: number, h: number, u: number, tongue = true) => {
  p.ell(x, y, w, h, mouthDark, 3 * u);
  if (tongue) p.ell(x - w * 0.12, y + h * 0.5, w * 0.46, h * 0.5, tongueRed, 2.4 * u);
};

const brow = (p: Pen, x: number, y: number, u: number, tilt: number, w = 3.6) =>
  p.stroke([[x - 14 * u, y + tilt], [x + 1 * u, y - 4], [x + 14 * u, y + 5 - tilt]], w * u);

/** bushy tail silhouette around a curved spine; returns the outline and the last third (tip) */
const bushyTail = (root: P2, angle: number, lift: number, width: number, tipCol: string, p: Pen, col: string, light: number, ow: number) => {
  const a = rad(angle);
  const p0: P2 = [0, 8], p1: P2 = [-112, 40 - lift * 0.45], p2: P2 = [-196, -150 - lift];
  const spine = curve(p0, p1, p2, 20).map(([x, y]): P2 => [root[0] + x * Math.cos(a) - y * Math.sin(a), root[1] + x * Math.sin(a) + y * Math.cos(a)]);
  const left: P2[] = [], right: P2[] = [], n = spine.length;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), q = spine[i], nx0 = spine[Math.min(n - 1, i + 1)], r0 = spine[Math.max(0, i - 1)];
    let nx = nx0[1] - r0[1], ny = r0[0] - nx0[0];
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const w = width * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t ** 0.7)));
    left.push([q[0] + nx * w, q[1] + ny * w]);
    right.push([q[0] - nx * w, q[1] - ny * w]);
  }
  const all = [...left, ...right.slice().reverse()];
  p.shadedFill(all, col, mul(col, [0.66, 0.6, 0.66]), light, width * 2.2, 0.4);
  const i0 = Math.floor(n * 0.76);
  p.poly([...left.slice(i0), ...right.slice(i0).reverse()], tipCol, 0);
  p.poly(all, null, ow);
};

/** a fan of pointed feathers: root, spread direction and count */
const featherFan = (p: Pen, root: P2, angle: number, spread: number, len: number, wid: number, col: string, ow: number, n = 4) => {
  const a = rad(angle);
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1), b = a - spread / 2 + spread * t;
    const L = len * (0.82 + 0.18 * Math.sin(Math.PI * t));
    const tip: P2 = [root[0] + Math.cos(b) * L, root[1] - Math.sin(b) * L];
    const mid: P2 = [root[0] + Math.cos(b) * L * 0.5, root[1] - Math.sin(b) * L * 0.5];
    const nx = -Math.sin(b), ny = -Math.cos(b);
    p.poly([root, [mid[0] + nx * wid, mid[1] + ny * wid], tip, [mid[0] - nx * wid, mid[1] - ny * wid]], col, ow);
  }
};

// =====================================================================
// 1. WOLF — grey, tall, long muzzle, low bushy tail, heavy brow
// =====================================================================
const WOLF = "#8f97a8", WOLF_D = mul(WOLF, [0.7, 0.68, 0.74]), WOLF_BELLY = "#e9e1cf";
const WOLF_SOCK = "#3c3f4c", WOLF_NOSE = "#1d1a22", WOLF_EAR = "#c9a49a";

export const wolfSide: CharacterDraw = (p, o) => {
  const u = 1.7, ow = 5 * u, light = o.light ?? DEF_LIGHT, expr = o.expr ?? "neutral";
  const react = o.pose === "react", talk = o.pose === "talk";
  const lean = react ? -8 : talk ? 4 : 0, walk = o.walk ?? 0;
  const hipY = react ? 700 : 660;
  const hip: P2 = [286, hipY];
  const line = (pts: P2[], col: string, w: number) => p.line(pts, col, w);

  // ---- tail: low and bushy, tucked between the legs when frightened ----
  bushyTail([hip[0] - 12, hip[1] - 2], react ? -62 : -16, react ? -46 : 0, 44, react ? WOLF_SOCK : mul(WOLF, [0.8, 0.78, 0.82]), p, WOLF, light, ow);

  // ---- four legs: the far pair steps back so both read ----
  type L = { hip: P2; knee: P2; hock: P2; toe: P2 };
  const leg = (x: number, back: number, ph: number): L => {
    const sw = Math.sin(Math.PI * 2 * (walk + ph)) * (walk > 0 ? 32 : 0);
    if (react) return { hip: [x, hipY], knee: [x + 34 + back, hipY + 86], hock: [x - 22 + back, 878], toe: [x - 6 + back * 2, 970] };
    return { hip: [x, hipY], knee: [x + 52 + back + sw, hipY + 104], hock: [x + 16 + back * 2 + sw * 1.2, hipY + 214], toe: [x + 50 + back * 2.4 + sw * 1.4, 968] };
  };
  const drawLeg = (L0: L, col: string, sock: string, w: number) => {
    line([L0.hip, L0.knee, L0.hock], col, w);
    line([L0.hock, L0.toe], sock, w * 0.5);
    paw(p, L0.toe[0], L0.toe[1], 19, sock, 3.4);
  };
  // far haunch + far leg (behind the body, stepping back)
  p.ell(hip[0] - 24, hipY + 20, 62, 82, mul(WOLF, [0.78, 0.76, 0.82]), 0);
  drawLeg(leg(258, -30, 0.55), mul(WOLF, [0.72, 0.7, 0.76]), mul(WOLF_SOCK, [0.8, 0.78, 0.86]), 28);
  // near haunch + leg
  p.ell(hip[0] + 2, hipY + 16, 72, 88, WOLF, 0);
  drawLeg(leg(300, 6, 0), WOLF, WOLF_SOCK, 36);

  // ---- torso: broad chest, cream bib ----
  const torso: P2[] = [];
  const tc: P2 = [300, hipY - 112];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    torso.push([tc[0] + 96 * c * (1 + 0.07 * s), tc[1] + 126 * s * (1 - 0.06 * c)]);
  }
  p.shadedFill(rotPts(torso, rad(lean), hip), WOLF, WOLF_D, light, 150, 0.44);
  p.ell(tc[0] + 40, tc[1] + 10, 34, 70, WOLF_BELLY, 0, 0, 360, 7);
  p.poly(rotPts(torso, rad(lean), hip), null, ow);

  // ---- neck: wide and visible, head sits forward of the shoulders ----
  const nb: P2 = [350, hipY - 214];
  const neck: P2[] = [[nb[0] - 58, nb[1] + 62], [nb[0] + 34, nb[1] + 58], [nb[0] + 66, nb[1] - 40], [nb[0] + 18, nb[1] - 78], [nb[0] - 46, nb[1] - 26]];
  p.shadedFill(rotPts(neck, rad(lean), hip), WOLF, WOLF_D, light, 100, 0.4);
  p.poly(rotPts(neck, rad(lean), hip), null, ow);
  // a short cream ruff along the top of the neck (no paper-like flap on the chest)
  p.poly(rotPts([[nb[0] + 36, nb[1] - 44], [nb[0] + 62, nb[1] - 18], [nb[0] + 52, nb[1] + 6], [nb[0] + 24, nb[1] - 16]], rad(lean), hip), WOLF_BELLY, 2.2);

  // ---- head ----
  const hx = 402 - (react ? 8 : 0), hy = hipY - 366 + (react ? -4 : 0) - (talk ? 6 : 0);
  const earBack = react ? 36 : 0;
  // far ear
  p.poly([[hx - 66, hy - 56], [hx - 88 - earBack, hy - 190], [hx - 14, hy - 72]], mul(WOLF, [0.72, 0.7, 0.76]), ow);
  // near ear, big and pointed
  const nearEar: P2[] = [[hx - 22, hy - 70], [hx + 6 - earBack, hy - 218], [hx + 74, hy - 66]];
  p.shadedFill(nearEar, WOLF, WOLF_D, light, 96, 0.36);
  p.poly(nearEar, null, ow);
  p.poly([[hx - 8, hy - 90], [hx + 4 - earBack * 0.4, hy - 182], [hx + 48, hy - 86]], WOLF_EAR, 0);
  // skull: big and square-ish
  const skull: P2[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    skull.push([hx + 102 * c * (1 - 0.03 * s), hy + 92 * s]);
  }
  // cheek fur: a jagged wolf silhouette under the ear (skull fill covers its root)
  p.poly([[hx - 30, hy + 26], [hx - 124, hy + 70], [hx - 92, hy + 16], [hx - 130, hy - 6], [hx - 66, hy - 14]], WOLF, ow * 0.8);
  p.shadedFill(skull, WOLF, WOLF_D, light, 130, 0.42);
  // muzzle: a deep wolf wedge, not a beak
  const snout: P2[] = [[hx + 26, hy - 68], [hx + 108, hy - 44], [hx + 172, hy - 16], [hx + 166, hy + 22], [hx + 126, hy + 50], [hx + 38, hy + 64]];
  p.shadedFill(snout, WOLF, WOLF_D, light, 120, 0.42);
  // cream lower jaw
  p.poly([[hx + 70, hy + 42], [hx + 130, hy + 34], [hx + 168, hy + 16], [hx + 160, hy + 34], [hx + 124, hy + 50], [hx + 76, hy + 56]], WOLF_BELLY, 2.8);
  p.poly(skull, null, ow);
  // nose
  p.ell(hx + 174, hy - 10, 17, 14, WOLF_NOSE, 2.8, 0, 360, -8);
  p.dot(hx + 167, hy - 15, 2.8, "#ffffff");
  // eye + heavy angled brow
  const ex = hx + 52, ey = hy - 24;
  if (!react && expr !== "happy" && expr !== "shock" && (o.blink ?? 0) < 0.5) {
    p.ell(ex, ey, 13, 12.5, "#d9a23f", 2.6);
    p.dot(ex + 2, ey + 1, 6.4, INK);
    p.dot(ex + 4.5, ey - 2.5, 2.2, "#ffffff");
  } else {
    beadEye(p, ex, ey, u, o);
  }
  if (expr !== "happy") p.stroke([[ex - 24 * u, ey - 30], [ex + 2 * u, ey - 34], [ex + 22 * u, ey - 18 + (react ? 12 : 0)]], 4.6, INK);
  // mouth: a flat stern line, or an open jaw with fangs
  if (talk || react) {
    const jaw = talk ? 28 : 36;
    p.poly([[hx + 70, hy + 34], [hx + 166, hy + 16], [hx + 152, hy + 26 + jaw], [hx + 74, hy + 48 + jaw]], mouthDark, 3);
    p.poly([[hx + 92, hy + 38], [hx + 101, hy + 58], [hx + 110, hy + 36]], eyeWhite, 0);
    p.poly([[hx + 136, hy + 34], [hx + 145, hy + 54], [hx + 154, hy + 32]], eyeWhite, 0);
    p.ell(hx + 128, hy + 40 + jaw * 0.55, 30, 10, tongueRed, 0);
  } else {
    p.stroke([[hx + 76, hy + 44], [hx + 140, hy + 42], [hx + 164, hy + 24]], 3.8);
  }
  for (const s of [-1, 1]) p.stroke([[hx + 126, hy + 20], [hx + 178, hy + 12 + s * 12]], 1.4);

  // ---- arms: thick, hanging at the side; raised on talk ----
  const sh: P2 = [330, hipY - 186];
  const armPts = (back: boolean): P2[] => {
    const S: P2 = [sh[0] + (back ? -14 : 0), sh[1] + (back ? 4 : 0)];
    if (talk) return [S, [S[0] + 26, S[1] + 18], [S[0] + 40, S[1] - 62]];
    if (react) return [S, [S[0] + 50, S[1] + 16], [S[0] + 74, S[1] - 26]];
    return [S, [S[0] + 34, S[1] + 66], [S[0] + 38, S[1] + 128]];
  };
  const far = armPts(true).map(([x, y]): P2 => [x - 14, y + 4]);
  line(far, mul(WOLF, [0.72, 0.7, 0.76]), 16);
  paw(p, far[2][0], far[2][1], 10, mul(WOLF_SOCK, [0.86, 0.84, 0.9]), 2.4);
  const near = armPts(false);
  line(near, WOLF, 21);
  paw(p, near[2][0], near[2][1], 12.5, WOLF_SOCK, 2.8);
};

// =====================================================================
// 2. MOUSE — round ears, long snout, buck teeth, whip tail
// =====================================================================
const MOUSE = "#c9a071", MOUSE_D = mul(MOUSE, [0.74, 0.66, 0.68]), MOUSE_BELLY = "#f6e8d2";
const MOUSE_EAR = "#e6b3a4", MOUSE_SOCK = "#8a5f45", MOUSE_NOSE = "#e08b8b", MOUSE_TAIL = "#d69a86";

export const mouseSide: CharacterDraw = (p, o) => {
  const u = 1.7, ow = 5 * u, light = o.light ?? DEF_LIGHT, expr = o.expr ?? "neutral";
  const react = o.pose === "react", talk = o.pose === "talk", walk = o.walk ?? 0;
  const hipY = react ? 720 : 705;
  const hip: P2 = [272, hipY];
  const line = (pts: P2[], col: string, w: number) => p.line(pts, col, w);

  // ---- whip tail: thin all the way, curling up at the tip ----
  const a = rad(-12 + (react ? 34 : 0));
  const spine = curve([0, 6], [-118, 44 - (react ? 60 : 0)], [-210, -168 - (react ? 29 : 0)], 22)
    .map(([x, y]): P2 => [hip[0] - 18 + x * Math.cos(a) - y * Math.sin(a), hip[1] - 4 + x * Math.sin(a) + y * Math.cos(a)]);
  const L: P2[] = [], R: P2[] = [], n = spine.length;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), q = spine[i], q2 = spine[Math.min(n - 1, i + 1)], q0 = spine[Math.max(0, i - 1)];
    let nx = q2[1] - q0[1], ny = q0[0] - q2[0];
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const w = 7 + 3 * Math.sin(Math.PI * Math.min(1, t ** 0.7));
    L.push([q[0] + nx * w, q[1] + ny * w]); R.push([q[0] - nx * w, q[1] - ny * w]);
  }
  p.shadedFill([...L, ...R.slice().reverse()], MOUSE_TAIL, mul(MOUSE_TAIL, [0.74, 0.64, 0.68]), light, 90, 0.4);
  p.poly([...L, ...R.slice().reverse()], null, ow * 0.75);

  // ---- legs: short, far then near ----
  const legPts = (x: number, ph: number): { hip: P2; knee: P2; hock: P2; toe: P2 } => {
    const sw = Math.sin(Math.PI * 2 * (walk + ph)) * (walk > 0 ? 22 : 0);
    if (react) return { hip: [x, hipY], knee: [x + 44, 810], hock: [x - 6, 900], toe: [x + 30, 968] };
    return { hip: [x, hipY], knee: [x + 40 + sw, 812], hock: [x + 14 + sw, 900], toe: [x + 46 + sw, 968] };
  };
  const dLeg = (l: { hip: P2; knee: P2; hock: P2; toe: P2 }, col: string, sock: string, w: number) => {
    line([l.hip, l.knee, l.hock], col, w); line([l.hock, l.toe], sock, w * 0.5);
    paw(p, l.toe[0], l.toe[1], 13, sock, 2.8);
  };
  p.ell(hip[0] - 10, hipY + 12, 58, 66, mul(MOUSE, [0.8, 0.73, 0.76]), 0);
  p.ell(hip[0] + 6, hipY + 12, 62, 70, MOUSE, 0);
  dLeg(legPts(258, 0.5), mul(MOUSE, [0.78, 0.7, 0.74]), mul(MOUSE_SOCK, [0.84, 0.8, 0.84]), 24);
  dLeg(legPts(286, 0), MOUSE, MOUSE_SOCK, 29);

  // ---- body: a small round loaf ----
  const bc: P2 = [286, hipY - 92];
  const body: P2[] = [];
  for (let i = 0; i < 40; i++) {
    const aa = (i / 40) * Math.PI * 2, c = Math.cos(aa), s = Math.sin(aa);
    body.push([bc[0] + 86 * c, bc[1] + 102 * s * (1 + 0.05 * c)]);
  }
  p.shadedFill(body, MOUSE, MOUSE_D, light, 140, 0.44);
  p.poly([[bc[0] + 20, bc[1] + 10], [bc[0] + 62, bc[1] + 62], [bc[0] + 28, bc[1] + 102], [bc[0] - 14, bc[1] + 66], [bc[0] - 4, bc[1] + 16]], MOUSE_BELLY, 0);
  p.poly(body, null, ow);

  // ---- neck + head ----
  p.shadedFill([[302, hipY - 172], [322, hipY - 238], [384, hipY - 242], [400, hipY - 182], [366, hipY - 148], [318, hipY - 148]], MOUSE, MOUSE_D, light, 60, 0.4);
  p.poly([[302, hipY - 172], [322, hipY - 238], [384, hipY - 242], [400, hipY - 182], [366, hipY - 148], [318, hipY - 148]], null, ow);
  const hx = 356, hy = hipY - 288;
  // far ear
  const earBack = react ? 26 : 0;
  p.ell(hx - 54 - earBack, hy - 64, 54, 56, mul(MOUSE, [0.76, 0.68, 0.72]), ow);
  p.ell(hx - 54 - earBack, hy - 64, 34, 36, mul(MOUSE_EAR, [0.8, 0.72, 0.76]), 0);
  // skull
  const mouseSkull: P2[] = [];
  for (let i = 0; i < 40; i++) { const aa = (i / 40) * Math.PI * 2; mouseSkull.push([hx + 70 * Math.cos(aa), hy + 64 * Math.sin(aa)]); }
  p.shadedFill(mouseSkull, MOUSE, MOUSE_D, light, 100, 0.4);
  // snout: long taper, pink nose at the tip
  p.poly([[hx + 24, hy - 38], [hx + 118, hy - 18], [hx + 168, hy - 2], [hx + 124, hy + 28], [hx + 30, hy + 38]], MOUSE, ow);
  p.ell(hx + 170, hy, 11, 9.5, MOUSE_NOSE, 2.2, 0, 360, -8);
  p.dot(hx + 165, hy - 3, 2.2, "#ffffff");
  // near ear: the big round disc that says "mouse"
  const nearEar: P2[] = [];
  for (let i = 0; i < 36; i++) {
    const aa = (i / 36) * Math.PI * 2;
    nearEar.push([hx + 2 + 58 * Math.cos(aa) - earBack * 0.3, hy - 66 + 58 * Math.sin(aa)]);
  }
  p.shadedFill(nearEar, MOUSE, MOUSE_D, light, 80, 0.34);
  p.poly(nearEar, null, ow);
  p.ell(hx + 2 - earBack * 0.3, hy - 66, 36, 36, MOUSE_EAR, 0);
  // eye + brow
  const ex = hx + 40, ey = hy - 16;
  beadEye(p, ex, ey, u, o);
  p.stroke([[ex - 11 * u, ey - 16], [ex + 1 * u, ey - 19], [ex + 11 * u, ey - 14]], 2.8 * u);
  // buck teeth + mouth
  if (talk || react) {
    openMouth(p, hx + 116, hy + 30, 15 * u * 0.8, 12 * u * (talk ? 0.9 : 0.7), u);
    p.poly([[hx + 96, hy + 14], [hx + 106, hy + 14], [hx + 104, hy + 34], [hx + 96, hy + 34]], "#fff8e8", 1.8);
    p.poly([[hx + 108, hy + 14], [hx + 118, hy + 14], [hx + 116, hy + 34], [hx + 108, hy + 34]], "#fff8e8", 1.8);
  } else {
    p.poly([[hx + 96, hy + 16], [hx + 106, hy + 16], [hx + 104, hy + 34], [hx + 96, hy + 34]], "#fff8e8", 1.8);
    p.poly([[hx + 108, hy + 16], [hx + 118, hy + 16], [hx + 116, hy + 34], [hx + 108, hy + 34]], "#fff8e8", 1.8);
    p.stroke([[hx + 88, hy + 40], [hx + 120, hy + 38]], 2.6);
  }
  for (const s of [-1, 1]) p.stroke([[hx + 112, hy + 4], [hx + 178, hy - 6 + s * 14]], 1.3);
  p.stroke([[hx + 110, hy + 10], [hx + 172, hy + 16]], 1.1);

  // ---- arms ----
  const sh: P2 = [318, hipY - 140];
  const arm = (back: boolean): P2[] => {
    const S: P2 = [sh[0] + (back ? -10 : 0), sh[1] + (back ? 3 : 0)];
    if (talk) return [S, [S[0] + 28, S[1] + 20], [S[0] + 52, S[1] - 44]];
    if (react) return [S, [S[0] + 34, S[1] + 6], [S[0] + 50, S[1] - 54]];
    return [S, [S[0] + 26, S[1] + 44], [S[0] + 34, S[1] + 86]];
  };
  const far = arm(true).map(([x, y]): P2 => [x - 10, y + 3]);
  line(far, mul(MOUSE, [0.76, 0.68, 0.72]), 12);
  paw(p, far[2][0], far[2][1], 8, mul(MOUSE_SOCK, [0.9, 0.84, 0.86]), 2.2);
  const near = arm(false);
  line(near, MOUSE, 17);
  paw(p, near[2][0], near[2][1], 9.5, MOUSE_SOCK, 2.4);
};

// =====================================================================
// 3. CROW — blue-black plume, big grey beak, tail fan, feather crest
// =====================================================================
const PLUME = "#2b3149", PLUME_D = mul(PLUME, [0.62, 0.58, 0.66]), PLUME_LIT = "#3d4563";
const SHEEN = "#5b6a95", BEAK = "#9aa0ac", BEAK_D = "#6f7583", CROW_LEG = "#3a3f52";

export const crowSide: CharacterDraw = (p, o) => {
  const u = 1.7, ow = 5 * u, light = o.light ?? DEF_LIGHT, expr = o.expr ?? "neutral";
  const react = o.pose === "react", talk = o.pose === "talk", walk = o.walk ?? 0;
  const line = (pts: P2[], col: string, w: number) => p.line(pts, col, w);
  const bob = walk > 0 ? Math.sin(Math.PI * 2 * walk) * 9 : 0;
  const cy = 650 + bob + (react ? 30 : 0);
  const cx = 300;

  // ---- legs: two sturdy sticks with three toes ----
  for (let i = 0; i < 2; i++) {
    const fx = 278 + i * 54, top = cy + 148;
    const sw = walk > 0 ? Math.sin(Math.PI * 2 * (walk + i * 0.5)) * 18 : 0;
    line([[fx - 10, top], [fx + 2 + sw, 902], [fx + 4 + sw, 958]], i ? CROW_LEG : mul(CROW_LEG, [0.8, 0.8, 0.86]), 16);
    line([[fx + 4 + sw, 958], [fx + 38 + sw, 970]], CROW_LEG, 11);
    line([[fx + 4 + sw, 958], [fx - 28 + sw, 970]], CROW_LEG, 11);
    p.dot(fx + 38 + sw, 970, 5, INK); p.dot(fx - 28 + sw, 970, 5, INK);
  }

  // ---- long tail fan behind and low ----
  featherFan(p, [cx - 104, cy + 46], 209 + (react ? 10 : 0), 64, 206, 22, mul(PLUME, [0.84, 0.82, 0.9]), ow, 5);

  // ---- body: a tall oval, not a ball ----
  const body: P2[] = [];
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2, c = Math.cos(a);
    body.push([cx + 122 * c, cy + 168 * Math.sin(a) * (c > 0 ? 1 : 0.94)]);
  }
  p.shadedFill(body, PLUME, PLUME_D, light, 180, 0.42);
  p.poly(body, null, ow);
  // breast feather scallops
  for (let i = 0; i < 3; i++) {
    p.arc(cx + 18 + i * 6, cy + 58 + i * 34, 34 - i * 4, 12, 200, 340, 2.6, mul(PLUME, [0.7, 0.66, 0.74]));
  }
  // gloss on the lit shoulder
  p.clip(body, () => {
    p.g.globalAlpha = 0.4; p.g.strokeStyle = SHEEN; p.g.lineCap = "round"; p.g.lineWidth = 16 * u;
    p.g.beginPath(); p.g.moveTo(cx - 26, cy - 96); p.g.quadraticCurveTo(cx + 42, cy - 124, cx + 78, cy - 30); p.g.stroke();
    p.g.globalAlpha = 1;
  });

  // ---- neck: a visible S from shoulders to head ----
  const hx = cx + 98, hy = cy - 246 + (react ? -12 : 0) - (talk ? 8 : 0);
  const neck: P2[] = [[cx + 16, cy - 96], [hx - 62, hy + 52], [hx + 52, hy + 82], [cx + 88, cy - 34]];
  p.shadedFill(neck, PLUME, PLUME_D, light, 90, 0.4);
  p.poly(neck, null, ow);
  // head
  const crowHead: P2[] = [];
  for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; crowHead.push([hx + 84 * Math.cos(a), hy + 78 * Math.sin(a)]); }
  p.shadedFill(crowHead, PLUME, PLUME_D, light, 100, 0.4);
  p.poly(crowHead, null, ow);
  // crest: three tall spiky feathers
  for (let i = 0; i < 3; i++) {
    const bx = hx - 46 + i * 30, by = hy - 64 - i * 4;
    p.poly([[bx - 14, by + 14], [bx + 2, by - 52 - (react ? 18 : 0) + i * 8], [bx + 18, by + 10]], PLUME, 4);
  }

  // ---- beak: long and heavy, two mandibles ----
  const bx = hx + 62, by = hy + 12;
  const open = talk ? 34 : react ? 28 : 0;
  const len = 136;
  p.poly([[bx - 8, by - 32], [bx + len, by - 14 - open * 0.4], [bx - 2, by + 4]], BEAK, ow * 0.85);
  p.poly([[bx - 2, by + 5], [bx + len * 0.94, by - 6 + open], [bx - 6, by + 40 + open * 0.45]], BEAK_D, ow * 0.85);
  if (open > 6) p.poly([[bx + 4, by + 6], [bx + len * 0.72, by - 2 + open * 0.7], [bx + 10, by + 24 + open * 0.4]], "#8d2f3e", 0);
  p.stroke([[bx + 4, by - 12], [bx + len * 0.74, by - 8]], 3, "#4d5262");

  // ---- eye ----
  const ex = hx + 36, ey = hy - 18;
  if (react) {
    p.ell(ex, ey, 23, 23, eyeWhite, 3.2);
    p.dot(ex + 3, ey, 8, INK);
    p.stroke([[ex - 28, ey - 36], [ex + 26, ey - 28]], 4.8);
  } else {
    p.ell(ex, ey, 21, 21, eyeWhite, 2.8);
    p.dot(ex + 4, ey + (talk ? -5 : 0), 9.5, INK);
    p.dot(ex + 8, ey - 5, 3, "#ffffff");
    if (expr === "smug") p.poly([[ex - 23, ey - 2], [ex + 23, ey - 2], [ex + 23, ey - 28], [ex - 23, ey - 28]], PLUME, 3);
    p.arc(ex, ey + 4, 24, 24, 150, 210, 3);
  }

  // ---- wing: a folded leaf that swings up on talk/react ----
  const lift = react ? 1 : talk ? 0.35 : 0;
  const sh: P2 = [cx + 4, cy - 46];
  const fold: P2[] = [[2, -8], [-42, -14], [-92, 18], [-132, 66], [-156, 112], [-118, 116], [-72, 94], [-26, 58], [8, 22]];
  const wr = rad(58 * lift);
  const wing: P2[] = fold.map(([x, y]): P2 => [sh[0] + x * Math.cos(wr) - y * Math.sin(wr), sh[1] + x * Math.sin(wr) + y * Math.cos(wr)]);
  p.shadedFill(wing, PLUME_LIT, mul(PLUME, [0.56, 0.54, 0.62]), light, 150, 0.42);
  p.poly(wing, null, ow);
  // three long primaries dividing the folded wing
  for (let i = 1; i <= 3; i++) {
    const a = rad(-18 - i * 17) + wr;
    p.stroke([[sh[0] + Math.cos(a) * 22, sh[1] + Math.sin(a) * 22],
      [sh[0] + Math.cos(a) * 96, sh[1] + Math.sin(a) * 96],
      [sh[0] + Math.cos(a - 0.1) * 142, sh[1] + Math.sin(a - 0.1) * 142]], 3.4, mul(PLUME, [0.48, 0.46, 0.56]));
  }
};

// =====================================================================
// 4. ANT — big head, elbow antennae, pincer mandibles, three segments
// =====================================================================
const ANT = "#8a4531", ANT_LIT = "#b5654a", ANT_D = mul(ANT, [0.62, 0.52, 0.56]), ANT_BELLY = "#c98a63";

export const antSide: CharacterDraw = (p, o) => {
  const u = 1.7, ow = 5 * u, light = o.light ?? DEF_LIGHT;
  const react = o.pose === "react", talk = o.pose === "talk", walk = o.walk ?? 0;
  const line = (pts: P2[], col: string, w: number) => p.line(pts, col, w);
  const lean = react ? -34 : talk ? 12 : 0;
  const hip: P2 = [300, 700];

  // ---- six legs: three far (darker) then three near ----
  const legs: { a: P2; k: P2; f: P2 }[] = [
    { a: [268, 646], k: [196, 720], f: [156, 966] },
    { a: [288, 664], k: [250, 800], f: [240, 968] },
    { a: [306, 680], k: [352, 790], f: [338, 968] },
  ];
  const brace = react ? 26 : 0;
  for (const far of [true, false]) {
    for (let i = 0; i < legs.length; i++) {
      const l = legs[i], off = far ? -22 : 0;
      const sw = walk > 0 ? Math.sin(Math.PI * 2 * (walk + i / 3)) * 16 : 0;
      const A: P2 = [l.a[0] + off, l.a[1]], K: P2 = [l.k[0] + off - brace, l.k[1]], F: P2 = [l.f[0] + off + sw, l.f[1]];
      const col = far ? mul(ANT_D, [0.9, 0.86, 0.9]) : ANT;
      line([A, K, F], col, far ? 11 : 14);
      p.dot(F[0], F[1], far ? 7 : 8, INK);
    }
  }

  // ---- abdomen: the big teardrop behind ----
  const ab: P2[] = [];
  for (let i = 0; i < 40; i++) {
    const aa = (i / 40) * Math.PI * 2;
    ab.push([196 + 92 * Math.cos(aa) * (1 + 0.12 * Math.sin(aa)), 742 + 120 * Math.sin(aa)]);
  }
  p.shadedFill(ab, ANT, ANT_D, light, 150, 0.42);
  p.poly(ab, null, ow);
  // segment bands
  p.stroke([[148, 676], [186, 700], [204, 724]], 3, mul(ANT, [0.55, 0.44, 0.48]));
  p.stroke([[144, 800], [188, 790], [216, 770]], 3, mul(ANT, [0.55, 0.44, 0.48]));

  // ---- thorax ----
  p.ell(296, 620, 62, 88, ANT_LIT, ow);
  p.shadedFill((() => { const s: P2[] = []; for (let i = 0; i < 32; i++) { const aa = (i / 32) * Math.PI * 2; s.push([296 + 52 * Math.cos(aa), 618 + 76 * Math.sin(aa)]); } return s; })(), ANT_LIT, ANT_D, light, 80, 0.4);
  p.poly((() => { const s: P2[] = []; for (let i = 0; i < 32; i++) { const aa = (i / 32) * Math.PI * 2; s.push([296 + 62 * Math.cos(aa), 620 + 88 * Math.sin(aa)]); } return s; })(), null, ow);
  // waist
  p.ell(264, 700, 26, 24, ANT_D, 3);

  // ---- neck + head ----
  const hx = 386 + lean * 0.6, hy = 470 + (react ? 10 : 0) - (talk ? 12 : 0);
  p.poly([[330, 558], [hx - 52, hy + 66], [hx + 46, hy + 72], [354, 570]], ANT, ow);
  const head: P2[] = [];
  for (let i = 0; i < 40; i++) {
    const aa = (i / 40) * Math.PI * 2;
    head.push([hx + 82 * Math.cos(aa), hy + 74 * Math.sin(aa) * (1 + 0.05 * Math.cos(aa))]);
  }
  p.shadedFill(head, ANT, ANT_D, light, 120, 0.42);
  p.poly(head, null, ow);
  // mandibles: two pincers, open on talk / react
  const open = talk ? 18 : react ? 24 : 0;
  p.poly([[hx + 62, hy + 24], [hx + 128, hy + 34 - open], [hx + 118, hy + 48 - open * 0.5], [hx + 66, hy + 42]], ANT_D, 3.4);
  p.poly([[hx + 62, hy + 46], [hx + 116, hy + 62 + open * 0.7], [hx + 104, hy + 76 + open * 0.4], [hx + 60, hy + 60]], ANT, 3.4);
  if (open > 4) p.ell(hx + 92, hy + 50, 12, 8 + open * 0.4, mouthDark, 2.4);
  // eyes: big compound oval + small far one
  p.ell(hx + 30, hy - 12, 20, 26, INK, 2.4);
  p.dot(hx + 24, hy - 20, 4.4, "#ffffff");
  p.ell(hx - 22, hy - 16, 13, 17, INK, 2);
  p.dot(hx - 26, hy - 22, 2.6, "#ffffff");
  // brow ridge
  p.stroke([[hx + 6, hy - 34], [hx + 30, hy - 40], [hx + 50, hy - 30]], 3, INK);

  // ---- antennae: two elbowed feelers with bulb tips ----
  const feel = (dx: number, back: number): P2[] => [
    [hx + 6 + dx, hy - 62],
    [hx - 14 + dx - back, hy - 132],
    [hx + 22 + dx - back * 1.4, hy - 196],
    [hx + 58 + dx - back * 1.8, hy - 178],
  ];
  for (const [dx, back, col] of [[-6, 0, ANT], [-34, 20, ANT_D]] as const) {
    const pts = feel(dx, back + (react ? 26 : 0));
    p.stroke(pts, 15, INK);
    p.stroke(pts, 7, col);
    p.dot(pts[3][0], pts[3][1], 9, col);
    p.dot(pts[3][0], pts[3][1], 4.2, INK);
  }

  // ---- arms ----
  const arm = (far: boolean): P2[] => {
    const S: P2 = [316 + (far ? -14 : 0), 566];
    if (talk) return [S, [S[0] + 34, S[1] + 18], [S[0] + 66, S[1] - 44]];
    if (react) return [S, [S[0] + 44, S[1] + 4], [S[0] + 76, S[1] - 26]];
    return [S, [S[0] + 30, S[1] + 50], [S[0] + 40, S[1] + 96]];
  };
  const aFar = arm(true);
  line(aFar, mul(ANT, [0.72, 0.62, 0.66]), 11);
  p.dot(aFar[2][0], aFar[2][1], 6, INK);
  const aNear = arm(false);
  line(aNear, ANT_LIT, 14);
  p.dot(aNear[2][0], aNear[2][1], 7, INK);
};

// =====================================================================
// 5. TORTOISE — dome shell with scutes, short neck, columnar legs
// =====================================================================
const SHELL = "#7c8f4a", SHELL_LIT = "#9aae5e", SHELL_D = "#55632f", RIM = "#c9a45c";
const SKIN = "#93a45e", SKIN_D = mul(SKIN, [0.72, 0.7, 0.66]), T_NOSE = "#3a2f22";

export const tortoiseSide: CharacterDraw = (p, o) => {
  const u = 1.7, ow = 5 * u, light = o.light ?? DEF_LIGHT, expr = o.expr ?? "neutral";
  const react = o.pose === "react", talk = o.pose === "talk", walk = o.walk ?? 0;
  const line = (pts: P2[], col: string, w: number) => p.line(pts, col, w);
  const shellC: P2 = [300, 830];
  const rx = 206, ry = 442;

  // ---- far legs ----
  for (const [x, col] of [[214, SKIN_D], [402, SKIN_D]] as const) {
    line([[x, 800], [x - 32, 880], [x - 40, 962]], col, 34);
    p.ell(x - 40, 966, 42, 20, col, 3.4, 0, 360, -6);
  }

  // ---- tail ----
  p.poly([[120, 798], [66, 838], [108, 856]], SKIN_D, ow * 0.7);

  // ---- shell dome ----
  const dome: P2[] = [];
  for (let i = 0; i <= 32; i++) {
    const a = rad(180 + (180 * i) / 32);
    dome.push([shellC[0] + rx * Math.cos(a), shellC[1] + ry * Math.sin(a)]);
  }
  // the dome sits on a rim: close along the bottom
  const shellShape: P2[] = [...dome, [shellC[0] + rx, shellC[1] + 20], [shellC[0] - rx, shellC[1] + 20]];
  p.shadedFill(shellShape, SHELL, SHELL_D, light, 260, 0.5);
  p.poly(dome, null, ow);
  // rim band
  p.poly([[shellC[0] - rx, 800], [shellC[0] + rx, 800], [shellC[0] + rx - 8, 846], [shellC[0] - rx + 8, 846]], RIM, ow * 0.8);
  // scutes: one central hexagon + four around it, ink dividers, clipped to the shell
  p.clip(shellShape, () => {
    const scute = (cx: number, cy: number, s: number, rot = 0) => {
      const pts: P2[] = [];
      for (let i = 0; i < 6; i++) { const a = rad(rot + i * 60); pts.push([cx + Math.cos(a) * s, cy + Math.sin(a) * s * 0.9]); }
      p.shadedFill(pts, SHELL_LIT, SHELL, light, s * 1.4, 0.35);
      p.poly(pts, null, 4.4);
    };
    scute(300, 640, 78, 0);
    scute(300, 452, 56, 0);
    scute(168, 730, 60, 10);
    scute(432, 730, 60, -10);
    scute(184, 560, 50, 20);
    scute(416, 560, 50, -20);
    // the dividers running to the rim
    const hub: P2 = [300, 600];
    for (const a of [150, 178, 206, 330, 358, 26]) {
      p.stroke([hub, [hub[0] + Math.cos(rad(a)) * 190, hub[1] + Math.sin(rad(a)) * 190]], 3.2, SHELL_D);
    }
  });

  // ---- neck + head ----
  const retract = react ? 1 : 0;
  const hx = 512 - 74 * retract, hy = 596 + 44 * retract - (talk ? 22 : 0) + (walk > 0 ? Math.sin(Math.PI * 2 * walk) * 4 : 0);
  const neck: P2[] = [[444, 704], [hx - 40, hy + 52], [hx + 34, hy + 50], [474, 662]];
  p.shadedFill(neck, SKIN, SKIN_D, light, 60, 0.4);
  p.poly(neck, null, ow);
  // head
  const head: P2[] = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    head.push([hx + 62 * Math.cos(a), hy + 54 * Math.sin(a) * (1 + 0.08 * Math.cos(a))]);
  }
  p.shadedFill(head, SKIN, SKIN_D, light, 80, 0.4);
  p.poly(head, null, ow);
  // beak-mouth
  const mo = talk ? 12 : react ? 8 : 0;
  p.poly([[hx + 44, hy + 8], [hx + 82, hy + 12], [hx + 44, hy + 22 + mo]], T_NOSE, 3);
  if (mo) p.ell(hx + 58, hy + 18 + mo * 0.3, 10, 6 + mo * 0.4, mouthDark, 2.2);
  // eye
  const ex = hx + 24, ey = hy - 16;
  beadEye(p, ex, ey, u, o);
  // brow: the wrinkled tortoise lid
  p.stroke([[ex - 12 * u, ey - 14], [ex + 2 * u, ey - 18], [ex + 12 * u, ey - 12]], 3 * u);

  // ---- near legs: columnar, with toes ----
  const legN = (x: number, raise: number, col: string) => {
    const lift = raise;
    line([[x, 800], [x + 18, 880 - lift * 26], [x + 24, 962 - lift * 40]], col, 40);
    p.ell(x + 26, 966 - lift * 40, 48, 21, col, 3.6, 0, 360, -4);
    for (let i = 0; i < 3; i++) p.dot(x + 6 + i * 18, 976 - lift * 40, 3.4, INK);
  };
  legN(438, talk ? 1 : 0, SKIN);
  legN(176, 0, SKIN);
};

// =====================================================================
// 6. HEN — plump buff body, red comb and wattle, yellow beak, tail plumes
// =====================================================================
const HEN = "#e8cfa4", HEN_D = mul(HEN, [0.78, 0.72, 0.66]), HEN_WING = "#dcbd8c";
const COMB = "#c8402f", WATTLE = "#d94a3a", BEAK_Y = "#e8b33c", HEN_LEG = "#d99a2b";

export const henSide: CharacterDraw = (p, o) => {
  const u = 1.7, ow = 5 * u, light = o.light ?? DEF_LIGHT, expr = o.expr ?? "neutral";
  const react = o.pose === "react", talk = o.pose === "talk", walk = o.walk ?? 0;
  const line = (pts: P2[], col: string, w: number) => p.line(pts, col, w);
  const bob = walk > 0 ? Math.sin(Math.PI * 2 * walk) * 10 : 0;
  const cy = 706 + bob + (react ? 22 : 0);
  const cx = 292;

  // ---- legs ----
  for (let i = 0; i < 2; i++) {
    const fx = 276 + i * 52, sw = walk > 0 ? Math.sin(Math.PI * 2 * (walk + i * 0.5)) * 16 : 0;
    line([[fx, cy + 120], [fx + 4 + sw, 916], [fx + 8 + sw, 960]], i ? HEN_LEG : mul(HEN_LEG, [0.82, 0.76, 0.7]), 18);
    for (const [dx, dy] of [[40, 12], [8, 16], [-26, 10]] as const) {
      line([[fx + 8 + sw, 960], [fx + 8 + sw + dx, 960 + dy]], HEN_LEG, 9);
      p.dot(fx + 8 + sw + dx, 960 + dy, 4.2, INK);
    }
  }

  // ---- tail plumes: the fan that says "hen" ----
  featherFan(p, [cx - 88, cy - 34], 132 + (react ? 10 : 0), 34, 214, 30, mul(HEN, [0.92, 0.84, 0.74]), ow, 5);
  featherFan(p, [cx - 96, cy - 22], 150 + (react ? 8 : 0), 22, 182, 26, HEN_WING, ow, 3);

  // ---- body: a warm egg ----
  const body: P2[] = [];
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    body.push([cx + 146 * c * (1 - 0.06 * s), cy + 155 * s * (1 + 0.1 * c)]);
  }
  p.shadedFill(body, HEN, HEN_D, light, 190, 0.44);
  p.poly(body, null, ow);

  // ---- wing: folded leaf, swings up about the shoulder on talk/react ----
  const lift = react ? 1 : talk ? 0.45 : 0;
  const sh: P2 = [cx + 20, cy - 40];
  const fold: P2[] = [[-2, -14], [-54, -8], [-98, 32], [-112, 86], [-96, 128], [-62, 142], [-28, 124], [0, 78], [14, 34]];
  const wr = rad(74 * lift);
  const wing: P2[] = fold.map(([x, y]): P2 => [sh[0] + x * Math.cos(wr) - y * Math.sin(wr), sh[1] + x * Math.sin(wr) + y * Math.cos(wr)]);
  p.shadedFill(wing, HEN_WING, mul(HEN_WING, [0.82, 0.74, 0.68]), light, 110, 0.4);
  p.poly(wing, null, ow);
  for (let i = 1; i <= 3; i++) {
    const a = rad(74 * lift), bx = -20 - i * 16, by = 34 + i * 20;
    p.stroke([[sh[0] + bx * Math.cos(a) - by * Math.sin(a), sh[1] + bx * Math.sin(a) + by * Math.cos(a)],
      [sh[0] + (bx - 46) * Math.cos(a) - (by + 12) * Math.sin(a), sh[1] + (bx - 46) * Math.sin(a) + (by + 12) * Math.cos(a)]], 2.6, mul(HEN_D, [0.92, 0.84, 0.8]));
  }

  // ---- neck + head ----
  const hx = 406 + (talk ? 8 : 0), hy = cy - 292 - (talk ? 10 : 0) + (react ? 12 : 0);
  const neckBack = curve([cx + 38, cy - 92], [hx - 70, hy + 130], [hx - 34, hy + 44], 12);
  const neckFront = curve([hx + 42, hy + 52], [hx + 24, hy + 146], [cx + 110, cy - 98], 12);
  const neck: P2[] = [...neckBack, ...neckFront];
  p.shadedFill(neck, HEN, HEN_D, light, 90, 0.4);
  p.poly(neck, null, ow);
  // head
  const head: P2[] = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    head.push([hx + 62 * Math.cos(a), hy + 58 * Math.sin(a)]);
  }
  p.shadedFill(head, HEN, HEN_D, light, 80, 0.4);
  p.poly(head, null, ow);
  // comb: three red bumps, taller when alarmed
  const combH = react ? 1.25 : 1;
  for (let i = 0; i < 3; i++) {
    const bx = hx - 34 + i * 30;
    p.ell(bx, hy - 62 - (i === 1 ? 10 : 0) * combH, 20, 26 * combH, COMB, 3.2);
  }
  // wattle
  p.ell(hx + 36, hy + 54, 18, 27, WATTLE, 3);
  // beak: upper + lower mandible
  const bo = talk ? 16 : react ? 11 : 0;
  p.poly([[hx + 44, hy - 8], [hx + 118, hy + 4], [hx + 48, hy + 18]], BEAK_Y, 3.4);
  p.poly([[hx + 46, hy + 18], [hx + 110, hy + 6 + bo], [hx + 50, hy + 30 + bo]], mul(BEAK_Y, [0.82, 0.72, 0.5]), 3);
  if (bo > 3) p.poly([[hx + 50, hy + 18], [hx + 104, hy + 8 + bo], [hx + 52, hy + 26]], mouthDark, 0);
  p.dot(hx + 74, hy + 2, 2.4, mul(BEAK_Y, [0.6, 0.5, 0.32]));
  // eye
  const ex = hx + 18, ey = hy - 14;
  beadEye(p, ex, ey, u, o);
  p.stroke([[ex - 10 * u, ey - 12], [ex, ey - 16], [ex + 10 * u, ey - 11]], 2.8 * u);
};

// =====================================================================
// registry
// =====================================================================
const foxCast: CharacterDraw = (p, o) => {
  const expr = o.expr ?? (o.pose === "react" ? "shock" : o.pose === "talk" ? "happy" : "neutral");
  const pose: FoxPose = {
    expr,
    blink: o.blink ?? 0,
    look: o.look ?? 0,
    light: o.light,
    arm: o.pose === "talk" ? "wave" : o.pose === "react" ? "shrug" : "down",
    legs: o.pose === "react" ? "splay" : "stand",
    tail: o.pose === "talk" ? 22 : o.pose === "react" ? -18 : 0,
    earBack: o.pose === "react" ? 0.6 : 0,
  };
  foxSide(p, pose);
};

const DRAW: Record<CharacterKey, CharacterDraw> = {
  fox: foxCast,
  mouse: mouseSide,
  crow: crowSide,
  ant: antSide,
  tortoise: tortoiseSide,
  wolf: wolfSide,
  hen: henSide,
};

/** key -> drawing component; unknown keys safely fall back to the fox */
export const getCharacter = (key?: string | null): CharacterDraw => DRAW[resolveCastKey(key)];

/** the scene's fox expressions -> the shared three-pose vocabulary */
export const poseForExpr = (expr?: string): CastPoseName =>
  expr === "shock" || expr === "strain" || expr === "pant" ? "react"
    : expr === "smug" || expr === "disdain" || expr === "happy" || expr === "determined" ? "talk"
      : "neutral";
