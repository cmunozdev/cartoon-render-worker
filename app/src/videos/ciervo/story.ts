// "El ciervo y el estanque" — timeline of the 43.70 s fable (audio/narration.mp3, Ezequiel, 43.699955 s).
// Cue times come from the TTS engine's own word timings (audio/el_words.json).
// Camera grammar is the bridge engine's: smootherstep glides, cuts on reframes, creeping holds, impact kicks.
export const FPS = 30;
export const TOTAL = 1311; // round(43.699955 * 30): the picture is the length of the voice
export const D0 = 0; // ground plane
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- the place ----------------
/** the pool: centre and radii of the water disc (world.ts draws the rim around it) */
export const POND: V3 = [0.70, 0.055, 2.90];
export const POND_R: [number, number] = [1.72, 1.28];
/** where the deer stands to drink: behind the pool, seen across the water */
export const DRINK: V3 = [0.16, 0, 1.24];
export const STAND_RUN: V3 = [-1.95, 0, 1.30]; // where the antlers meet the branch
export const BRANCH: V3 = [-2.35, 1.98, 1.30];  // the low limb he snags on
export const LEAVE_TO_X = -4.20;
export const BUNCH: V3 = [1.24, 2.46, -0.35];
export const PERGOLA_Z = -0.6;

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; deer: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 70, light: "day", deer: true },      // the vineyard and the pool; he walks in
  { id: 2, a: 70, b: 170, light: "day", deer: true },    // at the water's edge
  { id: 3, a: 170, b: 290, light: "day", deer: true },   // head down over the water, ripples
  { id: 4, a: 290, b: 390, light: "day", deer: true },   // head up, proud
  { id: 5, a: 390, b: 460, light: "day", deer: true },   // the antlers against the sky
  { id: 6, a: 460, b: 570, light: "day", deer: true },   // he looks at his own legs
  { id: 7, a: 570, b: 690, light: "day", deer: true },   // the smirk, a front hoof lifted
  { id: 8, a: 690, b: 790, light: "day", deer: true },   // the horn: ears bolt, wide
  { id: 9, a: 790, b: 880, light: "day", deer: true },   // he runs
  { id: 10, a: 880, b: 990, light: "day", deer: true },  // antlers caught in the branch
  { id: 11, a: 990, b: 1090, light: "day", deer: true }, // he twists free and stumbles off
  { id: 12, a: 1090, b: TOTAL, light: "golden", deer: false }, // the moral over the empty pool
];
export const XFADE: Record<number, number> = { 11: 8, 12: 12 };
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- the beats (cast.ts and the score follow the same numbers) ----------------
export const WALK_T = [0.25, 2.35] as const;      // he trots in from the left
export const HEAD_DOWN_T = [5.70, 8.30] as const; // muzzle over the water
export const HEAD_UP_T = 9.60;                    // he lifts his head to admire himself
export const LEGS_T = [15.50, 18.70] as const;    // mocking his own legs
export const SMIRK_T = 19.00;
export const HORN_T = 23.30;                      // the hunter's horn
export const RUN_T = [26.30, 29.30] as const;     // running to the vines
export const SNAG_T = 29.40;                      // antlers hit the limb
export const FREE_T = 33.05;                      // he wrenches free
export const LEAVE_T = 36.20;                     // he limps off; the moral begins

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mixCam = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mixCam(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 32) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });

