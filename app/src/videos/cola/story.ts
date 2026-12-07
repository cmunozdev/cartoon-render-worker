// "La zorra sin cola" — timeline of the 38.08 s fable (audio/narration.mp3, Ezequiel, 38.080726 s).
// Cue times come from the delivered mp3: the TTS engine's own word timings (audio/el_words.json), checked
// against faster-whisper (audio/alignment.json) — every caption boundary agrees within 0.15 s.
// Camera grammar is the bridge engine's: smootherstep glides, cuts on reframes, creeping holds, impact kicks.
export const FPS = 30;
export const TOTAL = 1142; // round(38.080726 * 30): the picture is the length of the voice
export const D0 = 0; // ground plane
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- the place ----------------
/** the snare: a wire loop on a peg, right in her path along the row */
export const SNARE: V3 = [0.15, 0, 0.35];
export const HERO_FROM = -0.95;
export const WALK_TO = 0.55;      // where the wire catches her
export const JERK_TO = 0.98;      // pulled back onto her haunches
export const FREE_AT = 1.42;      // she tears loose and stumbles forward
export const HIDE: V3 = [0.28, 0, 0.86];
export const TALK: V3 = [0.55, 0, 0.58];   // where she turns on them
export const OLD_STOP: V3 = [1.30, 0, -0.10];
export const WALKERS_Z = -0.10;
export const WALK_IN = [2.55, 0.10] as const;  // the old vixen and her companion, x from -> to
export const WALKERS_T = [10.95, 14.40] as const;
/** the hero bunch over the pergola (set dressing, world.ts) */
export const BUNCH: V3 = [1.24, 2.46, -0.35];

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; hero: boolean; old: boolean; walker: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 42, light: "day", hero: true, old: false, walker: false },     // the vineyard; she trots in
  { id: 2, a: 42, b: 92, light: "day", hero: true, old: false, walker: false },     // the wire snaps shut
  { id: 3, a: 92, b: 140, light: "day", hero: true, old: false, walker: false },    // she bites at the wire
  { id: 4, a: 140, b: 212, light: "day", hero: true, old: false, walker: false },   // free, and lighter by a tail
  { id: 5, a: 212, b: 330, light: "day", hero: true, old: false, walker: false },   // she hides between the vines
  { id: 6, a: 330, b: 432, light: "day", hero: true, old: true, walker: true },     // the others stroll past
  { id: 7, a: 432, b: 470, light: "day", hero: true, old: false, walker: false },   // the idea
  { id: 8, a: 470, b: 592, light: "day", hero: true, old: true, walker: false },    // "hermanas, sin cola se corre mejor"
  { id: 9, a: 592, b: 645, light: "day", hero: true, old: true, walker: false },    // the old vixen stops
  { id: 10, a: 645, b: 710, light: "day", hero: false, old: true, walker: false },  // she looks her over, slowly
  { id: 11, a: 710, b: 810, light: "day", hero: false, old: true, walker: false },  // "tu consejo no es para nosotras"
  { id: 12, a: 810, b: 900, light: "day", hero: true, old: false, walker: false },  // "para que nadie note lo que perdiste"
  { id: 13, a: 900, b: 1000, light: "golden", hero: true, old: true, walker: false }, // they leave with their tails high
  { id: 14, a: 1000, b: TOTAL, light: "golden", hero: false, old: false, walker: false }, // the moral over the empty row
];
export const XFADE: Record<number, number> = { 13: 8, 14: 12 };
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- the beats (cast.ts and the score follow the same numbers) ----------------
export const SNAP = 1.52;         // the wire goes taut
export const BITE_T = [3.10, 4.70] as const;
export const FREE_T = 4.68;       // she wrenches free, tail and all
export const HIDE_T = [7.10, 10.90] as const;
export const IDEA_T = 14.40;
export const STEP_OUT_T = [15.60, 16.60] as const;
export const OLD_STOP_T = 21.60;
export const LEAVE_T = 29.90;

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
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });

