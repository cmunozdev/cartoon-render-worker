// "La asamblea de los ratones" - timeline of the 37.709 s fable (audio/narration.mp3, Ezequiel, eleven_multilingual_v2).
// Every cut sits between spoken lines and every caption on the ElevenLabs word timings of the same take.
// Camera grammar is the engine's: smootherstep glides, cuts on reframes, creeping holds, impact kicks.
// Framing is computed, not eyeballed: at fov f the visible width is 2*d*tan(f/2)*(9/16) (three.js fov is VERTICAL).
export const FPS = 30;
export const TOTAL = 1131; // round(37.709 * 30): the picture is the length of the voice
export const D0 = 0; // ground plane
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- the place ----------------
/** the flat stone the young mouse climbs on: top face at y = 0.19 (real geometry, added in world.ts) */
export const STONE: V3 = [1.20, 0, 0.55];
export const STONE_TOP = 0.19;
/** where he stands once he is up there */
export const YOUNG_ON: V3 = [1.20, STONE_TOP, 0.55];
/** where he waits before climbing */
export const YOUNG_GROUND: V3 = [0.72, 0, 0.86];
/** the old mouse, right of the stone, facing left */
export const OLD: V3 = [2.02, 0, 0.80];
/** the crowd: two in the foreground (closer to camera) and two behind the stone, all facing it */
export const CROWD: V3[] = [[0.75, 0, 1.62], [2.46, 0, 1.58], [0.70, 0, -0.10], [2.40, 0, -0.18]];
/** the bell, once it is on the stone */
export const BELL: V3 = [1.42, STONE_TOP + 0.10, 0.44];
/** the cat: crosses the path in the near foreground during shot 2 (clear of the lantern at 3.0,-1.7 and the cart) */
export const CAT_START_X = 3.30;
export const CAT_END_X = 1.80;
export const CAT_Z = 1.55;
export const CAT_WALK = [1.70, 5.05] as const;
/** climbing onto the stone */
export const CLIMB = [5.25, 7.15] as const;
/** the bunch hanging off the pergola (set dressing) */
export const BUNCH: V3 = [1.24, 2.46, -0.45];

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; young: boolean; old: boolean; crowd: boolean; cat: boolean; bell: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 55, light: "day", young: true, old: true, crowd: true, cat: false, bell: false },      // wide: the vineyard, the assembly
  { id: 2, a: 55, b: 152, light: "day", young: false, old: false, crowd: false, cat: true, bell: false },  // the cat crosses, unhurried
  { id: 3, a: 152, b: 232, light: "day", young: true, old: false, crowd: true, cat: false, bell: false },  // he climbs the stone
  { id: 4, a: 232, b: 292, light: "day", young: true, old: false, crowd: false, cat: false, bell: true },   // "le pondremos un cascabel"
  { id: 5, a: 292, b: 390, light: "day", young: true, old: true, crowd: true, cat: false, bell: true },   // "así lo oiremos llegar"
  { id: 6, a: 390, b: 522, light: "day", young: true, old: true, crowd: true, cat: false, bell: false },   // all cheer
  { id: 7, a: 522, b: 624, light: "day", young: false, old: true, crowd: false, cat: false, bell: false }, // the old mouse speaks
  { id: 8, a: 624, b: 735, light: "day", young: true, old: true, crowd: false, cat: false, bell: false },  // old + young: "solo falta un detalle"
  { id: 9, a: 735, b: 824, light: "day", young: false, old: true, crowd: false, cat: false, bell: false },  // "¿cuál?": she waits, the answer already in her eyes
  { id: 10, a: 824, b: 900, light: "day", young: true, old: false, crowd: false, cat: false, bell: true }, // "¿quién le pone el cascabel?"
  { id: 11, a: 900, b: 969, light: "day", young: true, old: true, crowd: true, cat: false, bell: false },  // nobody answers
  { id: 12, a: 969, b: TOTAL, light: "golden", young: false, old: false, crowd: false, cat: false, bell: true }, // the bell alone: the moral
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

