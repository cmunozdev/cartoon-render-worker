// The crow: one flat cartoon card in the engine's own idiom (600 x 1000 design units, feet at y = 975,
// plum ink #241726, two-tone painted crescent, stick legs, ink-dot toes) drawn with toon.ts's Pen so the line
// weight and palette match the fox of fox.ts exactly. Profile view facing screen-right; the cast mirrors the
// card when he faces left. He carries the cheese on a separate card so it can fall on its own.
import { Pen, INK, mul } from "./toon";

export const PLUME = "#2b3149";       // body blue-black
export const PLUME_LIT = "#3d4563";   // lit crescent
export const SHEEN = "#5b6a95";       // gloss streak
export const BEAK = "#9aa0ac";
export const BEAK_DARK = "#6f7583";
export const LEG = "#3a3f52";
export const EYE_W = "#fdf7ea";
export const CHEESE = "#f2c14e";
export const CHEESE_D = "#c9952c";
export const CHEESE_HOLE = "#a8761d";

const rad = (d: number) => (d * Math.PI) / 180;
type P2 = [number, number];

export type CrowExpr = "neutral" | "proud" | "sing" | "alarm" | "sad" | "smug";
export type CrowPose = {
  /** 0 = relaxed, 1 = chest puffed out to the limit */
  puff?: number;
  /** head pitch in degrees, + = beak up */
  headTilt?: number;
  /** 0 = looking straight ahead, 1 = looking down at the fox */
  lookDown?: number;
  /** 0 = beak shut, 1 = wide open (singing) */
  beak?: number;
  /** tail angle, + = raised */
  tail?: number;
  /** 0 = wing folded, 1 = wing raised (alarm flap) */
  wing?: number;
  expr?: CrowExpr;
  blink?: number;
  /** body squash 0..1 (landing, sighs) */
  squash?: number;
  /** light angle coming FROM, canvas radians */
  light?: number;
};

const DEF_LIGHT = rad(-120);

const beakShape = (x: number, y: number, u: number, open: number): { top: P2[]; bot: P2[] } => {
  const len = 118 * u, h = 30 * u;
  const a = rad(-6 - open * 34);                  // the upper mandible lifts a little when he sings
  const b = rad(-6 + open * 40);                  // and the lower one drops
  const top: P2[] = [[x - 6 * u, y - h * 0.9], [x + len * Math.cos(a), y + len * Math.sin(a) - h * 0.12], [x - 2 * u, y + h * 0.1]];
  // shut: the lower mandible sits exactly under the upper one; open: it swings down and away
  const bl = len * (0.9 + 0.06 * open);
  const bot: P2[] = [[x - 2 * u, y + h * 0.1], [x + bl * Math.cos(b), y + bl * Math.sin(b) + h * 0.34 * open], [x - 4 * u, y + h * 1.35]];
  return { top, bot };
};

/** one crow perched, facing screen-right, on the 600 x 1000 design canvas.
 *  The whole bird is drawn inside a 0.63 shrink toward its feet so the beak and tail stay on the card. */