// ---- framings ----
const S1a = (f: number) => dolly([2.60, 1.40, 6.20], [0.05, 1.10, 0.35], pushK(f, 0, 0.0012), { fov: 44, roll: 0.02 })
const S1b = (f: number) => dolly([2.30, 1.30, 5.20], [0.20, 1.10, 0.34], pushK(f, 24, 0.0018), { fov: 42, roll: -0.012 })
const S2a = (f: number) => dolly([2.55, 1.05, 4.35], [0.30, 1.05, 0.32], pushK(f, 42, 0.0016, 0.006), { fov: 42, roll: 0.015 })
const S2b = (f: number) => dolly([2.40, 0.95, 3.75], [0.34, 1.05, 0.32], pushK(f, 68, 0.0020), { fov: 40, roll: -0.02 })
const S3a = (f: number) => dolly([2.20, 1.05, 3.20], [0.42, 1.05, 0.30], pushK(f, 92, 0.0014), { fov: 40, roll: 0.012 })
const S3b = (f: number) => dolly([2.05, 1.00, 2.95], [0.46, 1.02, 0.30], pushK(f, 116, 0.0018), { fov: 38, roll: -0.012 })
const S4a = (f: number) => dolly([2.75, 1.05, 4.05], [0.60, 0.95, 0.36], pushK(f, 140, 0.0010), { fov: 44, roll: 0.015 })
const S4i = (f: number) => dolly([1.55, 0.66, 2.55], [0.16, 0.26, 0.46], pushK(f, 168, 0.0010), { fov: 40, roll: -0.008 })
const S4b = (f: number) => dolly([2.25, 1.12, 3.05], [0.92, 1.10, 0.36], pushK(f, 186, 0.0014), { fov: 40 })
const S4c = (f: number) => dolly([2.55, 1.22, 3.55], [0.88, 1.18, 0.36], pushK(f, 196, 0.0014), { fov: 38, roll: -0.012 })
const S5a = (f: number) => dolly([2.35, 1.30, 4.60], [0.40, 1.00, 0.76], pushK(f, 212, 0.0012), { fov: 44, roll: 0.014 })
const S5b = (f: number) => dolly([2.10, 1.15, 3.70], [0.32, 0.98, 0.84], pushK(f, 268, 0.0014), { fov: 42 })
const S6a = (f: number) => dolly([2.95, 1.30, 5.20], [1.95, 1.15, 0.20], pushK(f, 330, 0.0010), { fov: 46, roll: 0.014 })
const S6b = (f: number) => dolly([2.85, 1.25, 4.90], [0.85, 1.15, 0.30], pushK(f, 372, 0.0012), { fov: 46 })
const S7a = (f: number) => dolly([1.95, 1.48, 2.75], [0.30, 1.38, 0.84], pushK(f, 432, 0.0014), { fov: 36, roll: -0.01 })
const S7b = (f: number) => dolly([1.80, 1.50, 2.50], [0.34, 1.40, 0.84], pushK(f, 456, 0.0020), { fov: 34 })
const S8a = (f: number) => dolly([2.55, 1.20, 4.20], [0.90, 1.10, 0.28], pushK(f, 470, 0.0012), { fov: 44, roll: 0.014 })
const S8b = (f: number) => dolly([2.40, 1.15, 3.70], [0.88, 1.12, 0.28], pushK(f, 528, 0.0016), { fov: 42, roll: -0.01 })
const S9a = (f: number) => dolly([2.35, 1.18, 3.45], [1.10, 1.15, 0.10], pushK(f, 592, 0.0012), { fov: 40 })
const S9b = (f: number) => dolly([2.20, 1.25, 3.10], [1.25, 1.18, 0.05], pushK(f, 626, 0.0016), { fov: 38 })
const S10a = (f: number) => dolly([2.20, 1.45, 2.45], [1.30, 1.40, 0.02], pushK(f, 645, 0.0012), { fov: 35, roll: 0.01 })
const S10b = (f: number) => dolly([2.02, 1.50, 2.18], [1.32, 1.42, 0.02], pushK(f, 676, 0.0018), { fov: 33 })
const S11a = (f: number) => dolly([2.40, 1.40, 3.00], [1.28, 1.32, 0.02], pushK(f, 710, 0.0012), { fov: 38, roll: -0.012 })
const S11b = (f: number) => dolly([2.18, 1.38, 2.65], [1.28, 1.34, 0.02], pushK(f, 764, 0.0016), { fov: 35 })
const S12a = (f: number) => dolly([1.75, 1.45, 2.60], [0.58, 1.32, 0.58], pushK(f, 810, 0.0012), { fov: 35, roll: 0.012 })
const S12b = (f: number) => dolly([1.58, 1.42, 2.35], [0.56, 1.28, 0.60], pushK(f, 856, 0.0018), { fov: 33, roll: -0.01 })
const S13a = (f: number) => dolly([2.80, 1.30, 4.50], [0.90, 1.10, 0.30], pushK(f, 900, 0.0010), { fov: 45, roll: 0.014 })
const S13b = (f: number) => dolly([3.00, 1.34, 4.80], [0.50, 1.05, 0.35], pushK(f, 954, 0.0012), { fov: 45 })
const S14a = (f: number) => dolly([3.30, 1.50, 6.10], [0.85, 1.95, -0.20], pushK(f, 1000, 0.0010), { fov: 43 })
const S14b = (f: number) => dolly([3.00, 1.58, 5.40], [0.88, 2.10, -0.28], pushK(f, 1072, 0.0012), { fov: 41, roll: 0.01 })

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 24, dur: 18, s: S1b }],
  2: [{ f: 42, s: S2a }, { f: 68, dur: 22, s: S2b }],
  3: [{ f: 92, s: S3a }, { f: 116, dur: 22, s: S3b }],
  4: [{ f: 140, s: S4a }, { f: 168, cut: true, s: S4i }, { f: 186, cut: true, s: S4b }, { f: 196, dur: 16, s: S4c }],
  5: [{ f: 212, s: S5a }, { f: 268, dur: 34, s: S5b }],
  6: [{ f: 330, s: S6a }, { f: 372, dur: 40, s: S6b }],
  7: [{ f: 432, s: S7a }, { f: 456, dur: 14, s: S7b }],
  8: [{ f: 470, s: S8a }, { f: 528, dur: 40, s: S8b }],
  9: [{ f: 592, s: S9a }, { f: 626, dur: 18, s: S9b }],
  10: [{ f: 645, s: S10a }, { f: 676, dur: 26, s: S10b }],
  11: [{ f: 710, s: S11a }, { f: 764, dur: 30, s: S11b }],
  12: [{ f: 810, s: S12a }, { f: 856, dur: 26, s: S12b }],
  13: [{ f: 900, s: S13a }, { f: 954, dur: 34, s: S13b }],
  14: [{ f: 1000, s: S14a }, { f: 1072, dur: 46, s: S14b }],
};

