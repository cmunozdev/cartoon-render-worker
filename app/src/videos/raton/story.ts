// "El ratón de campo y el ratón de ciudad" — timeline of the 37.4 s fable (audio/narration.mp3, 37.431 s,
// Ezequiel). Every cut sits between spoken lines and every caption on the ElevenLabs word timings.
// Camera grammar is the engine's: smootherstep glides, cuts on reframes, creeping holds.
export const FPS = 30;
export const TOTAL = 1123; // round(37.431 * 30): the picture is the length of the voice
export const D0 = 0;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- the place ----------------
/** the field mouse's patch, under the pergola */
export const FIELD: V3 = [1.05, 0, 0.35];
/** where the cousin stops, facing him */
export const CITY_STAND: V3 = [1.95, 0, 0.85];
export const CITY_ENTER_X = 3.45;
export const CITY_WALK = [6.2, 9.6] as const;
/** the cat comes up the row from the right and stops behind the cousin */
export const CAT_WALK = [21.55, 23.3] as const;
export const CAT_STAND: V3 = [3.05, 0, 0.15];
export const CAT_LUNGE: V3 = [2.35, 0, 0.35];
/** the cheese ends up on the ground, and the cat's nose goes down to it */
export const CHEESE: V3 = [1.62, 0, 0.62];
export const BURROW: V3 = [0.42, 0.02, 1.50];
/** the bunch hanging off the pergola (set dressing, world.ts) */
export const BUNCH: V3 = [1.24, 2.46, -0.45];
/** the mice bolt for the burrow */
export const RUN = [24.15, 25.9] as const;

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; field: boolean; city: boolean; cat: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 90, light: "day", field: true, city: false, cat: false },    // wide: the vineyard, one small mouse
  { id: 2, a: 90, b: 186, light: "day", field: true, city: false, cat: false },   // "Comía trigo"
  { id: 3, a: 186, b: 330, light: "day", field: true, city: true, cat: false },   // the cousin walks in
  { id: 4, a: 330, b: 393, light: "day", field: false, city: true, cat: false },  // "¿Comes esto?"
  { id: 5, a: 393, b: 468, light: "day", field: false, city: true, cat: false },  // "En la ciudad hay pastel y queso"
  { id: 6, a: 468, b: 537, light: "day", field: true, city: false, cat: false },  // he offers his grain
  { id: 7, a: 537, b: 594, light: "day", field: true, city: true, cat: false },   // the cousin spits it out
  { id: 8, a: 594, b: 648, light: "day", field: false, city: true, cat: false },  // "Sacó un trozo de queso"
  { id: 9, a: 648, b: 723, light: "day", field: true, city: true, cat: true },    // the cat appears
  { id: 10, a: 723, b: 780, light: "day", field: true, city: true, cat: false },  // they bolt for the burrow
  { id: 11, a: 780, b: 860, light: "day", field: false, city: false, cat: true }, // the cheese alone, the cat's nose
  { id: 12, a: 860, b: TOTAL, light: "golden", field: true, city: false, cat: false }, // at the burrow, the moral
];
export const XFADE: Record<number, number> = { 12: 14 };
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type CamShot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => CamShot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: CamShot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 30) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): CamShot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });

