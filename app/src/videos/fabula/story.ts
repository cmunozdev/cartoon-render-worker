// "La zorra y las uvas" - timeline of the 38 s fable (audio/narration-ezequiel.mp3, 37.941 s).
// Every beat is timed to the narration words (asr-ezequiel.json of the stickman project; the cue table there is
// +0.20 s late relative to this mp3, so the captions here are shifted back by 0.20 s).
// Camera grammar is the bridge engine's: smootherstep glides, cuts on reframes, creeping holds, impact kicks.
export const FPS = 30;
export const TOTAL = 1139; // round(37.941 * 30): the picture is the length of the voice
export const D0 = 0; // ground plane
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- the place ----------------
/** the hero bunch: under the parra beam, 2.38 m up (the fox is 1.78 m tall, reaches ~2.13 m standing) */
export const BUNCH: V3 = [1.24, 2.46, -0.35];
export const STAND: V3 = [0.12, 0, 0.12]; // where the fox stops, left of the bunch
export const PARRA: V3 = [0, 0, -0.6];
export const PARRA_X = 2.4;
export const JUMP_X1 = 0.82;

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; fox: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 132, light: "day", fox: true }, // vineyard wide, the fox walks in
  { id: 2, a: 132, b: 190, light: "day", fox: false }, // the bunch hangs high
  { id: 3, a: 190, b: 270, light: "day", fox: true }, // "eran las mas dulces" / crouch and leap
  { id: 4, a: 270, b: 330, light: "day", fox: true }, // apex, paws graze, fall, land
  { id: 5, a: 330, b: 393, light: "day", fox: true }, // on the ground, did not reach
  { id: 6, a: 393, b: 465, light: "day", fox: true }, // second try
  { id: 7, a: 465, b: 552, light: "day", fox: true }, // third and fourth try, weaker
  { id: 8, a: 552, b: 639, light: "day", fox: true }, // collapsed, panting
  { id: 9, a: 639, b: 720, light: "day", fox: true }, // gets up, looks at the grapes
  { id: 10, a: 720, b: 846, light: "day", fox: true }, // disdain close-up
  { id: 11, a: 846, b: 948, light: "golden", fox: true }, // walks away, head high
  { id: 12, a: 948, b: TOTAL, light: "golden", fox: false }, // moral over the empty vineyard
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

// ---------------- leaps (shared with the sound build: same numbers) ----------------
export type Leap = { t0: number; up: number; down: number; h: number; x0: number; x1: number };
export const LEAPS: Leap[] = [
  { t0: 7.95, up: 0.78, down: 0.72, h: 0.66, x0: 0.12, x1: JUMP_X1 }, // apex 8.73 on "Casi", lands 9.45
  { t0: 14.18, up: 0.62, down: 0.58, h: 0.5, x0: JUMP_X1, x1: 0.8 }, // 14.80 / 15.38
  { t0: 16.32, up: 0.56, down: 0.52, h: 0.38, x0: 0.8, x1: 0.72 }, // 16.88 / 17.40
  { t0: 17.86, up: 0.5, down: 0.46, h: 0.26, x0: 0.72, x1: 0.55 }, // 18.36 / 18.82
];
/** where she is standing: before each leap and after it (the leaps move her forward, she never slides back) */
export const SPOTS = [0.12, JUMP_X1, 0.8, 0.72, 0.55];
export const spotAt = (t: number) => {
  let x = SPOTS[0];
  for (let i = 0; i < LEAPS.length; i++) if (t >= LEAPS[i].t0) x = SPOTS[i + 1];
  return x;
};
export const GRAZE = 8.98;
export const COLLAPSE = 18.82;
export const WALK_AWAY_T0 = 28.2;

/** the leap active at t (0..1 height factor, or null) */
export const anyLeap = (t: number) => {
  for (let i = 0; i < LEAPS.length; i++) {
    const L = LEAPS[i], tt = t - L.t0;
    if (tt >= 0 && tt <= L.up + L.down) {
      const f = tt <= L.up ? tt / L.up : 1 - (tt - L.up) / L.down;
      // height: a smooth rise to the apex, then a smooth fall (f is already 0 -> 1 -> 0)
      const hf = tt <= L.up ? Math.sin((Math.PI / 2) * (tt / L.up)) : Math.cos((Math.PI / 2) * ((tt - L.up) / L.down));
      return { i, t0: L.t0, up: L.up, down: L.down, h: L.h, x0: L.x0, x1: L.x1, tt, f: Math.max(0, f), hf: Math.max(0, hf) };
    }
  }
  return null;
};
/** crouch amount 0..1 before each leap (starts 0.55 s before launch, releases on launch) */
export const crouchAt = (t: number) => {
  let c = 0;
  for (const L of LEAPS) {
    const u = (t - (L.t0 - 0.55)) / 0.55;
    if (u > 0 && u <= 1) c = Math.max(c, smooth(u));
  }
  return c;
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
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 32) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });

