// "La zorra y el gato" - timeline of the 36.7 s fable (audio/narration.mp3, 36.734 s, Ezequiel).
// Every beat sits on the word timings from faster-whisper (audio/alignment.json); cues are the spoken lines,
// cuts land between them. Camera grammar is the engine's: smootherstep glides, cuts on reframes, creeping holds.
export const FPS = 30;
export const TOTAL = 1102; // round(36.734 * 30): the picture is the length of the voice
export const D0 = 0; // ground plane
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- the place ----------------
/** the oak's low limb: the cat's perch (limb top at y = 2.80, trunk at x = 4.20, z = 2.40) */
export const PERCH: V3 = [2.30, 2.80, 2.40];
/** where the fox stops, under the limb */
export const STAND: V3 = [0.95, 0, 0.35];
/** where the cat stops next to her */
export const CAT_STAND: V3 = [1.75, 0, 0.75];
/** the bunch hanging off the pergola (kept as set dressing) */
export const BUNCH: V3 = [1.24, 2.46, -0.45];
export const WALK_IN = 3.0;
export const CAT_LEAP_T0 = 16.6; // "El gato saltó"
export const CAT_LEAP_UP = 1.25;
export const CAT_LEAP_DOWN = 0.85;
export const CAT_LAND = CAT_LEAP_T0 + CAT_LEAP_UP + CAT_LEAP_DOWN; // 18.70
export const CAT_X0 = CAT_STAND[0];
export const CAT_X1 = PERCH[0];

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; fox: boolean; cat: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 90, light: "day", fox: true, cat: true },      // wide: both walk in
  { id: 2, a: 90, b: 222, light: "day", fox: true, cat: false },    // the fox boasts: "yo sé mil trucos"
  { id: 3, a: 222, b: 288, light: "day", fox: false, cat: true },   // "solo uno - dijo el gato"
  { id: 4, a: 288, b: 348, light: "day", fox: false, cat: true },   // "subirme a un árbol" - looks up
  { id: 5, a: 348, b: 393, light: "day", fox: true, cat: false },   // the fox laughs
  { id: 6, a: 393, b: 489, light: "day", fox: true, cat: true },    // "ladridos" - both freeze
  { id: 7, a: 489, b: 603, light: "day", fox: false, cat: true },   // the cat leaps to the limb
  { id: 8, a: 603, b: 720, light: "day", fox: true, cat: false },   // the fox hesitates: ¿corro? ¿me escondo?
  { id: 9, a: 720, b: 807, light: "day", fox: true, cat: false },   // "mil trucos y ninguno a tiempo"
  { id: 10, a: 807, b: 897, light: "day", fox: true, cat: true },   // "ya era tarde" - the dogs close in (off screen)
  { id: 11, a: 897, b: 972, light: "day", fox: false, cat: true },  // the cat looks down from the limb
  { id: 12, a: 972, b: TOTAL, light: "golden", fox: false, cat: false }, // moral over the empty field
];
export const XFADE: Record<number, number> = { 12: 12 };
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
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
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
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });

// ---- framings ----
const S1a = (f: number) => dolly([2.30, 2.10, 10.4], [1.45, 1.95, 0.20], pushK(f, 0, 0.0013), { fov: 46, roll: 0.012 });
const S1b = (f: number) => dolly([2.10, 2.00, 9.0], [1.50, 1.95, 0.15], pushK(f, 52, 0.0018), { fov: 44, roll: -0.01 });
const S2a = (f: number) => dolly([3.24, 1.40, 3.51], [1.05, 1.00, 0.35], pushK(f, 90, 0.0014), { fov: 42, roll: 0.013 });
const S2b = (f: number) => dolly([3.01, 1.34, 3.23], [1.05, 1.05, 0.35], pushK(f, 156, 0.0018), { fov: 40 });
const S3a = (f: number) => dolly([2.92, 0.85, 3.32], [1.75, 0.50, 0.72], pushK(f, 222, 0.0014), { fov: 34, roll: -0.012 });
const S4a = (f: number) => dolly([2.85, 0.75, 3.25], [1.75, 0.62, 0.72], pushK(f, 288, 0.0015), { fov: 34, roll: 0.01 });
const S4b = (f: number) => dolly([2.70, 0.95, 3.05], [1.75, 0.95, 0.72], pushK(f, 318, 0.0018), { fov: 38 });
const S5a = (f: number) => dolly([3.07, 1.33, 3.46], [1.02, 1.10, 0.32], pushK(f, 348, 0.0015), { fov: 40, roll: -0.014 });
const S6a = (f: number) => dolly([2.60, 1.55, 5.40], [1.60, 1.20, 0.40], pushK(f, 393, 0.0014), { fov: 44, roll: 0.014 });
const S6b = (f: number) => dolly([2.45, 1.45, 4.70], [1.62, 1.25, 0.40], pushK(f, 440, 0.0019), { fov: 42 });
const S7a = (f: number) => dolly([3.60, 0.85, 4.30], [1.95, 1.25, 1.30], pushK(f, 489, 0.0016), { fov: 46, roll: 0.012 });
const S7b = (f: number) => dolly([0.50, 1.20, 4.10], [2.35, 2.78, 2.38], pushK(f, 540, 0.0018), { fov: 42, roll: -0.012 });
const S8a = (f: number) => dolly([3.01, 1.34, 3.40], [1.02, 1.05, 0.32], pushK(f, 603, 0.0014), { fov: 40, roll: 0.012 });
const S8b = (f: number) => dolly([2.84, 1.38, 3.17], [1.02, 1.15, 0.32], pushK(f, 662, 0.0021), { fov: 38, roll: -0.01 });
const S9a = (f: number) => dolly([3.07, 1.29, 3.57], [1.00, 1.00, 0.32], pushK(f, 720, 0.0017), { fov: 40, roll: 0.014 });
const S9b = (f: number) => dolly([2.78, 1.17, 3.23], [1.00, 1.05, 0.32], pushK(f, 770, 0.0024), { fov: 36 });
const S10a = (f: number) => dolly([3.50, 1.50, 7.00], [2.10, 2.15, 1.60], pushK(f, 807, 0.0011), { fov: 48, roll: -0.014 });
const S11a = (f: number) => dolly([1.00, 0.90, 4.70], [2.32, 2.78, 2.35], pushK(f, 897, 0.0014), { fov: 40, roll: 0.012 });
const S11b = (f: number) => dolly([1.30, 0.95, 4.40], [2.30, 2.75, 2.38], pushK(f, 930, 0.002), { fov: 34, roll: -0.01 });
const S12a = (f: number) => dolly([2.60, 2.60, 9.60], [2.00, 2.30, 0.00], pushK(f, 972, 0.001), { fov: 46, roll: 0.01 });
const S12b = (f: number) => dolly([2.40, 2.50, 8.20], [2.00, 2.35, -0.10], pushK(f, 1024, 0.0011), { fov: 44, roll: -0.008 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 52, dur: 26, s: S1b }],
  2: [{ f: 90, s: S2a }, { f: 156, dur: 26, s: S2b }],
  3: [{ f: 222, s: S3a }],
  4: [{ f: 288, s: S4a }, { f: 318, dur: 24, s: S4b }],
  5: [{ f: 348, s: S5a }],
  6: [{ f: 393, s: S6a }, { f: 440, dur: 30, s: S6b }],
  7: [{ f: 489, s: S7a }, { f: 540, dur: 30, s: S7b }],
  8: [{ f: 603, s: S8a }, { f: 662, dur: 26, s: S8b }],
  9: [{ f: 720, s: S9a }, { f: 770, dur: 22, s: S9b }],
  10: [{ f: 807, s: S10a }],
  11: [{ f: 897, s: S11a }, { f: 930, dur: 24, s: S11b }],
  12: [{ f: 972, s: S12a }, { f: 1024, dur: 40, s: S12b }],
};

