// "La zorra y el cuervo" - timeline of the 38 s fable (audio/narration.mp3, 38.127 s, Ezequiel).
// Every beat sits on the word timings from faster-whisper (audio/alignment.json): cues are the spoken
// lines, cuts land between them. Camera grammar is the engine's: smootherstep glides, cuts on reframes,
// creeping holds, impact kicks.
export const FPS = 30;
export const TOTAL = 1144; // round(38.127 * 30): the picture is the length of the voice
export const D0 = 0; // ground plane
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- the place ----------------
/** top of the pergola's cross beam: the crow's feet stand here (beam y = 3.46 at x = 1.55) */
export const PERCH: V3 = [1.55, 3.46, 0.80];
/** the fox waits under the pergola, left of the beam */
export const STAND: V3 = [0.78, 0, 0.72];
/** the grapes hanging off the pergola (kept as set dressing, no longer the subject) */
export const BUNCH: V3 = [1.24, 2.46, -0.45];
/** the cheese: in the beak until the drop, then falling to the fox's paws at CATCH_T */
export const CHEESE_BEAK: V3 = [1.03, 4.28, 0.84];
export const CHEESE_DROP_T0 = 21.95; // "El queso cayó."
export const CATCH_T = 23.3; // the fox's paws close on it, at the top of his jump
export const CHEESE_CATCH: V3 = [0.8, 2.32, 0.74];
export const SING_T0 = 20.1; // the beak opens ("Abrió el pico para cantar")
export const LEAP_T0 = 22.1; // the fox crouches and jumps
export const LEAP_UP = 1.15;
export const LEAP_DOWN = 1.1;
export const LEAP_H = 0.95;
export const WALK_IN = 3.6;
export const WALK_OUT_T0 = 27.5;

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; fox: boolean; crow: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 108, light: "day", fox: true, crow: true },     // wide: the fox walks in under the pergola
  { id: 2, a: 108, b: 212, light: "day", fox: true, crow: false },  // the fox looks up at the cheese
  { id: 3, a: 212, b: 336, light: "day", fox: true, crow: false },  // "buenos días, señor cuervo"
  { id: 4, a: 336, b: 450, light: "day", fox: false, crow: true },  // the crow puffs his chest
  { id: 5, a: 450, b: 576, light: "day", fox: true, crow: false },  // "dicen que tu canto..."
  { id: 6, a: 576, b: 645, light: "day", fox: true, crow: true },   // the crow opens his beak to sing
  { id: 7, a: 645, b: 702, light: "day", fox: false, crow: true },  // the cheese falls
  { id: 8, a: 702, b: 768, light: "day", fox: true, crow: false },  // the fox catches it in the air
  { id: 9, a: 768, b: 900, light: "day", fox: true, crow: false },  // "gracias por el queso"
  { id: 10, a: 900, b: 972, light: "day", fox: false, crow: true }, // the crow, empty beak
  { id: 11, a: 972, b: TOTAL, light: "golden", fox: false, crow: false }, // moral over the empty pergola
];
export const XFADE: Record<number, number> = { 11: 12 };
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
const S1a = (f: number) => dolly([4.4, 1.7, 8.3], [0.55, 2.45, 0.7], pushK(f, 0, 0.0012), { fov: 46, roll: 0.015 });
const S1b = (f: number) => dolly([3.9, 1.8, 7.4], [0.6, 2.55, 0.7], pushK(f, 58, 0.0015), { fov: 45, roll: -0.012 });
const S2a = (f: number) => dolly([2.65, 0.85, 3.25], [0.95, 2.05, 0.7], pushK(f, 104, 0.0014), { fov: 43, roll: 0.014 });
const S2b = (f: number) => dolly([2.35, 1.0, 2.85], [0.95, 1.95, 0.68], pushK(f, 168, 0.0018), { fov: 39 });
const S3a = (f: number) => dolly([2.35, 1.15, 2.95], [0.92, 1.72, 0.66], pushK(f, 208, 0.0015), { fov: 40, roll: -0.014 });
const S3b = (f: number) => dolly([2.45, 1.35, 2.95], [0.96, 1.58, 0.64], pushK(f, 268, 0.0018), { fov: 37, roll: 0.012 });
const S4a = (f: number) => dolly([2.85, 3.25, 3.4], [1.42, 3.85, 0.78], pushK(f, 336, 0.0014), { fov: 41, roll: 0.014 });
const S4b = (f: number) => dolly([2.55, 3.3, 2.85], [1.42, 3.82, 0.78], pushK(f, 396, 0.002), { fov: 35, roll: -0.012 });
const S5a = (f: number) => dolly([2.45, 1.2, 3.05], [0.95, 1.72, 0.66], pushK(f, 452, 0.0014), { fov: 41, roll: 0.012 });
const S5b = (f: number) => dolly([2.45, 1.42, 2.95], [1.0, 1.7, 0.65], pushK(f, 512, 0.0018), { fov: 37, roll: -0.012 });
const S6a = (f: number) => dolly([2.65, 3.3, 3.1], [1.42, 3.9, 0.8], pushK(f, 576, 0.0018), { fov: 37, roll: 0.012 });
const S7a = (f: number) => dolly([3.2, 3.2, 4.2], [1.15, 3.35, 0.85], pushK(f, 645, 0.0015), { fov: 50, roll: -0.014 });
const S7b = (f: number) => dolly([3.15, 2.85, 4.0], [1.05, 2.95, 0.85], pushK(f, 672, 0.0025), { fov: 52 });
const S8a = (f: number) => dolly([3.2, 0.8, 4.0], [0.9, 1.65, 0.72], pushK(f, 702, 0.0012), { fov: 44, roll: 0.014 });
const S8b = (f: number) => dolly([2.9, 0.95, 3.6], [0.9, 1.5, 0.72], pushK(f, 736, 0.0018), { fov: 42 });
const S9a = (f: number) => dolly([2.8, 1.25, 3.4], [0.95, 1.3, 0.68], pushK(f, 768, 0.0012), { fov: 40, roll: 0.012 });
const S9b = (f: number) => dolly([2.5, 1.45, 3.0], [0.95, 1.4, 0.66], pushK(f, 826, 0.0016), { fov: 35, roll: -0.01 });
const S10a = (f: number) => dolly([2.7, 3.25, 3.2], [1.42, 3.8, 0.78], pushK(f, 900, 0.0014), { fov: 37, roll: 0.012 });
const S10b = (f: number) => dolly([2.4, 3.3, 2.75], [1.42, 3.78, 0.8], pushK(f, 938, 0.002), { fov: 33 });
const S11a = (f: number) => dolly([3.4, 2.1, 6.2], [1.15, 2.95, 0.35], pushK(f, 972, 0.001), { fov: 45, roll: 0.01 });
const S11b = (f: number) => dolly([2.9, 2.3, 5.2], [1.2, 3.05, 0.3], pushK(f, 1040, 0.0012), { fov: 42, roll: -0.008 });
const S11c = (f: number) => dolly([2.5, 2.4, 4.3], [1.25, 3.1, 0.28], pushK(f, 1100, 0.0012), { fov: 40 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 58, dur: 30, s: S1b }],
  2: [{ f: 108, s: S2a }, { f: 168, dur: 26, s: S2b }],
  3: [{ f: 212, s: S3a }, { f: 268, dur: 26, s: S3b }],
  4: [{ f: 336, s: S4a }, { f: 396, dur: 30, s: S4b }],
  5: [{ f: 452, s: S5a }, { f: 512, dur: 28, s: S5b }],
  6: [{ f: 576, s: S6a }],
  7: [{ f: 645, s: S7a }, { f: 672, dur: 20, s: S7b }],
  8: [{ f: 702, s: S8a }, { f: 736, dur: 26, s: S8b }],
  9: [{ f: 768, s: S9a }, { f: 826, dur: 30, s: S9b }],
  10: [{ f: 900, s: S10a }, { f: 938, dur: 26, s: S10b }],
  11: [{ f: 972, s: S11a }, { f: 1040, dur: 50, s: S11b }, { f: 1100, dur: 40, s: S11c }],
};

