// "Las dos vasijas" - timeline of the 39.47 s fable (audio/narration.mp3, Ezequiel, 39.473923 s).
// A tortoise carries the village water in two jars, one whole and one cracked. Cue times come from the
// TTS engine's own word timings (the words[] array of the generation), so the captions sit on the voice.
export const FPS = 30;
export const TOTAL = 1184; // round(39.473923 * 30): the picture is the length of the voice
export const D0 = 0; // ground plane
export type V3 = [number, number, number];

/** the one animal of this fable, drawn with the shared cast card */
export type FabulaProps = { characterKey?: string };
export const CHARACTER = "tortoise";

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- the place ----------------
/** she walks from the river (x -7.4) to the village trough (x 7.0) and stops there */
export const X0 = -7.4;
export const X1 = 7.0;
export const WALK_T = [0.10, 9.30] as const;
/** the trough she fills: her eyes end up level with its rim */
export const TROUGH: V3 = [8.15, 0, 0.55];
/** the two jars hang from a yoke on her shell: the whole one behind, the cracked one in front (near side) */
export const JAR_FAR: [number, number, number] = [-0.18, 0.70, 0.30];
export const JAR_NEAR: [number, number, number] = [0.26, 0.66, 0.62];
/** the old tortoise who tells her where to look, relative to her */
export const OLD_AT: [number, number] = [-1.15, 1.05];

/** her x at time t: a slow, steady walk that ends at the trough */
export const torX = (t: number) => {
  if (t <= WALK_T[0]) return X0;
  if (t >= WALK_T[1]) return X1;
  return X0 + (X1 - X0) * smooth((t - WALK_T[0]) / (WALK_T[1] - WALK_T[0]));
};
/** stride phase: one step every 0.62 m */
export const strideAt = (t: number) => ((torX(t) - X0) / 0.62) % 1;

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; tor: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 118, light: "day", tor: true },     // the dry valley wide: she comes up from the river
  { id: 2, a: 118, b: 200, light: "day", tor: true },   // close on the yoke: two jars, one cracked
  { id: 3, a: 200, b: 290, light: "day", tor: true },   // profile medium: the walk, the jars swinging
  { id: 4, a: 290, b: 368, light: "day", tor: true },   // the whole jar: it arrived full
  { id: 5, a: 368, b: 425, light: "day", tor: true },   // the cracked jar: dripping, almost empty
  { id: 6, a: 425, b: 495, light: "day", tor: true },   // her face: ashamed
  { id: 7, a: 495, b: 596, light: "day", tor: true },   // "manana lo tiro": she speaks
  { id: 8, a: 596, b: 668, light: "day", tor: true },   // the old tortoise arrives beside her
  { id: 9, a: 668, b: 735, light: "day", tor: true },   // he points back down the path
  { id: 10, a: 735, b: 800, light: "day", tor: true },  // she turns her head and looks back
  { id: 11, a: 800, b: 935, light: "day", tor: false }, // the reveal: one side flowers, the other dry
  { id: 12, a: 935, b: 1035, light: "day", tor: true }, // her face: she understands
  { id: 13, a: 1035, b: TOTAL, light: "golden", tor: false }, // the moral over the flowering trail
];
export const XFADE: Record<number, number> = { 10: 10, 11: 12, 12: 10, 13: 12 };
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- the beats (cast.ts and the score follow the same numbers) ----------------
export const ARRIVE_T = 9.30;    // she stops at the trough
export const LOOK_JAR_T = 10.10; // "el entero llegaba lleno"
export const EMPTY_T = 12.25;    // "el otro, casi vacio"
export const SHAME_T = 14.47;    // "la tortuga se avergonzaba"
export const SAY_T = 16.70;      // "manana lo tiro"
export const OLD_T = 19.90;      // "un anciano le pidio"
export const POINT_T = 22.00;    // "mira el camino por donde gotea"
export const BACK_T = 24.55;     // "al dia siguiente miro"
export const WONDER_T = 31.45;   // "no era una grieta"
export const RELIEF_T = 33.22;   // "era un riego"
export const MORAL_T = 35.05;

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

// Every framing below is expressed relative to her position at that frame (tx), so the camera travels
// with her instead of losing her out of frame. Visible height = 2*d*tan(fov/2); the tortoise card is 1.34 m.
const P = (
  f: number, ax: number, ay: number, az: number, lx: number, ly: number, lz: number, fov: number, k: number, roll = 0,
): Shot => dolly([torX(T(f)) + ax, ay, az], [torX(T(f)) + lx, ly, lz], k, { fov, roll });