// ---- framings ----
const S1a = (f: number) => dolly([3.55, 2.55, 8.3], [0.55, 1.15, 1.7], pushK(f, 0, 0.0012), { fov: 44, roll: 0.015 });
const S1b = (f: number) => dolly([2.75, 2.15, 6.9], [0.45, 1.10, 1.5], pushK(f, 34, 0.0016), { fov: 42, roll: -0.01 });
const S2a = (f: number) => dolly([2.05, 1.95, 5.55], [0.5, 1.20, 1.5], pushK(f, 70, 0.0014), { fov: 42, roll: 0.012 });
const S2b = (f: number) => dolly([1.55, 1.75, 4.75], [0.55, 1.35, 1.4], pushK(f, 120, 0.0018), { fov: 40 });
const S3a = (f: number) => dolly([1.35, 1.88, 5.25], [0.45, 1.05, 1.45], pushK(f, 170, 0.0016), { fov: 42, roll: -0.012 });
const S3b = (f: number) => dolly([1.15, 1.72, 4.60], [0.45, 1.02, 1.45], pushK(f, 230, 0.0018), { fov: 40, roll: 0.01 });
const S4a = (f: number) => dolly([2.10, 1.18, 4.05], [0.35, 1.68, 1.32], pushK(f, 290, 0.0014), { fov: 40, roll: 0.014 });
const S4b = (f: number) => dolly([1.75, 1.05, 3.35], [0.35, 1.82, 1.30], pushK(f, 340, 0.0018), { fov: 38 });
const S5a = (f: number) => dolly([1.55, 2.25, 3.05], [0.42, 2.18, 1.30], pushK(f, 390, 0.0016), { fov: 36, roll: 0.008 });
const S5b = (f: number) => dolly([1.35, 2.20, 2.80], [0.44, 2.22, 1.30], pushK(f, 425, 0.0022), { fov: 34 });
const S6a = (f: number) => dolly([2.25, 1.05, 3.85], [0.35, 1.02, 1.30], pushK(f, 460, 0.0014), { fov: 40, roll: 0.012 });
const S6b = (f: number) => dolly([1.95, 0.95, 3.20], [0.35, 0.95, 1.30], pushK(f, 520, 0.0016), { fov: 38 });
const S7a = (f: number) => dolly([2.00, 1.55, 3.55], [0.42, 1.48, 1.30], pushK(f, 570, 0.0014), { fov: 36, roll: -0.01 });
const S7b = (f: number) => dolly([1.72, 1.56, 3.05], [0.42, 1.52, 1.30], pushK(f, 640, 0.0018), { fov: 34 });
const S8a = (f: number) => dolly([2.65, 2.05, 6.45], [0.30, 1.45, 1.30], pushK(f, 690, 0.0012), { fov: 46, roll: 0.014 });
const S8b = (f: number) => dolly([2.05, 1.70, 5.25], [0.20, 1.55, 1.30], pushK(f, 740, 0.0016), { fov: 42 });
const S9a = (f: number) => dolly([0.85, 1.35, 5.10], [-0.35, 1.30, 1.30], pushK(f, 790, 0.0012), { fov: 44, roll: -0.014 });
const S9b = (f: number) => dolly([-0.15, 1.30, 4.80], [-1.35, 1.20, 1.30], pushK(f, 835, 0.0014), { fov: 44 });
const S10a = (f: number) => dolly([0.10, 1.60, 4.45], [-1.45, 1.72, 1.30], pushK(f, 880, 0.0012), { fov: 42, roll: 0.012 });
const S10b = (f: number) => dolly([-0.35, 1.52, 3.70], [-1.80, 1.78, 1.28], pushK(f, 935, 0.0015), { fov: 38 });
const S11a = (f: number) => dolly([-1.05, 1.42, 3.45], [-2.25, 1.30, 1.30], pushK(f, 990, 0.0012), { fov: 44, roll: -0.012 });
const S11b = (f: number) => dolly([-2.60, 1.45, 4.25], [-3.05, 1.10, 1.30], pushK(f, 1040, 0.0014), { fov: 46 });
const S12a = (f: number) => dolly([3.05, 1.55, 6.70], [0.85, 1.90, 0.30], pushK(f, 1090, 0.0010), { fov: 44, roll: 0.008 });
const S12b = (f: number) => dolly([2.45, 1.45, 5.60], [0.90, 2.00, 0.10], pushK(f, 1180, 0.0012), { fov: 42, roll: -0.006 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 34, dur: 30, s: S1b }],
  2: [{ f: 70, s: S2a }, { f: 120, dur: 26, s: S2b }],
  3: [{ f: 170, s: S3a }, { f: 230, dur: 24, s: S3b }],
  4: [{ f: 290, s: S4a }, { f: 340, dur: 24, s: S4b }],
  5: [{ f: 390, s: S5a }, { f: 425, dur: 18, s: S5b }],
  6: [{ f: 460, s: S6a }, { f: 520, dur: 24, s: S6b }],
  7: [{ f: 570, s: S7a }, { f: 640, dur: 22, s: S7b }],
  8: [{ f: 690, s: S8a }, { f: 740, dur: 22, s: S8b }],
  9: [{ f: 790, s: S9a }, { f: 835, dur: 20, s: S9b }],
  10: [{ f: 880, s: S10a }, { f: 935, dur: 20, s: S10b }],
  11: [{ f: 990, s: S11a }, { f: 1040, dur: 22, s: S11b }],
  12: [{ f: 1090, s: S12a }, { f: 1180, dur: 50, s: S12b }],
};