const KICKS: [number, number][] = [[SNAP, 1.2], [FREE_T + 0.20, 0.9], [STEP_OUT_T[0] + 0.9, 0.4]];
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
const heroEyes = (): V3 => [0.55, 1.45, 0.35];
const oldEyes = (): V3 => [1.32, 1.45, 0.02];
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: 42, cInf: 6, focus: heroEyes },
  { f: 92, cInf: 12, focus: () => [0.30, 0.95, 0.34] },
  { f: 140, cInf: 9, focus: heroEyes },
  { f: 212, cInf: 0 },
  { f: 268, cInf: 8, focus: () => [0.32, 1.15, 0.84] },
  { f: 330, cInf: 0 },
  { f: 372, cInf: 5, focus: () => [0.90, 1.25, 0.05] },
  { f: 432, cInf: 10, focus: () => [0.40, 1.45, 0.84] },
  { f: 470, cInf: 0 },
  { f: 528, cInf: 7, focus: heroEyes },
  { f: 592, cInf: 8, focus: oldEyes },
  { f: 645, cInf: 14, focus: oldEyes },
  { f: 710, cInf: 11, focus: () => [1.30, 1.34, 0.02] },
  { f: 810, cInf: 12, focus: () => [0.62, 1.34, 0.58] },
  { f: 900, cInf: 0 },
  { f: 1000, cInf: 0 },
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
  { a: 0, b: 212, kit: "plant_bushLarge", pos: [2.95, 0, 2.55], s: 1.05, yaw: 0.5 },
  { a: 212, b: 470, kit: "plant_bushDetailed", pos: [2.60, 0, 2.35], s: 1.15, yaw: -0.4 },
  { a: 900, b: 1010, kit: "cart", pos: [3.10, 0, 3.10], s: 0.85, yaw: -0.5 },
];

// ---------------- captions (engine word starts) ----------------
export type Cue = { s: number; e: number; text: string };
const RAW: [number, number, string][] = [
  [0.0, 2.98, "En el viñedo, una zorra cayó en un cepo."],
  [3.16, 6.99, "Se soltó a mordidas y dejó su cola en los alambres."],
  [7.56, 10.90, "Avergonzada, se escondió entre las parras."],
  [11.47, 14.47, "Vio pasar a las otras zorras y tuvo una idea."],
  [15.03, 18.30, "«Hermanas, sin cola se corre mejor."],
  [18.50, 19.80, "Córtenselas»."],
  [20.56, 23.20, "Una zorra vieja se detuvo y la miró."],
  [23.49, 26.87, "«Tu consejo no es para nosotras», dijo."],
  [27.00, 29.80, "«Es para que nadie note lo que perdiste»."],
  [30.57, 33.24, "Y se marchó con la cola bien alta."],
];
export const CUES: Cue[] = RAW.map(([s, e, text]) => ({ s: s, e: e, text: text }));
export const MORAL: Cue[] = [
  { s: 33.70, e: 34.79, text: "Moraleja:" },
  { s: 35.02, e: 35.87, text: "el que perdió algo" },
  { s: 36.23, e: 36.82, text: "no siempre busca" },
  { s: 37.26, e: 38.08, text: "tu bien." },
];