// ---- framings ----
const S1a = (f: number) => dolly([3.6, 2.25, 7.8], [0.4, 1.7, 0.7], pushK(f, 0, 0.0012), { fov: 42, roll: 0.02 });
const S1b = (f: number) => dolly([3.0, 2.0, 6.2], [0.35, 1.7, 0.6], pushK(f, 66, 0.0015), { fov: 41, roll: -0.015 });
const S2a = (f: number) => dolly([3.15, 2.05, 2.35], BUNCH, pushK(f, 128, 0.0018), { fov: 37, roll: 0.02 });
const S2b = (f: number) => dolly([2.8, 1.9, 2.0], BUNCH, pushK(f, 158, 0.0025), { fov: 34 });
const S3a = (f: number) => dolly([3.05, 1.55, 4.05], [0.5, 1.45, 0.5], pushK(f, 186, 0.0016), { fov: 40, roll: 0.012 });
const S3b = (f: number) => dolly([3.5, 1.0, 3.6], [0.45, 1.2, 0.42], pushK(f, 214, 0.0018), { fov: 43, roll: -0.02 });
const S3c = (f: number) => dolly([4.3, 1.95, 3.95], [0.85, 1.82, 0.18], pushK(f, 248, 0.0015), { fov: 40, roll: 0.012 });
const S4a = (f: number) => dolly([4.2, 1.45, 3.85], [0.72, 1.25, 0.3], pushK(f, 266, 0.0018), { fov: 43, roll: -0.015 });
const S4b = (f: number) => dolly([3.95, 1.0, 3.6], [0.55, 1.0, 0.45], pushK(f, 290, 0.0018), { fov: 44, roll: 0.02 });
const S4c = (f: number) => dolly([3.55, 1.1, 3.25], [0.45, 1.05, 0.45], pushK(f, 308, 0.002), { fov: 42, roll: 0.02 });
const S5a = (f: number) => dolly([3.15, 0.92, 3.35], [0.4, 1.0, 0.5], pushK(f, 326, 0.0016), { fov: 42, roll: 0.018 });
const S5b = (f: number) => dolly([2.95, 1.1, 3.1], [0.42, 1.25, 0.48], pushK(f, 360, 0.0015), { fov: 40 });
const S6a = (f: number) => dolly([4.5, 1.2, 3.9], [0.55, 1.35, 0.42], pushK(f, 389, 0.0012), { fov: 46, roll: -0.012 });
const S6b = (f: number) => dolly([3.9, 0.95, 3.45], [0.5, 1.2, 0.42], pushK(f, 424, 0.0016), { fov: 44 });
const S7a = (f: number) => dolly([4.9, 1.25, 4.15], [0.55, 1.4, 0.45], pushK(f, 461, 0.0012), { fov: 46, roll: 0.012 });
const S7b = (f: number) => dolly([3.75, 1.0, 3.35], [0.45, 1.15, 0.42], pushK(f, 516, 0.0018), { fov: 42, roll: -0.015 });
const S8a = (f: number) => dolly([4.05, 2.35, 4.35], [0.45, 1.05, 0.3], pushK(f, 548, 0.0012), { fov: 46, roll: 0.015 });
const S8b = (f: number) => dolly([3.3, 1.6, 3.35], [0.4, 0.85, 0.5], pushK(f, 590, 0.0014), { fov: 43 });
const S9a = (f: number) => dolly([3.25, 1.55, 3.4], [0.42, 1.1, 0.48], pushK(f, 635, 0.0012), { fov: 43 });
const S9b = (f: number) => dolly([2.95, 1.45, 3.15], [0.45, 1.4, 0.42], pushK(f, 676, 0.0016), { fov: 39, roll: 0.012 });
const S10a = (f: number) => dolly([2.95, 1.5, 3.3], [0.45, 1.38, 0.45], pushK(f, 716, 0.0012), { fov: 40 });
const S10b = (f: number) => dolly([2.4, 1.62, 2.55], [0.55, 1.5, 0.42], pushK(f, 760, 0.0016), { fov: 35, roll: -0.012 });
const S10c = (f: number) => dolly([2.2, 1.66, 2.35], [0.62, 1.53, 0.4], pushK(f, 800, 0.002), { fov: 33 });
const S11a = (f: number) => dolly([4.2, 1.5, 4.45], [1.1, 1.2, 0.8], pushK(f, 842, 0.0012), { fov: 46, roll: 0.015 });
const S11b = (f: number) => dolly([4.4, 1.55, 4.6], [1.85, 1.3, 0.9], pushK(f, 880, 0.0012), { fov: 46, roll: -0.012 });
const S11c = (f: number) => dolly([4.7, 1.6, 4.9], [2.65, 1.35, 1.0], pushK(f, 916, 0.0015), { fov: 46 });
const S12a = (f: number) => dolly([3.5, 1.55, 6.6], [0.95, 2.05, 0.1], pushK(f, 944, 0.001), { fov: 42 });
const S12b = (f: number) => dolly([2.9, 1.7, 5.2], [1.1, 2.15, -0.1], pushK(f, 1030, 0.0012), { fov: 40, roll: 0.01 });
const S12c = (f: number) => dolly([2.4, 1.8, 4.1], [1.25, 2.3, -0.28], pushK(f, 1092, 0.0012), { fov: 38 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 66, dur: 34, s: S1b }],
  2: [{ f: 128, s: S2a }, { f: 158, dur: 26, s: S2b }],
  3: [{ f: 186, s: S3a }, { f: 214, dur: 26, s: S3b }, { f: 248, dur: 20, s: S3c }],
  4: [{ f: 270, s: S4a }, { f: 290, dur: 16, s: S4b }, { f: 308, dur: 16, s: S4c }],
  5: [{ f: 326, s: S5a }, { f: 360, dur: 26, s: S5b }],
  6: [{ f: 389, s: S6a }, { f: 424, dur: 30, s: S6b }],
  7: [{ f: 461, s: S7a }, { f: 516, cut: true, s: S7b }],
  8: [{ f: 548, s: S8a }, { f: 590, dur: 34, s: S8b }],
  9: [{ f: 635, s: S9a }, { f: 676, dur: 26, s: S9b }],
  10: [{ f: 716, s: S10a }, { f: 760, cut: true, s: S10b }, { f: 800, dur: 24, s: S10c }],
  11: [{ f: 842, s: S11a }, { f: 880, dur: 30, s: S11b }, { f: 916, dur: 28, s: S11c }],
  12: [{ f: 944, s: S12a }, { f: 1030, dur: 56, s: S12b }, { f: 1092, dur: 40, s: S12c }],
};

