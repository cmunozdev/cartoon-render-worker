// "El gato y el ratón viejo" — timeline of the 35.5 s fable (audio/narration.mp3, 35.48 s, Ezequiel).
// Every beat sits on the faster-whisper word timings (audio/alignment.json); cuts land between spoken
// lines. Camera grammar is the engine's: smootherstep glides, cuts on reframes, creeping holds.
export const FPS = 30;
export const TOTAL = 1064; // round(35.48 * 30): the picture is the length of the voice
export const D0 = 0; // ground plane
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- the place ----------------
/** where the cat plants himself next to the sack and freezes */
export const CAT: V3 = [1.20, 0, 0.34];
export const CAT_FROM = 2.60; // he walks in from the right along the row
export const WALK = [0.10, 2.55] as const;
/** the flour sack: centre of the card, leaning on the pergola post */
export const SACK: V3 = [1.86, 0.40, 0.02];
/** the old mouse's hole, and where he stands when he pokes his head out */
export const BURROW: V3 = [0.62, 0.015, 1.10];
export const MOUSE: V3 = [0.80, 0, 0.94];
/** the hero bunch over the pergola (set dressing, world.ts) */
export const BUNCH: V3 = [1.24, 2.46, -0.35];
export const RISE = [13.28, 14.15] as const; // head comes up out of the hole
export const RUN_IN = [26.62, 27.3] as const; // the mouse bolts back down

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; cat: boolean; mouse: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 88, light: "day", cat: true, mouse: false },     // the vineyard, the old cat shuffles in
  { id: 2, a: 88, b: 150, light: "day", cat: true, mouse: false },   // "el hambre le dio una idea": his face
  { id: 3, a: 150, b: 290, light: "day", cat: true, mouse: false },  // he sits by the sack and shuts his eyes
  { id: 4, a: 290, b: 396, light: "day", cat: true, mouse: false },  // "estoy dormido": the shut eye, the ear
  { id: 5, a: 396, b: 480, light: "day", cat: false, mouse: true },  // the burrow: the old mouse surfaces
  { id: 6, a: 480, b: 525, light: "day", cat: true, mouse: false },   // "miró las orejas" (from the mouse's height)
  { id: 7, a: 525, b: 560, light: "day", cat: true, mouse: false },   // "miró las patas" (the tucked paws)
  { id: 8, a: 560, b: 596, light: "day", cat: true, mouse: false },  // "y miró la cola"
  { id: 9, a: 596, b: 648, light: "day", cat: true, mouse: false },  // "la cola se movía"
  { id: 10, a: 648, b: 742, light: "day", cat: false, mouse: true }, // "los gatos que duermen…"
  { id: 11, a: 742, b: 798, light: "day", cat: true, mouse: false }, // the cat opens one eye
  { id: 12, a: 798, b: 912, light: "day", cat: true, mouse: true },  // the mouse is gone
  { id: 13, a: 912, b: TOTAL, light: "golden", cat: false, mouse: false }, // the moral over the empty row
];
export const XFADE: Record<number, number> = { 13: 12 };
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
const S1a = (f: number) => dolly([2.95, 1.02, 5.05], [1.55, 0.80, 0.45], pushK(f, 0, 0.0014), { fov: 42, roll: 0.012 });
const S1b = (f: number) => dolly([2.62, 0.98, 4.55], [1.50, 0.80, 0.42], pushK(f, 44, 0.0018), { fov: 40, roll: -0.01 });
const S2a = (f: number) => dolly([1.55, 0.86, 1.72], [1.14, 0.72, 0.36], pushK(f, 88, 0.0018), { fov: 35, roll: 0.014 });
const S2b = (f: number) => dolly([1.42, 0.84, 1.55], [1.16, 0.72, 0.36], pushK(f, 122, 0.0024), { fov: 32 });
const S3a = (f: number) => dolly([2.45, 0.92, 3.60], [1.34, 0.64, 0.30], pushK(f, 150, 0.0016), { fov: 38, roll: -0.012 });
const S3b = (f: number) => dolly([2.00, 0.86, 3.00], [1.30, 0.60, 0.28], pushK(f, 216, 0.0019), { fov: 35, roll: 0.01 });
const S4a = (f: number) => dolly([1.62, 0.80, 1.42], [1.15, 0.68, 0.36], pushK(f, 290, 0.0016), { fov: 31, roll: 0.01 });
const S4b = (f: number) => dolly([1.50, 0.79, 1.24], [1.16, 0.69, 0.35], pushK(f, 344, 0.0022), { fov: 28 });
const S5a = (f: number) => dolly([1.42, 0.52, 2.55], [0.78, 0.24, 1.00], pushK(f, 396, 0.0018), { fov: 36, roll: -0.014 });
const S5b = (f: number) => dolly([1.30, 0.46, 2.20], [0.80, 0.26, 0.98], pushK(f, 438, 0.0022), { fov: 32 });
const S6a = (f: number) => dolly([1.00, 0.13, 1.42], [1.12, 0.72, 0.38], pushK(f, 480, 0.0016), { fov: 54, roll: 0.014 });
const S6b = (f: number) => dolly([1.04, 0.15, 1.30], [1.12, 0.73, 0.38], pushK(f, 504, 0.0020), { fov: 48 });
const S7a = (f: number) => dolly([1.12, 0.21, 1.42], [1.19, 0.15, 0.44], pushK(f, 525, 0.0018), { fov: 40, roll: -0.012 });
const S7b = (f: number) => dolly([1.10, 0.19, 1.30], [1.18, 0.14, 0.44], pushK(f, 545, 0.0022), { fov: 36 });
const S8a = (f: number) => dolly([2.32, 0.66, 1.52], [1.42, 0.45, 0.34], pushK(f, 560, 0.0018), { fov: 34, roll: 0.012 });
const S8b = (f: number) => dolly([2.18, 0.62, 1.40], [1.44, 0.44, 0.34], pushK(f, 578, 0.0024), { fov: 30 });
const S9a = (f: number) => dolly([2.28, 0.64, 1.46], [1.42, 0.45, 0.34], pushK(f, 596, 0.0016), { fov: 32, roll: -0.01 });
const S9b = (f: number) => dolly([2.12, 0.60, 1.34], [1.44, 0.44, 0.34], pushK(f, 620, 0.0022), { fov: 28 });
const S10a = (f: number) => dolly([1.10, 0.40, 1.80], [0.80, 0.30, 0.92], pushK(f, 648, 0.0016), { fov: 38, roll: 0.012 });
const S10b = (f: number) => dolly([0.98, 0.38, 1.66], [0.80, 0.31, 0.92], pushK(f, 702, 0.0020), { fov: 34 });
const S11a = (f: number) => dolly([2.00, 0.90, 1.55], [1.18, 0.69, 0.36], pushK(f, 742, 0.0018), { fov: 34, roll: -0.012 });
const S11b = (f: number) => dolly([1.88, 0.89, 1.44], [1.18, 0.70, 0.36], pushK(f, 770, 0.0024), { fov: 31 });
const S12a = (f: number) => dolly([2.30, 0.52, 3.15], [1.02, 0.40, 0.62], pushK(f, 798, 0.0016), { fov: 44, roll: 0.01 });
const S12b = (f: number) => dolly([1.80, 0.62, 2.55], [1.20, 0.55, 0.40], pushK(f, 862, 0.0014), { fov: 40, roll: -0.008 });
const S13a = (f: number) => dolly([2.75, 1.05, 4.90], [1.45, 0.90, 0.20], pushK(f, 912, 0.0011), { fov: 44, roll: 0.008 });
const S13b = (f: number) => dolly([2.55, 1.02, 4.40], [1.42, 0.95, 0.10], pushK(f, 986, 0.0014), { fov: 42 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 44, dur: 26, s: S1b }],
  2: [{ f: 88, s: S2a }, { f: 122, dur: 22, s: S2b }],
  3: [{ f: 150, s: S3a }, { f: 216, dur: 32, s: S3b }],
  4: [{ f: 290, s: S4a }, { f: 344, dur: 26, s: S4b }],
  5: [{ f: 396, s: S5a }, { f: 438, dur: 26, s: S5b }],
  6: [{ f: 480, s: S6a }, { f: 504, dur: 18, s: S6b }],
  7: [{ f: 525, s: S7a }, { f: 545, dur: 14, s: S7b }],
  8: [{ f: 560, s: S8a }, { f: 578, dur: 14, s: S8b }],
  9: [{ f: 596, s: S9a }, { f: 620, dur: 18, s: S9b }],
  10: [{ f: 648, s: S10a }, { f: 702, dur: 26, s: S10b }],
  11: [{ f: 742, s: S11a }, { f: 770, dur: 20, s: S11b }],
  12: [{ f: 798, s: S12a }, { f: 862, dur: 34, s: S12b }],
  13: [{ f: 912, s: S13a }, { f: 986, dur: 46, s: S13b }],
};

