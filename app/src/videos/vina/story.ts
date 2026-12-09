// "El ciervo y la viña" — timeline of the 36.13 s fable (audio/narration.mp3, Ezequiel, 36.130249 s).
// Cue and beat times come from the TTS engine's own word timings (audio/el_words.json).
// Camera grammar is the bridge engine's: smootherstep glides, cuts on reframes, creeping holds, impact kicks.
export const FPS = 30;
export const TOTAL = 1084; // round(36.130249 * 30): the picture is the length of the voice
export const D0 = 0; // ground plane
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- the place ----------------
/** where the stag stands while he hides: just in front of the pergola, under its front edge */
export const HIDE: V3 = [1.05, 0, 1.32];
/** the plane of the vine curtain he hides behind: the leaves are cards between him and the lens */
export const LEAVES_Z = 1.62;
/** the hero bunch of the pergola (world.ts draws it) */
export const BUNCH: V3 = [1.24, 2.46, -0.35];
/** where he bolts to: open dirt, nothing left to hide behind */
export const OPEN_X = 3.90;

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; deer: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 72, light: "day", deer: true },      // the vineyard wide: he trots in and ducks among the vines
  { id: 2, a: 72, b: 128, light: "day", deer: true },    // he presses in behind the leaf curtain
  { id: 3, a: 128, b: 205, light: "day", deer: true },   // the leaves close over him like a curtain
  { id: 4, a: 205, b: 274, light: "day", deer: true },   // the hunters' shadow sweeps past; ears bolt back
  { id: 5, a: 274, b: 315, light: "day", deer: true },   // the eye; he was not seen
  { id: 6, a: 315, b: 430, light: "day", deer: true },   // the danger is gone: head down, first bite
  { id: 7, a: 430, b: 520, light: "day", deer: true },   // chewing: tender leaves, within reach
  { id: 8, a: 520, b: 637, light: "day", deer: true },   // he strips the vine bare
  { id: 9, a: 637, b: 745, light: "day", deer: true },   // the hunters look back; his head pops up, exposed
  { id: 10, a: 745, b: 852, light: "day", deer: true },  // the brown shadow between the bare stems
  { id: 11, a: 852, b: 952, light: "day", deer: true },  // he runs into the open: nowhere left
  { id: 12, a: 952, b: TOTAL, light: "golden", deer: false }, // the moral over the stripped vine
];
export const XFADE: Record<number, number> = { 11: 10, 12: 12 };
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- the beats (cast.ts and the score follow the same numbers) ----------------
export const WALK_T = [0.15, 2.55] as const;        // he trots in from the left
export const HUNT1_T = [7.30, 8.95] as const;       // the hunters' shadow crosses the ground
export const SAFE_T = 9.45;                         // "no lo vieron": he breathes
export const EAT_T = [12.95, 20.90] as const;       // head down in the leaves
export const STRIP_T = [13.55, 20.95] as const;     // the curtain goes bare, cluster by cluster
export const HUNT2_T = [22.95, 24.65] as const;     // the shadow sweeps back
export const UP_T = 22.75;                          // his head snaps up
export const SPOT_T = 25.18;                        // "una sombra marrón asomaba"
export const BOLT_T = 28.51;                        // he bolts for the open
export const BOLT_END = 30.85;
export const MORAL_T = 32.03;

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