const KICKS: [number, number][] = [[9.45, 1.1], [15.38, 0.8], [17.4, 0.7], [18.82, 1.0]];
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
const foxEyes = (): V3 => [0.55, 1.5, 0.45];
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: 132, cInf: 14, focus: () => BUNCH },
  { f: 186, cInf: 9, focus: foxEyes },
  { f: 266, cInf: 10, focus: foxEyes },
  { f: 286, dur: 18, cInf: 12, focus: () => [0.95, 2.05, 0.25] },
  { f: 326, cInf: 8, focus: foxEyes },
  { f: 389, cInf: 0 },
  { f: 424, cInf: 6, focus: foxEyes },
  { f: 461, cInf: 0 },
  { f: 516, cInf: 7, focus: foxEyes },
  { f: 548, cInf: 8, focus: () => [0.42, 0.8, 0.5] },
  { f: 635, cInf: 8, focus: foxEyes },
  { f: 716, cInf: 10, focus: foxEyes },
  { f: 760, cInf: 13, focus: () => [0.65, 1.52, 0.45] },
  { f: 842, cInf: 6, focus: () => [1.2, 1.25, 0.75] },
  { f: 944, cInf: 0 },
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
  { a: 0, b: 132, kit: "plant_bushLarge", pos: [3.9, 0, 4.0], s: 1.15, yaw: 0.4 },
  { a: 846, b: 948, kit: "cart", pos: [4.6, 0, 2.2], s: 0.9, yaw: -0.5 },
];

// ---------------- captions (cues shifted -0.20 s to the mp3) ----------------
export type Cue = { s: number; e: number; text: string };
const RAW: [number, number, string][] = [
  [0.2, 1.42, "En un viñedo al sol,"],
  [1.68, 3.0, "una zorra vio un racimo"],
  [3.02, 4.06, "colgando muy alto."],
  [4.7, 6.04, "Eran las más dulces."],
  [6.52, 8.46, "Tomó impulso y saltó."],
  [9.1, 9.5, "¡Casi!"],
  [9.52, 11.62, "Sus patas rozaron el racimo,"],
  [11.7, 12.82, "pero no lo alcanzaron."],
  [13.42, 14.82, "Lo intentó otra vez,"],
  [15.2, 15.96, "con más fuerza."],
  [16.52, 18.0, "Y otra. Y otra."],
  [18.68, 19.76, "Hasta que cayó rendida,"],
  [19.78, 21.16, "jadeando bajo la parra."],
  [21.6, 23.28, "Entonces, mirando las uvas,"],
  [23.68, 24.72, "dijo con desdén:"],
  [25.92, 27.06, "Están verdes,"],
  [27.18, 27.92, "no valen la pena."],
  [28.52, 29.5, "Y se marchó"],
  [29.52, 30.64, "con la cabeza bien alta."],
];
export const CUES: Cue[] = RAW.map(([s, e, text]) => ({ s: Math.max(0, s - 0.2), e: e - 0.2, text }));
export const MORAL: Cue[] = [
  { s: 31.66, e: 32.3, text: "Moraleja:" },
  { s: 33.2, e: 34.84, text: "si no puedes alcanzarlo," },
  { s: 35.58, e: 36.42, text: "es fácil decir" },
  { s: 36.44, e: 37.38, text: "que no lo querías." },
];