// ---- establishing wide, then in on the yoke
const S1a = (f: number) => P(f, 2.40, 3.10, 8.40, 0.85, 0.90, 0.30, 47, pushK(f, 0, 0.0010), 0.012);
const S1b = (f: number) => P(f, 1.70, 2.05, 5.60, 0.70, 0.80, 0.30, 45, pushK(f, 58, 0.0014), -0.010);
const S2a = (f: number) => P(f, -1.05, 1.05, 2.95, 0.05, 0.55, 0.55, 36, pushK(f, 118, 0.0014), 0.010);
const S2b = (f: number) => P(f, -0.75, 0.95, 2.55, 0.09, 0.54, 0.58, 34, pushK(f, 160, 0.0016));
const S3a = (f: number) => P(f, 1.05, 1.10, 3.70, 0.05, 0.72, 0.42, 41, pushK(f, 200, 0.0012), -0.012);
const S3b = (f: number) => P(f, 1.55, 1.05, 3.20, 0.10, 0.70, 0.45, 39, pushK(f, 248, 0.0015), 0.008);
const S4a = (f: number) => P(f, -1.65, 1.00, 2.70, 0.02, 0.52, 0.42, 34, pushK(f, 290, 0.0012), 0.008);
const S4b = (f: number) => P(f, -1.30, 0.92, 2.40, 0.06, 0.50, 0.44, 32, pushK(f, 330, 0.0016));
const S5a = (f: number) => P(f, 0.95, 1.00, 2.75, 0.22, 0.50, 0.66, 34, pushK(f, 368, 0.0012), -0.010);
const S5b = (f: number) => P(f, 0.62, 0.92, 2.35, 0.24, 0.48, 0.64, 30, pushK(f, 398, 0.0018));
const S6a = (f: number) => P(f, 0.72, 1.28, 1.95, 0.02, 1.02, 0.40, 29, pushK(f, 425, 0.0012));
const S6b = (f: number) => P(f, 0.52, 1.22, 1.62, 0.04, 1.00, 0.42, 26, pushK(f, 462, 0.0018), 0.008);
const S7a = (f: number) => P(f, 1.55, 1.30, 2.80, 0.10, 0.95, 0.35, 38, pushK(f, 495, 0.0012), -0.010);
const S7b = (f: number) => P(f, 1.05, 1.22, 2.25, 0.06, 0.98, 0.38, 32, pushK(f, 540, 0.0016));
const S8a = (f: number) => P(f, 0.05, 1.80, 6.20, -0.55, 0.80, 0.60, 44, pushK(f, 596, 0.0012), 0.010);
const S8b = (f: number) => P(f, 0.02, 1.68, 5.60, -0.55, 0.78, 0.62, 42, pushK(f, 630, 0.0014));
const S9a = (f: number) => P(f, 0.02, 1.48, 4.80, -0.55, 0.80, 0.62, 40, pushK(f, 668, 0.0012), -0.010);
const S9b = (f: number) => P(f, -0.05, 1.40, 4.30, -0.58, 0.82, 0.64, 36, pushK(f, 700, 0.0015));
const S10a = (f: number) => P(f, 1.25, 1.28, 2.55, 0.05, 0.98, 0.40, 34, pushK(f, 735, 0.0012));
const S10b = (f: number) => P(f, 0.85, 1.18, 2.05, -0.35, 0.95, 0.30, 27, pushK(f, 762, 0.0018), 0.008);
// the reveal: from the village end, looking back down the path (no character on stage)
const S11a = (f: number) => dolly([2.40, 2.30, 5.30], [-3.90, 0.50, -0.30], pushK(f, 800, 0.0010), { fov: 46, roll: 0.008 });
const S11b = (f: number) => dolly([0.20, 1.95, 4.40], [-5.40, 0.45, -0.40], pushK(f, 862, 0.0012), { fov: 44, roll: -0.006 });
const S12a = (f: number) => P(f, 0.60, 1.30, 1.85, 0.02, 1.02, 0.44, 27, pushK(f, 935, 0.0012), 0.008);
const S12b = (f: number) => P(f, 0.42, 1.24, 1.52, 0.02, 1.00, 0.46, 24, pushK(f, 975, 0.0016));
const S13a = (f: number) => dolly([3.10, 1.75, 6.40], [-2.20, 1.15, 1.60], pushK(f, 1035, 0.0009), { fov: 44, roll: 0.006 });
const S13b = (f: number) => dolly([1.20, 1.55, 5.10], [-2.80, 1.20, 1.65], pushK(f, 1110, 0.0011), { fov: 42, roll: -0.006 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 58, dur: 30, s: S1b }],
  2: [{ f: 118, s: S2a }, { f: 160, dur: 20, s: S2b }],
  3: [{ f: 200, s: S3a }, { f: 248, dur: 22, s: S3b }],
  4: [{ f: 290, s: S4a }, { f: 330, dur: 20, s: S4b }],
  5: [{ f: 368, s: S5a }, { f: 398, dur: 16, s: S5b }],
  6: [{ f: 425, s: S6a }, { f: 462, dur: 18, s: S6b }],
  7: [{ f: 495, s: S7a }, { f: 540, dur: 22, s: S7b }],
  8: [{ f: 596, s: S8a }, { f: 630, dur: 20, s: S8b }],
  9: [{ f: 668, s: S9a }, { f: 700, dur: 18, s: S9b }],
  10: [{ f: 735, s: S10a }, { f: 762, dur: 16, s: S10b }],
  11: [{ f: 800, s: S11a }, { f: 862, dur: 34, s: S11b }],
  12: [{ f: 935, s: S12a }, { f: 975, dur: 18, s: S12b }],
  13: [{ f: 1035, s: S13a }, { f: 1110, dur: 50, s: S13b }],
};