// ---- framings: everything happens within half a metre of the ground ----
const S1a = (f: number) => dolly([2.35, 0.62, 6.10], [1.35, 0.50, 0.55], pushK(f, 0, 0.0012), { fov: 42, roll: 0.012 });
const S1b = (f: number) => dolly([2.15, 0.58, 5.10], [1.30, 0.50, 0.55], pushK(f, 50, 0.0017), { fov: 40, roll: -0.01 });
const S2a = (f: number) => dolly([2.18, 0.56, 1.92], [1.08, 0.40, 0.36], pushK(f, 90, 0.0016), { fov: 38, roll: 0.014 });
const S2b = (f: number) => dolly([2.02, 0.52, 1.74], [1.08, 0.42, 0.36], pushK(f, 138, 0.0021), { fov: 34, roll: -0.008 });
const S3a = (f: number) => dolly([2.10, 0.54, 5.70], [1.55, 0.50, 0.62], pushK(f, 186, 0.0011), { fov: 44, roll: 0.015 });
const S3b = (f: number) => dolly([1.95, 0.52, 5.10], [1.52, 0.50, 0.62], pushK(f, 268, 0.0016), { fov: 42 });
const S4a = (f: number) => dolly([2.72, 0.52, 2.10], [1.96, 0.44, 0.86], pushK(f, 330, 0.0015), { fov: 36, roll: -0.014 });
const S4b = (f: number) => dolly([2.58, 0.50, 1.94], [1.96, 0.45, 0.86], pushK(f, 362, 0.0019), { fov: 33 });
const S5a = (f: number) => dolly([2.55, 0.55, 2.30], [1.95, 0.48, 0.86], pushK(f, 393, 0.0014), { fov: 38, roll: 0.012 });
const S5b = (f: number) => dolly([2.34, 0.50, 2.20], [1.95, 0.50, 0.86], pushK(f, 430, 0.0018), { fov: 35 });
const S6a = (f: number) => dolly([2.06, 0.46, 1.86], [1.06, 0.40, 0.36], pushK(f, 468, 0.0015), { fov: 36, roll: 0.012 });
const S6b = (f: number) => dolly([1.94, 0.44, 1.70], [1.06, 0.41, 0.36], pushK(f, 505, 0.0021), { fov: 33 });
const S7a = (f: number) => dolly([2.05, 0.52, 4.80], [1.55, 0.50, 0.62], pushK(f, 537, 0.0013), { fov: 42, roll: -0.012 });
const S7b = (f: number) => dolly([1.95, 0.50, 4.40], [1.55, 0.50, 0.62], pushK(f, 566, 0.0018), { fov: 40 });
const S8a = (f: number) => dolly([2.78, 0.54, 2.16], [1.96, 0.46, 0.86], pushK(f, 594, 0.0016), { fov: 36, roll: 0.013 });
const S8b = (f: number) => dolly([2.62, 0.51, 2.00], [1.96, 0.47, 0.86], pushK(f, 622, 0.0022), { fov: 33 });
const S9a = (f: number) => dolly([3.10, 0.56, 6.20], [2.15, 0.54, 0.58], pushK(f, 648, 0.001), { fov: 50, roll: -0.016 });
const S9b = (f: number) => dolly([2.95, 0.54, 5.70], [2.15, 0.54, 0.56], pushK(f, 690, 0.0015), { fov: 48, roll: -0.008 });
const S10a = (f: number) => dolly([1.65, 0.34, 2.30], [0.90, 0.24, 1.05], pushK(f, 723, 0.0022), { fov: 50, roll: 0.018 });
const S11a = (f: number) => dolly([1.10, 0.60, 3.70], [1.70, 0.32, 0.80], pushK(f, 780, 0.0012), { fov: 44, roll: -0.012 });
const S11b = (f: number) => dolly([1.16, 0.54, 3.30], [1.72, 0.28, 0.80], pushK(f, 825, 0.0016), { fov: 40 });
const S12a = (f: number) => dolly([2.45, 0.55, 3.30], [0.68, 0.34, 1.34], pushK(f, 860, 0.0011), { fov: 44, roll: 0.012 });
const S12b = (f: number) => dolly([2.25, 0.52, 3.00], [0.68, 0.34, 1.34], pushK(f, 960, 0.0013), { fov: 41 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 50, dur: 26, s: S1b }],
  2: [{ f: 90, s: S2a }, { f: 138, dur: 24, s: S2b }],
  3: [{ f: 186, s: S3a }, { f: 268, dur: 30, s: S3b }],
  4: [{ f: 330, s: S4a }, { f: 362, dur: 22, s: S4b }],
  5: [{ f: 393, s: S5a }, { f: 430, dur: 26, s: S5b }],
  6: [{ f: 468, s: S6a }, { f: 505, dur: 22, s: S6b }],
  7: [{ f: 537, s: S7a }, { f: 566, dur: 20, s: S7b }],
  8: [{ f: 594, s: S8a }, { f: 622, dur: 20, s: S8b }],
  9: [{ f: 648, s: S9a }, { f: 690, dur: 26, s: S9b }],
  10: [{ f: 723, s: S10a }],
  11: [{ f: 780, s: S11a }, { f: 825, dur: 24, s: S11b }],
  12: [{ f: 860, s: S12a }, { f: 960, dur: 44, s: S12b }],
};