// ---- framings: the mice are ~0.73 m tall, the young one on a 0.19 m stone; the caption band starts at 76% ----
const S1a = (f: number) => dolly([1.55, 0.84, 5.75], [1.55, 0.62, 0.75], pushK(f, 0, 0.0015), { fov: 50, roll: 0.012 });
const S1b = (f: number) => dolly([1.50, 0.80, 5.30], [1.53, 0.62, 0.75], pushK(f, 30, 0.0019), { fov: 48, roll: -0.008 });
const S2a = (f: number) => dolly([2.58, 0.64, 5.70], [2.55, 0.58, 1.60], pushK(f, 55, 0.0016), { fov: 44, roll: 0.014 });
const S2b = (f: number) => dolly([2.56, 0.60, 5.25], [2.54, 0.58, 1.60], pushK(f, 105, 0.002), { fov: 41, roll: -0.01 });
const S3a = (f: number) => dolly([2.30, 0.66, 3.95], [1.20, 0.55, 0.62], pushK(f, 152, 0.0014), { fov: 42, roll: 0.013 });
const S3b = (f: number) => dolly([2.15, 0.62, 3.10], [1.18, 0.62, 0.58], pushK(f, 196, 0.0019), { fov: 40 });
const S4a = (f: number) => dolly([1.98, 0.64, 2.30], [1.20, 0.64, 0.55], pushK(f, 232, 0.0016), { fov: 36, roll: -0.012 });
const S4b = (f: number) => dolly([1.92, 0.62, 2.06], [1.20, 0.67, 0.55], pushK(f, 262, 0.0021), { fov: 33 });
const S5a = (f: number) => dolly([1.62, 0.72, 4.45], [1.44, 0.60, 0.72], pushK(f, 292, 0.0013), { fov: 46, roll: 0.014 });
const S5b = (f: number) => dolly([1.56, 0.68, 4.00], [1.42, 0.62, 0.74], pushK(f, 335, 0.0017), { fov: 44 });
const S6a = (f: number) => dolly([1.55, 0.80, 5.60], [1.55, 0.60, 0.76], pushK(f, 390, 0.0011), { fov: 50, roll: -0.014 });
const S6b = (f: number) => dolly([1.58, 0.76, 5.10], [1.55, 0.62, 0.78], pushK(f, 455, 0.0015), { fov: 48, roll: 0.008 });
const S7a = (f: number) => dolly([2.02, 0.56, 2.78], [2.02, 0.44, 0.80], pushK(f, 522, 0.0015), { fov: 36, roll: 0.012 });
const S7b = (f: number) => dolly([2.02, 0.54, 2.48], [2.02, 0.46, 0.80], pushK(f, 570, 0.002), { fov: 32 });
const S8a = (f: number) => dolly([1.63, 0.64, 4.40], [1.63, 0.55, 0.72], pushK(f, 624, 0.0013), { fov: 44, roll: -0.012 });
const S8b = (f: number) => dolly([1.62, 0.60, 3.95], [1.62, 0.58, 0.74], pushK(f, 685, 0.0018), { fov: 42 });
const S9a = (f: number) => dolly([2.26, 0.60, 2.98], [2.08, 0.48, 0.80], pushK(f, 735, 0.0015), { fov: 40, roll: 0.013 });
const S9b = (f: number) => dolly([2.24, 0.58, 2.70], [2.08, 0.50, 0.80], pushK(f, 785, 0.002), { fov: 37 });
const S10a = (f: number) => dolly([1.92, 0.70, 2.42], [1.28, 0.66, 0.55], pushK(f, 824, 0.0017), { fov: 40, roll: -0.01 });
const S10b = (f: number) => dolly([1.88, 0.68, 2.18], [1.28, 0.66, 0.55], pushK(f, 866, 0.0022), { fov: 37 });
const S11a = (f: number) => dolly([1.55, 0.82, 6.00], [1.54, 0.58, 0.76], pushK(f, 900, 0.0011), { fov: 50, roll: 0.012 });
const S11b = (f: number) => dolly([1.52, 0.78, 5.60], [1.52, 0.60, 0.76], pushK(f, 940, 0.0014), { fov: 48 });
const S12a = (f: number) => dolly([1.92, 0.46, 1.96], [1.36, 0.27, 0.56], pushK(f, 969, 0.0012), { fov: 36, roll: 0.01 });
const S12b = (f: number) => dolly([1.84, 0.42, 1.72], [1.36, 0.27, 0.56], pushK(f, 1030, 0.0015), { fov: 33 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 30, dur: 24, s: S1b }],
  2: [{ f: 55, s: S2a }, { f: 105, dur: 26, s: S2b }],
  3: [{ f: 152, s: S3a }, { f: 196, dur: 24, s: S3b }],
  4: [{ f: 232, s: S4a }, { f: 262, dur: 20, s: S4b }],
  5: [{ f: 292, s: S5a }, { f: 335, dur: 26, s: S5b }],
  6: [{ f: 390, s: S6a }, { f: 455, dur: 30, s: S6b }],
  7: [{ f: 522, s: S7a }, { f: 570, dur: 22, s: S7b }],
  8: [{ f: 624, s: S8a }, { f: 685, dur: 26, s: S8b }],
  9: [{ f: 735, s: S9a }, { f: 785, dur: 24, s: S9b }],
  10: [{ f: 824, s: S10a }, { f: 866, dur: 22, s: S10b }],
  11: [{ f: 900, s: S11a }, { f: 940, dur: 26, s: S11b }],
  12: [{ f: 969, s: S12a }, { f: 1030, dur: 40, s: S12b }],
};