/** small camera kicks on the impacts that matter (the landing, the barks) */
const KICKS: [number, number][] = [[CAT_LAND, 0.7], [13.2, 0.5], [26.9, 0.4]];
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
const foxEyes = (): V3 => [1.05, 1.55, 0.35];
const catEyes = (): V3 => [1.78, 0.68, 0.75];
const catPerchEyes = (): V3 => [2.32, 3.08, 2.36];
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: 90, cInf: 9, focus: foxEyes },
  { f: 222, cInf: 10, focus: catEyes },
  { f: 288, cInf: 9, focus: catEyes },
  { f: 348, cInf: 9, focus: foxEyes },
  { f: 393, cInf: 7, focus: foxEyes },
  { f: 489, cInf: 8, focus: catEyes },
  { f: 540, cInf: 9, focus: catPerchEyes },
  { f: 603, cInf: 9, focus: foxEyes },
  { f: 720, cInf: 10, focus: foxEyes },
  { f: 807, cInf: 7 },
  { f: 897, cInf: 10, focus: catPerchEyes },
  { f: 972, cInf: 0 },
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
  { a: 0, b: 90, kit: "plant_bushLarge", pos: [4.6, 0, 3.4], s: 1.1, yaw: 0.4 },
  { a: 972, b: TOTAL, kit: "cart", pos: [4.2, 0, 2.2], s: 0.9, yaw: -0.5 },
];

// ---------------- captions (word times from audio/alignment.json) ----------------
export type Cue = { s: number; e: number; text: string };
export const CUES: Cue[] = [
  { s: 0.0, e: 1.0, text: "Una zorra y un gato" },
  { s: 1.04, e: 2.02, text: "caminaban por el campo." },
  { s: 3.0, e: 5.6, text: "—Yo sé mil trucos —dijo la zorra—." },
  { s: 6.16, e: 7.3, text: "—¿Y tú?" },
  { s: 7.4, e: 8.9, text: "—Solo uno —dijo el gato—." },
  { s: 9.6, e: 10.6, text: "Subirme a un árbol." },
  { s: 11.5, e: 12.5, text: "La zorra se rió." },
  { s: 13.05, e: 14.3, text: "De pronto, ladridos." },
  { s: 15.02, e: 16.4, text: "Los perros venían por el sendero." },
  { s: 17.2, e: 18.85, text: "El gato saltó a la rama más alta" },
  { s: 18.9, e: 19.9, text: "y se quedó quieto." },
  { s: 20.1, e: 21.6, text: "La zorra dudó." },
  { s: 21.8, e: 22.95, text: "—¿Corro? ¿Me escondo?" },
  { s: 24.0, e: 25.95, text: "Mil trucos y ninguno a tiempo." },
  { s: 26.92, e: 28.95, text: "Cuando quiso moverse, ya era tarde." },
  { s: 29.95, e: 31.15, text: "El gato la miró desde arriba." },
];
export const MORAL: Cue[] = [
  { s: 32.44, e: 33.3, text: "Moraleja:" },
  { s: 33.5, e: 34.4, text: "vale más un truco" },
  { s: 34.44, e: 34.96, text: "que sirve," },
  { s: 35.0, e: 36.5, text: "que mil que nunca usas." },
];