/** small camera kicks on the impacts that matter (the cat's step, the bolt, the spit) */
const KICKS: [number, number][] = [[21.6, 0.6], [24.15, 0.8], [19.0, 0.4]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
const fieldEyes = (): V3 => [1.10, 0.42, 0.35];
const cityEyes = (): V3 => [2.00, 0.42, 0.85];
const noseOnCheese = (): V3 => [1.62, 0.18, 0.62];
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: 90, cInf: 9, focus: fieldEyes },
  { f: 186, cInf: 8, focus: fieldEyes },
  { f: 330, cInf: 10, focus: cityEyes },
  { f: 393, cInf: 9, focus: cityEyes },
  { f: 468, cInf: 9, focus: fieldEyes },
  { f: 537, cInf: 8, focus: (): V3 => [1.50, 0.46, 0.60] },
  { f: 594, cInf: 9, focus: cityEyes },
  { f: 648, cInf: 7, focus: cityEyes },
  { f: 723, cInf: 8, focus: fieldEyes },
  { f: 780, cInf: 10, focus: noseOnCheese },
  { f: 860, cInf: 9, focus: fieldEyes },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};

export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [
  { a: 0, b: 90, kit: "plant_bushLarge", pos: [4.4, 0, 3.2], s: 0.9, yaw: 0.4 },
  { a: 860, b: TOTAL, kit: "cart", pos: [3.4, 0, 2.6], s: 0.8, yaw: -0.5 },
];

// ---------------- captions (ElevenLabs word timings) ----------------
export type Cue = { s: number; e: number; text: string };
export const CUES: Cue[] = [
  { s: 0.0, e: 1.5, text: "En un viñedo vivía" },
  { s: 1.56, e: 2.85, text: "un ratón de campo." },
  { s: 3.1, e: 4.1, text: "Comía trigo" },
  { s: 4.1, e: 5.75, text: "y dormía bajo las parras." },
  { s: 6.18, e: 8.45, text: "Un día llegó su primo" },
  { s: 8.5, e: 10.15, text: "de la ciudad," },
  { s: 8.55, e: 10.15, text: "con chaleco y zapatos." },
  { s: 10.72, e: 12.8, text: "—¿Comes esto? —dijo—." },
  { s: 13.1, e: 14.4, text: "—En la ciudad" },
  { s: 14.4, e: 15.1, text: "hay pastel y queso." },
  { s: 15.98, e: 17.4, text: "El de campo" },
  { s: 17.4, e: 17.95, text: "le ofreció su trigo." },
  { s: 18.12, e: 19.6, text: "El primo lo escupió." },
  { s: 19.78, e: 21.4, text: "Sacó un trozo de queso." },
  { s: 21.5, e: 24.05, text: "Entonces apareció el gato." },
  { s: 24.12, e: 25.8, text: "Corrieron a la madriguera." },
  { s: 25.95, e: 27.95, text: "El queso quedó en el suelo." },
  { s: 28.95, e: 32.3, text: "—Allí se come con miedo —dijo—." },
];

export const MORAL: Cue[] = [
  { s: 32.9, e: 33.9, text: "Moraleja:" },
  { s: 34.05, e: 35.05, text: "más vale pan duro en paz" },
  { s: 35.1, e: 36.15, text: "que un banquete" },
  { s: 36.2, e: 37.43, text: "con sobresalto." },
];