// ---- framings (visible height = 2*d*tan(fov/2); the deer plus antlers is 2.3 m) ----
const S1a = (f: number) => dolly([3.00, 2.35, 6.50], [0.75, 1.10, 1.30], pushK(f, 0, 0.0012), { fov: 48, roll: 0.012 });
const S1b = (f: number) => dolly([2.70, 2.15, 5.60], [0.85, 1.12, 1.32], pushK(f, 34, 0.0016), { fov: 46, roll: -0.01 });
const S2a = (f: number) => dolly([2.35, 1.80, 4.15], [1.25, 1.20, 1.38], pushK(f, 72, 0.0014), { fov: 44, roll: 0.012 });
const S2b = (f: number) => dolly([2.20, 1.72, 3.80], [1.30, 1.28, 1.40], pushK(f, 104, 0.0016), { fov: 42 });
const S3a = (f: number) => dolly([1.30, 0.78, 3.90], [1.30, 1.45, 1.42], pushK(f, 128, 0.0014), { fov: 42, roll: -0.014 });
const S3b = (f: number) => dolly([1.20, 0.72, 3.55], [1.32, 1.50, 1.44], pushK(f, 168, 0.0018), { fov: 40, roll: 0.01 });
const S4a = (f: number) => dolly([2.55, 0.58, 4.60], [1.10, 1.05, 1.35], pushK(f, 205, 0.0013), { fov: 50, roll: 0.016 });
const S4b = (f: number) => dolly([2.40, 0.62, 4.10], [1.20, 1.12, 1.35], pushK(f, 244, 0.0018), { fov: 48 });
const S5a = (f: number) => dolly([1.85, 1.90, 3.25], [1.42, 1.80, 1.40], pushK(f, 274, 0.0012), { fov: 30 });
const S5b = (f: number) => dolly([1.75, 1.88, 3.05], [1.43, 1.79, 1.40], pushK(f, 296, 0.0016), { fov: 28 });
const S6a = (f: number) => dolly([2.20, 1.45, 3.90], [1.30, 1.00, 1.45], pushK(f, 315, 0.0012), { fov: 42, roll: 0.012 });
const S6b = (f: number) => dolly([2.05, 1.25, 3.55], [1.32, 0.85, 1.48], pushK(f, 372, 0.0016), { fov: 40 });
const S7a = (f: number) => dolly([2.10, 1.35, 4.05], [1.42, 1.20, 1.45], pushK(f, 430, 0.0014), { fov: 38, roll: -0.01 });
const S7b = (f: number) => dolly([2.00, 1.28, 3.80], [1.44, 1.15, 1.47], pushK(f, 480, 0.0018), { fov: 36 });
const S8a = (f: number) => dolly([2.75, 1.95, 5.10], [1.20, 1.05, 1.35], pushK(f, 520, 0.0012), { fov: 46, roll: 0.014 });
const S8b = (f: number) => dolly([2.45, 1.75, 4.30], [1.25, 0.98, 1.38], pushK(f, 580, 0.0016), { fov: 44 });
const S9a = (f: number) => dolly([2.60, 1.90, 5.40], [1.20, 1.35, 1.20], pushK(f, 637, 0.0012), { fov: 46, roll: -0.012 });
const S9b = (f: number) => dolly([2.35, 1.80, 4.70], [1.28, 1.45, 1.24], pushK(f, 700, 0.0016), { fov: 44 });
const S10a = (f: number) => dolly([2.05, 1.62, 3.85], [1.40, 1.40, 1.40], pushK(f, 745, 0.0012), { fov: 36 });
const S10b = (f: number) => dolly([1.95, 1.55, 3.55], [1.42, 1.38, 1.42], pushK(f, 800, 0.0016), { fov: 34 });
const S11a = (f: number) => dolly([2.10, 1.32, 5.30], [1.55, 1.10, 1.30], pushK(f, 852, 0.0012), { fov: 50, roll: 0.016 });
const S11b = (f: number) => dolly([2.95, 1.35, 5.60], [3.05, 1.15, 1.26], pushK(f, 895, 0.0014), { fov: 46 });
const S11c = (f: number) => dolly([3.35, 1.40, 5.90], [3.80, 1.12, 1.22], pushK(f, 922, 0.0016), { fov: 48, roll: -0.014 });
const S12a = (f: number) => dolly([3.30, 1.75, 5.90], [1.25, 2.05, 0.10], pushK(f, 952, 0.0010), { fov: 44, roll: 0.008 });
const S12b = (f: number) => dolly([2.85, 1.65, 5.05], [1.30, 2.15, -0.05], pushK(f, 1020, 0.0012), { fov: 42, roll: -0.006 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 34, dur: 30, s: S1b }],
  2: [{ f: 72, s: S2a }, { f: 104, dur: 22, s: S2b }],
  3: [{ f: 128, s: S3a }, { f: 168, dur: 22, s: S3b }],
  4: [{ f: 205, s: S4a }, { f: 244, dur: 22, s: S4b }],
  5: [{ f: 274, s: S5a }, { f: 296, dur: 16, s: S5b }],
  6: [{ f: 315, s: S6a }, { f: 372, dur: 26, s: S6b }],
  7: [{ f: 430, s: S7a }, { f: 480, dur: 20, s: S7b }],
  8: [{ f: 520, s: S8a }, { f: 580, dur: 24, s: S8b }],
  9: [{ f: 637, s: S9a }, { f: 700, dur: 24, s: S9b }],
  10: [{ f: 745, s: S10a }, { f: 800, dur: 20, s: S10b }],
  11: [{ f: 852, s: S11a }, { f: 895, cut: true, s: S11b }, { f: 922, dur: 20, s: S11c }],
  12: [{ f: 952, s: S12a }, { f: 1020, dur: 52, s: S12b }],
};