/** small camera kicks on the beats that land (the sit, the tail flick) */
const KICKS: [number, number][] = [[5.0, 0.35], [20.5, 0.5], [25.0, 0.4]];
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
const catEyes = (): V3 => [1.13, 0.69, 0.38];
const mouseEyes = (): V3 => [0.84, 0.30, 0.98];
const catPaws = (): V3 => [1.19, 0.13, 0.42];
const catTail = (): V3 => [1.42, 0.45, 0.34];
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: 88, cInf: 8, focus: catEyes },
  { f: 150, cInf: 7, focus: catEyes },
  { f: 290, cInf: 9, focus: catEyes },
  { f: 396, cInf: 8, focus: mouseEyes },
  { f: 480, cInf: 8, focus: catEyes },
  { f: 525, cInf: 7, focus: catPaws },
  { f: 560, cInf: 8, focus: catTail },
  { f: 596, cInf: 9, focus: catTail },
  { f: 648, cInf: 7, focus: mouseEyes },
  { f: 742, cInf: 9, focus: catEyes },
  { f: 798, cInf: 6, focus: mouseEyes },
  { f: 862, cInf: 6, focus: catEyes },
  { f: 912, cInf: 0 },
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
  { a: 0, b: 88, kit: "plant_bushLarge", pos: [4.3, 0, 2.9], s: 0.85, yaw: 0.4 },
  { a: 912, b: TOTAL, kit: "cart", pos: [3.6, 0, 2.2], s: 0.75, yaw: -0.5 },
];