export const crowSide = (p: Pen, o: CrowPose) => {
  p.g.save();
  p.g.translate(300, 975); p.g.scale(0.63, 0.63); p.g.translate(-300, -975);
  const u = 1.6;
  const ow = 5 * u;
  const light = o.light ?? DEF_LIGHT;
  const puff = o.puff ?? 0, tilt = o.headTilt ?? 0, lookDown = o.lookDown ?? 0, beak = o.beak ?? 0;
  const wing = o.wing ?? 0, expr = o.expr ?? "neutral", blink = o.blink ?? 0, squash = o.squash ?? 0;
  const tailA = -8 + (o.tail ?? 0);
  const cx = 300, cy = 620 + squash * 26;
  const rx = (150 + 34 * puff) * u, ry = (168 + 30 * puff) * u;

  // ---------------- tail: a short fanned wedge behind the body ----------------
  const tr = rad(tailA + 168);
  const root: P2 = [cx - 96 * u, cy + 74 * u];
  const fan: P2[] = [];
  for (let i = 0; i <= 4; i++) {
    const a = tr - 0.30 + (0.60 * i) / 4;
    const L = (i % 2 ? 168 : 196) * u;
    fan.push([root[0] + Math.cos(a) * L, root[1] - Math.sin(a) * L * 0.9]);
  }
  p.shadedFill([root, ...fan, [cx - 120 * u, cy + 120 * u]], "#232941", mul("#232941", [0.66, 0.62, 0.7]), light, 150 * u, 0.4);
  p.poly([root, ...fan, [cx - 120 * u, cy + 120 * u]], null, ow);

  // ---------------- legs (inside the perch line: feet at y = 975) ----------------
  const feet: P2[] = [[cx - 26 * u, 975], [cx + 34 * u, 975]];
  for (let i = 0; i < 2; i++) {
    const [fx, fy] = feet[i];
    const hip: P2 = [fx - 6 * u + i * 10 * u, cy + ry * 0.62];
    p.line([hip, [fx - 4 * u, fy - 44 * u], [fx, fy - 12 * u]], LEG, 15 * u);
    // three toes gripping the branch, one behind
    p.line([[fx, fy - 12 * u], [fx + 34 * u, fy + 4 * u]], LEG, 12 * u);
    p.line([[fx, fy - 12 * u], [fx - 30 * u, fy + 6 * u]], LEG, 12 * u);
    p.dot(fx + 34 * u, fy + 4 * u, 5 * u, INK);
    p.dot(fx - 30 * u, fy + 6 * u, 5 * u, INK);
  }

  // ---------------- body ----------------
  const body: P2[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    body.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry * (Math.cos(a) > 0 ? 1 : 0.97)]);
  }
  p.shadedFill(body, PLUME, mul(PLUME, [0.62, 0.58, 0.66]), light, 190 * u, 0.42);
  p.poly(body, null, ow);
  // gloss: two soft strokes on the lit shoulder
  p.clip(body, () => {
    p.g.globalAlpha = 0.5;
    p.g.strokeStyle = SHEEN; p.g.lineCap = "round";
    p.g.lineWidth = 16 * u; p.g.beginPath();
    p.g.moveTo(cx - 30 * u, cy - 96 * u); p.g.quadraticCurveTo(cx + 40 * u, cy - 120 * u, cx + 74 * u, cy - 40 * u);
    p.g.stroke();
    p.g.globalAlpha = 1;
  });

  // ---------------- far wing (behind), then near wing over the body ----------------
  const wingLift = -0.35 - 0.55 * wing;
  const shoulder: P2 = [cx + 26 * u, cy - 44 * u];
  const wA = rad(200) + wingLift;
  const wingPts: P2[] = [];
  const wl = (150 + 26 * puff) * u;
  for (let i = 0; i <= 10; i++) {
    const a = wA - 0.16 + (0.62 * i) / 10;
    const L = wl * (i % 2 ? 0.92 : 1);
    wingPts.push([shoulder[0] + Math.cos(a) * L, shoulder[1] - Math.sin(a) * L]);
  }
  const wingShape: P2[] = [...wingPts, [shoulder[0] + 66 * u, shoulder[1] + 118 * u], [shoulder[0] - 18 * u, shoulder[1] + 40 * u]];
  p.shadedFill(wingShape, mul(PLUME, [1.16, 1.14, 1.22]), mul(PLUME, [0.5, 0.48, 0.56]), light, 130 * u, 0.4);
  p.poly(wingShape, null, ow);
  // feather lines
  for (let i = 1; i <= 3; i++) {
    const a = wA + 0.02 + i * 0.14;
    p.stroke([[shoulder[0] + Math.cos(a) * 30 * u, shoulder[1] - Math.sin(a) * 30 * u],
      [shoulder[0] + Math.cos(a) * (wl * 0.86), shoulder[1] - Math.sin(a) * (wl * 0.86)]], 3.4 * u, mul(PLUME, [0.42, 0.4, 0.5]));
  }

  // ---------------- neck + head ----------------
  const hx = cx + 84 * u, hy = cy - 198 * u + lookDown * 26 * u;
  p.g.save();
  const neck: P2[] = [[cx + 26 * u, cy - 86 * u], [hx - 60 * u, hy + 60 * u], [hx + 70 * u, hy + 96 * u], [cx + 108 * u, cy - 10 * u]];
  p.shadedFill(neck, PLUME, mul(PLUME, [0.6, 0.56, 0.64]), light, 120 * u, 0.4);
  p.poly(neck, null, ow);
  p.g.restore();

  const hr = 100 * u;
  p.g.save();
  p.rot = [rad(tilt * 0.45 + lookDown * 16), hx, hy + hr * 0.6];
  const head: P2[] = [];
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    head.push([hx + Math.cos(a) * hr, hy + Math.sin(a) * hr * 0.94]);
  }
  p.shadedFill(head, PLUME, mul(PLUME, [0.6, 0.56, 0.64]), light, 110 * u, 0.4);
  p.poly(head, null, ow);
  // crest: three short spiky feathers on the crown
  for (let i = 0; i < 3; i++) {
    const bx = hx - 42 * u + i * 26 * u, by = hy - 74 * u - i * 4 * u;
    p.poly([[bx - 12 * u, by + 10 * u], [bx + 4 * u, by - 34 * u + i * 6 * u], [bx + 16 * u, by + 8 * u]], PLUME, 3.6 * u);
  }

  // ---------------- beak ----------------
  const bx = hx + 78 * u, by = hy + 12 * u;
  const { top, bot } = beakShape(bx, by, u, beak);
  p.poly(bot, BEAK_DARK, ow * 0.85);
  p.poly(top, BEAK, ow * 0.9);
  p.stroke([[bx, by + 2 * u], [bx + 52 * u, by + 4 * u]], 3 * u, "#4d5262");
  if (beak > 0.12) {
    // the throat shows when he sings
    p.poly([[bx + 6 * u, by + 6 * u], [bx + 62 * u, by + 4 * u], [bx + 46 * u, by + 34 * u * beak + 8 * u]], "#8d2f3e", 0);
    p.poly([[bx + 20 * u, by + 12 * u], [bx + 52 * u, by + 14 * u], [bx + 40 * u, by + 26 * u * beak + 10 * u]], "#b8434f", 0);
  }

  // ---------------- eye ----------------
  const ex = hx + 34 * u, ey = hy - 16 * u + lookDown * 10 * u;
  if (blink > 0.5 || expr === "sad") {
    p.stroke([[ex - 20 * u, ey], [ex + 20 * u, ey - 6 * u]], 4.6 * u);
  } else if (expr === "alarm") {
    p.ell(ex, ey, 26 * u, 26 * u, EYE_W, 3.4 * u);
    p.dot(ex + 2 * u, ey + 2 * u, 8 * u, INK);
    p.arc(ex, ey - 34 * u, 22 * u, 10 * u, 210, 330, 4 * u);
  } else {
    p.ell(ex, ey, 24 * u, 24 * u, EYE_W, 3.2 * u);
    const pd = expr === "proud" || expr === "smug" ? -6 : expr === "sing" ? -3 : 0;
    p.dot(ex + 5 * u, ey + (3 + pd) * u, 11 * u, INK);
    p.dot(ex + 10 * u, ey + (0 + pd) * u, 3.6 * u, "#ffffff");
    // heavy lid: half-closed for smugness/song
    if (expr === "smug") p.poly([[ex - 24 * u, ey - 2 * u], [ex + 24 * u, ey - 2 * u], [ex + 24 * u, ey - 26 * u], [ex - 24 * u, ey - 26 * u]], PLUME, 3 * u);
    p.arc(ex, ey + 4 * u, 26 * u, 26 * u, 150, 210, 3.2 * u);
  }
  // brow: angry when alarmed, smug arch otherwise
  if (expr === "alarm") p.stroke([[ex - 26 * u, ey - 30 * u], [ex + 26 * u, ey - 18 * u]], 5 * u);
  if (expr === "smug") p.arc(ex, ey - 8 * u, 24 * u, 12 * u, 190, 350, 4 * u);
  p.g.restore();
  p.g.restore();
};

/** the cheese wedge on its own card (canvas 200 x 160): a lit wedge with three holes */
export const cheeseCard = (p: Pen) => {
  const body: P2[] = [[26, 118], [104, 22], [176, 118], [104, 148]];
  p.shadedFill(body, CHEESE, CHEESE_D, rad(-120), 80, 0.4);
  p.poly(body, null, 9);
  p.poly([[26, 118], [104, 148], [176, 118], [104, 126]], CHEESE_D, 7);
  for (const [x, y, r] of [[104, 92, 13], [74, 116, 9], [136, 112, 8]] as const) {
    p.ell(x, y, r, r * 0.92, CHEESE_HOLE, 4);
  }
  p.stroke([[104, 30], [104, 74]], 4, "#e8b13f");
};