/** small camera kicks on the impacts that matter (the landing on the stone, the question, the silence) */
const KICKS: [number, number][] = [[7.05, 0.7], [10.6, 0.5], [14.2, 0.4], [27.85, 0.8], [30.7, 0.6]];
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
const youngEyes = (): V3 => [1.24, 0.84, 0.55];
const oldEyes = (): V3 => [2.02, 0.46, 0.80];
const pairEyes = (): V3 => [1.62, 0.66, 0.66];
const bellSpot = (): V3 => [1.42, 0.29, 0.44];
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: 55, cInf: 7 },
  { f: 152, cInf: 8, focus: youngEyes },
  { f: 232, cInf: 10, focus: youngEyes },
  { f: 292, cInf: 9, focus: youngEyes },
  { f: 390, cInf: 10, focus: youngEyes },
  { f: 522, cInf: 7, focus: oldEyes },
  { f: 624, cInf: 8, focus: pairEyes },
  { f: 735, cInf: 9, focus: youngEyes },
  { f: 824, cInf: 10, focus: youngEyes },
  { f: 900, cInf: 9, focus: youngEyes },
  { f: 969, cInf: 10, focus: bellSpot },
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
  { a: 0, b: 55, kit: "plant_bushLarge", pos: [2.85, 0, 3.35], s: 0.9, yaw: 0.4 },
  { a: 969, b: TOTAL, kit: "plant_bush", pos: [3.1, 0, 2.4], s: 0.85, yaw: -0.5 },
];

// ---------------- captions (ElevenLabs word timings) ----------------
export type Cue = { s: number; e: number; text: string };
export const CUES: Cue[] = [
  { s: 0.0, e: 1.65, text: "En un viñedo vivían" },
  { s: 1.70, e: 2.75, text: "muchos ratones." },
  { s: 2.78, e: 4.10, text: "Cada noche bajaba el gato" },
  { s: 4.12, e: 5.10, text: "y los perseguía." },
  { s: 5.69, e: 7.05, text: "Un ratón joven subió" },
  { s: 7.06, e: 8.78, text: "a una piedra." },
  { s: 9.58, e: 10.56, text: "—Le pondremos un" },
  { s: 10.58, e: 11.62, text: "cascabel al gato." },
  { s: 11.71, e: 13.10, text: "Así lo oiremos llegar." },
  { s: 14.19, e: 15.50, text: "Todos aplaudieron." },
  { s: 15.63, e: 17.48, text: "La idea era perfecta." },
  { s: 17.97, e: 20.80, text: "Entonces habló la ratona vieja:" },
  { s: 21.22, e: 22.70, text: "—Es una gran idea." },
  { s: 23.00, e: 24.53, text: "Solo falta un detalle." },
  { s: 25.02, e: 27.50, text: "—¿Cuál? —preguntaron todos." },
  { s: 27.85, e: 29.30, text: "—¿Quién le pone" },
  { s: 29.31, e: 30.02, text: "el cascabel al gato?" },
  { s: 30.70, e: 32.30, text: "Nadie respondió." },
];

export const MORAL: Cue[] = [
  { s: 32.98, e: 34.20, text: "Moraleja:" },
  { s: 34.30, e: 35.80, text: "proponer es fácil," },
  { s: 35.85, e: 36.70, text: "hacerlo" },
  { s: 36.72, e: 37.709, text: "es otra cosa." },
];