const KICKS: [number, number][] = [[29.55, 1.2], [33.10, 0.9]];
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
const deerEyes = (): V3 => [0.44, 1.55, 1.30];
const antlers = (): V3 => [0.48, 2.18, 1.30];
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: 170, cInf: 8, focus: () => [0.55, 0.55, 1.9] },   // the water surface
  { f: 290, cInf: 10, focus: antlers },
  { f: 390, cInf: 12, focus: antlers },
  { f: 460, cInf: 7, focus: deerEyes },
  { f: 570, cInf: 13, focus: deerEyes },
  { f: 690, cInf: 0 },
  { f: 790, cInf: 6, focus: deerEyes },
  { f: 880, cInf: 10, focus: antlers },
  { f: 990, cInf: 8, focus: antlers },
  { f: 1090, cInf: 0 },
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
  { a: 0, b: 170, kit: "plant_bushLarge", pos: [4.5, 0, 3.4], s: 1.1, yaw: 0.4 },
  { a: 790, b: 1090, kit: "plant_bushDetailed", pos: [-3.9, 0, 3.2], s: 1.0, yaw: -0.5 },
];

// ---------------- captions (word starts from the TTS engine) ----------------
export type Cue = { s: number; e: number; text: string };
const RAW: [number, number, string][] = [
  [0.0, 1.87, "Junto a un estanque,"],
  [1.98, 5.14, "en un viñedo, vivía un ciervo joven."],
  [5.96, 8.59, "Cada mañana miraba su reflejo en el agua."],
  [9.54, 11.83, "«Mis cuernos son hermosos», decía."],
  [13.08, 15.0, "«Nadie los tiene así»."],
  [15.81, 18.66, "Después miraba sus patas y se burlaba."],
  [19.17, 21.13, "«Flacas, sin gracia."],
  [21.34, 22.68, "No sirven para nada»."],
  [23.49, 26.19, "Una tarde sonó un cuerno entre las vides."],
  [26.44, 29.14, "El ciervo corrió, y sus patas volaban."],
  [29.47, 32.67, "Pero sus cuernos se enredaron en una rama."],
  [33.05, 34.75, "Cuando el cazador llegaba,"],
  [34.78, 36.27, "giró la cabeza y quedó libre."],
];
export const CUES: Cue[] = RAW.map(([s, e, text]) => ({ s, e, text }));
export const MORAL: Cue[] = [
  { s: 37.08, e: 38.01, text: "Moraleja:" },
  { s: 38.71, e: 39.75, text: "lo que desprecias" },
  { s: 39.87, e: 41.01, text: "puede salvarte," },
  { s: 41.39, e: 42.31, text: "y lo que presumes" },
  { s: 42.39, e: 43.70, text: "puede atraparte." },
];