// ---------------- captions (faster-whisper word timings) ----------------
export type Cue = { s: number; e: number; text: string };
export const CUES: Cue[] = [
  { s: 0.0, e: 1.24, text: "En el viñedo vivía" },
  { s: 1.24, e: 1.92, text: "un gato viejo" },
  { s: 1.92, e: 2.66, text: "que ya no podía correr." },
  { s: 3.28, e: 4.58, text: "El hambre le dio una idea." },
  { s: 5.30, e: 7.10, text: "Se sentó junto al costal," },
  { s: 7.56, e: 9.14, text: "cerró los ojos y se quedó quieto." },
  { s: 9.94, e: 11.10, text: "«Estoy dormido», pensó." },
  { s: 11.88, e: 12.30, text: "«Vendrán»." },
  { s: 13.26, e: 14.34, text: "Un ratón viejo" },
  { s: 14.34, e: 15.46, text: "asomó desde su agujero." },
  { s: 16.02, e: 16.88, text: "Miró las orejas." },
  { s: 17.50, e: 18.26, text: "Miró las patas." },
  { s: 18.76, e: 19.34, text: "Y miró la cola." },
  { s: 19.90, e: 20.82, text: "La cola se movía." },
  { s: 21.60, e: 22.64, text: "«Los gatos que duermen" },
  { s: 22.64, e: 23.96, text: "no mueven la cola», dijo." },
  { s: 24.74, e: 25.96, text: "El gato abrió un ojo." },
  { s: 26.58, e: 28.10, text: "El ratón ya volvía a su agujero." },
  { s: 28.44, e: 29.80, text: "Y el gato se quedó con hambre." },
];

export const MORAL: Cue[] = [
  { s: 30.50, e: 31.18, text: "Moraleja:" },
  { s: 31.54, e: 32.92, text: "la astucia engaña una vez;" },
  { s: 33.44, e: 35.08, text: "la experiencia, para siempre." },
];