const KICKS: [number, number][] = [[31.49, 0.7], [33.22, 1.1]];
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
const torEyes = (t: number): V3 => [torX(t) + 0.22, 1.02, 0.42];
const nearJar = (t: number): V3 => [torX(t) + JAR_NEAR[0], JAR_NEAR[1], JAR_NEAR[2]];
const farJar = (t: number): V3 => [torX(t) + JAR_FAR[0], JAR_FAR[1], JAR_FAR[2]];
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: 118, cInf: 9, focus: (f) => nearJar(T(f)) },
  { f: 200, cInf: 7, focus: (f) => torEyes(T(f)) },
  { f: 290, cInf: 8, focus: (f) => farJar(T(f)) },
  { f: 368, cInf: 9, focus: (f) => nearJar(T(f)) },
  { f: 425, cInf: 7, focus: (f) => torEyes(T(f)) },
  { f: 596, cInf: 6, focus: (f) => torEyes(T(f)) },
  { f: 735, cInf: 8, focus: (f) => torEyes(T(f)) },
  { f: 800, cInf: 0 },
  { f: 935, cInf: 7, focus: (f) => torEyes(T(f)) },
  { f: 1035, cInf: 4 },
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
  { a: 0, b: 118, kit: "plant_bushLarge", pos: [3.6, 0, 4.6], s: 1.0, yaw: 0.4 },
  { a: 1035, b: TOTAL, kit: "plant_bushDetailed", pos: [-6.6, 0, 4.2], s: 1.1, yaw: -0.5 },
];

// ---------------- captions (word starts from the TTS engine) ----------------
export type Cue = { s: number; e: number; text: string };
const RAW: [number, number, string][] = [
  [0.00, 1.43, "En un valle seco,"],
  [1.60, 3.11, "una tortuga llevaba agua"],
  [3.16, 4.47, "del río al pueblo."],
  [4.91, 6.61, "Colgaba dos cántaros:"],
  [6.73, 8.49, "uno entero"],
  [8.55, 9.60, "y otro con una grieta."],
  [10.21, 12.07, "El entero llegaba lleno."],
  [12.25, 14.03, "El otro, casi vacío."],
  [14.47, 16.32, "La tortuga se avergonzaba."],
  [16.71, 17.94, "Mañana lo tiro,"],
  [18.00, 19.56, "es inútil, decía."],
  [20.00, 21.57, "Un anciano le pidió:"],
  [22.01, 23.15, "Mira el camino"],
  [23.15, 24.15, "por donde gotea."],
  [24.59, 26.24, "Al día siguiente miró."],
  [26.41, 27.46, "Su lado del sendero"],
  [27.50, 29.05, "estaba lleno de flores."],
  [29.43, 31.10, "El otro, seco."],
  [31.49, 32.89, "No era una grieta."],
  [33.22, 34.48, "Era un riego."],
];
export const CUES: Cue[] = RAW.map(([s, e, text]) => ({ s, e, text }));
export const MORAL: Cue[] = [
  { s: 35.09, e: 36.13, text: "Moraleja:" },
  { s: 36.64, e: 37.64, text: "lo que llamas defecto" },
  { s: 37.70, e: 39.40, text: "también deja pasar lo bueno." },
];