const KICKS: [number, number][] = [[24.35, 1.0], [25.35, 0.8], [23.25, 0.5]];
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
const foxEyes = (): V3 => [0.95, 1.55, 0.68];
const crowEyes = (): V3 => [1.35, 3.95, 0.82];
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: 108, cInf: 9, focus: foxEyes },
  { f: 212, cInf: 10, focus: foxEyes },
  { f: 336, cInf: 12, focus: crowEyes },
  { f: 450, cInf: 10, focus: foxEyes },
  { f: 576, cInf: 11, focus: crowEyes },
  { f: 645, cInf: 12, focus: () => [1.15, 3.9, 0.8] },
  { f: 690, cInf: 14, focus: () => [1.05, 2.6, 0.72] },
  { f: 702, cInf: 8, focus: foxEyes },
  { f: 768, cInf: 10, focus: () => [0.92, 1.3, 0.65] },
  { f: 900, cInf: 12, focus: crowEyes },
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
  { a: 0, b: 108, kit: "plant_bushLarge", pos: [4.1, 0, 3.6], s: 1.1, yaw: 0.4 },
  { a: 972, b: TOTAL, kit: "cart", pos: [4.4, 0, 2.4], s: 0.9, yaw: -0.5 },
];

// ---------------- captions (word times from audio/alignment.json) ----------------
export type Cue = { s: number; e: number; text: string };
export const CUES: Cue[] = [
  { s: 0.0, e: 1.68, text: "En lo alto de una parra," },
  { s: 1.72, e: 3.94, text: "un cuervo encontró un trozo de queso." },
  { s: 4.56, e: 6.0, text: "Abajo, una zorra" },
  { s: 6.04, e: 7.16, text: "lo miraba con hambre." },
  { s: 7.96, e: 9.72, text: "—Buenos días, señor cuervo." },
  { s: 9.98, e: 11.3, text: "—¡Qué plumas tan brillantes!" },
  { s: 12.3, e: 14.18, text: "El cuervo estiró el pecho," },
  { s: 14.22, e: 14.96, text: "orgulloso." },
  { s: 15.74, e: 17.9, text: "—Dicen que tu canto es el más hermoso del valle." },
  { s: 19.14, e: 21.2, text: "Abrió el pico para cantar." },
  { s: 21.82, e: 23.12, text: "El queso cayó." },
  { s: 23.5, e: 25.24, text: "La zorra lo atrapó en el aire." },
  { s: 26.08, e: 27.4, text: "—Gracias por el queso." },
  { s: 27.46, e: 30.0, text: "El cuervo se quedó sin queso y sin canción." },
];
export const MORAL: Cue[] = [
  { s: 31.5, e: 32.4, text: "Moraleja:" },
  { s: 33.28, e: 34.3, text: "cuando el elogio" },
  { s: 34.34, e: 35.2, text: "es demasiado dulce," },
  { s: 35.6, e: 37.5, text: "pregunta qué te quieren quitar." },
];