const KICKS: [number, number][] = [[23.0, 1.1], [28.6, 1.2]];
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
const deerEyes = (): V3 => [1.42, 1.78, 1.40];
const muzzle = (): V3 => [1.46, 1.20, 1.45];
const leavesFront = (): V3 => [1.10, 1.25, 1.62];
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: 72, cInf: 6, focus: deerEyes },
  { f: 128, cInf: 9, focus: leavesFront },
  { f: 168, dur: 20, cInf: 11, focus: deerEyes },
  { f: 205, cInf: 4, focus: deerEyes },
  { f: 274, cInf: 13, focus: deerEyes },
  { f: 315, cInf: 6, focus: deerEyes },
  { f: 430, cInf: 10, focus: muzzle },
  { f: 520, cInf: 5, focus: deerEyes },
  { f: 637, cInf: 0 },
  { f: 745, cInf: 11, focus: deerEyes },
  { f: 852, cInf: 3, focus: deerEyes },
  { f: 952, cInf: 0 },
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
  { a: 0, b: 128, kit: "plant_bushLarge", pos: [3.85, 0, 3.55], s: 1.0, yaw: 0.4 },
  { a: 852, b: 952, kit: "plant_bushDetailed", pos: [-1.4, 0, 3.3], s: 1.05, yaw: -0.5 },
];

// ---------------- captions (word starts from the TTS engine) ----------------
export type Cue = { s: number; e: number; text: string };
const RAW: [number, number, string][] = [
  [0.0, 1.53, "En un viñedo, un ciervo"],
  [1.53, 3.86, "se escondió entre las parras."],
  [4.24, 6.0, "Las hojas lo cubrían"],
  [6.0, 6.75, "como una cortina."],
  [7.04, 8.46, "Los cazadores pasaron"],
  [8.46, 9.14, "muy cerca."],
  [9.38, 10.38, "No lo vieron."],
  [10.70, 12.43, "Cuando el peligro se fue,"],
  [12.43, 14.79, "el ciervo empezó a comer las hojas."],
  [15.04, 16.44, "Eran tiernas,"],
  [16.44, 18.07, "y estaban a su alcance."],
  [18.51, 20.42, "Comió hasta dejar"],
  [20.42, 21.14, "desnudas las ramas."],
  [21.75, 23.46, "Al volver, los cazadores"],
  [23.46, 24.80, "miraron el viñedo."],
  [25.18, 27.22, "Una sombra marrón"],
  [27.22, 28.31, "asomaba entre los sarmientos."],
  [28.51, 30.15, "Corrió, pero ya no había"],
  [30.15, 31.65, "dónde esconderse."],
];
export const CUES: Cue[] = RAW.map(([s, e, text]) => ({ s, e, text }));
export const MORAL: Cue[] = [
  { s: 32.03, e: 33.0, text: "Moraleja:" },
  { s: 33.6, e: 34.48, text: "no destruyas el refugio" },
  { s: 34.56, e: 36.13, text: "que te protege." },
];
