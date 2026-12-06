// "El ratón que quiso ser gato" — timeline of the 38.93 s original fable.
// Voice: audio/narration.mp3, 38.916644 s (ElevenLabs, Ezequiel, eleven_multilingual_v2).
// Cue times come from the delivered mp3: faster-whisper word starts (audio/alignment.json), checked
// against the TTS engine's own word timings (audio/el_words.json); every caption boundary agrees
// within 0.15 s, and the one-letter words take the engine's start.
export const FPS = 30;
export const TOTAL = 1168; // round(38.916644 * 30): the picture is the length of the voice
export const D0 = 0; // ground plane
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- the place ----------------
/** where the cat stops, in the middle of his own vineyard */
export const CAT: V3 = [1.20, 0, 0.34];
export const CAT_FROM = 2.60; // he walks in from the right along the row
export const WALK = [0.10, 2.55] as const;
/** the mouse, and the mouth of his burrow */
export const MOUSE: V3 = [0.80, 0, 0.94];
export const BURROW: V3 = [0.62, 0.015, 1.10];
export const RISE = [0.14, 1.30] as const;   // head comes up out of the hole
export const STRUT = [0.62, 0, 0.94] as const; // where the promenade starts
export const STRUT_T = [14.95, 19.30] as const;
export const CROUCH_T = [22.90, 27.70] as const;
/** the leap: from his mark to a hand's width short of the mouse */
export const LEAP_T = [27.85, 29.02] as const;
export const LEAP_FROM: V3 = [1.18, 0, 0.36];
export const LEAP_TO: V3 = [0.99, 0, 0.74];
export const LEAP_H = 0.62; // apex, metres
export const RUN_IN = [29.45, 30.95] as const; // the mouse bolts into the hole
export const DUST_T = 29.02;                   // the cat lands
/** the hero bunch over the pergola (set dressing, world.ts) */
export const BUNCH: V3 = [1.24, 2.46, -0.35];

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; cat: boolean; mouse: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 88, light: "day", cat: true, mouse: true },      // the vineyard; the mouse surfaces, the cat strolls in
  { id: 2, a: 88, b: 150, light: "day", cat: true, mouse: false },   // "cada tarde lo espiaba": the cat's face
  { id: 3, a: 150, b: 228, light: "day", cat: true, mouse: false },  // "cómo movía la cola": the tail
  { id: 4, a: 228, b: 300, light: "day", cat: false, mouse: true },  // the mouse, all eyes, watching him
  { id: 5, a: 300, b: 372, light: "day", cat: true, mouse: false },  // "«si yo fuera gato»": the cat, amused
  { id: 6, a: 372, b: 450, light: "day", cat: false, mouse: true },  // "«nadie se atrevería conmigo»": the mouse, chin up
  { id: 7, a: 450, b: 540, light: "day", cat: false, mouse: true },  // the promenade: "se puso bigotes largos"
  { id: 8, a: 540, b: 624, light: "day", cat: false, mouse: true },  // "y levantó la cola"
  { id: 9, a: 624, b: 690, light: "day", cat: false, mouse: true },  // "se sintió el rey del viñedo"
  { id: 10, a: 690, b: 780, light: "day", cat: true, mouse: false }, // "los gatos no imitan": the crouch in the grass
  { id: 11, a: 780, b: 882, light: "day", cat: true, mouse: true },  // both: "cazan", and the leap
  { id: 12, a: 882, b: 960, light: "day", cat: true, mouse: true },  // the dash into the hole, the puff
  { id: 13, a: 960, b: 1056, light: "day", cat: true, mouse: false },// the cat alone with his mouth full of dirt
  { id: 14, a: 1056, b: TOTAL, light: "golden", cat: false, mouse: false }, // the moral over the empty row
];
export const XFADE: Record<number, number> = { 14: 12 };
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
// 1: the wide row (cat walking in, mouse surfacing at the hole, near left of frame)
const S1a = (f: number) => dolly([2.70, 1.05, 5.35], [1.28, 0.55, 0.50], pushK(f, 0, 0.0014), { fov: 46, roll: 0.012 });
const S1b = (f: number) => dolly([2.48, 1.00, 4.85], [1.26, 0.55, 0.46], pushK(f, 44, 0.0018), { fov: 44, roll: -0.01 });
// 2: the cat's face
const S2a = (f: number) => dolly([1.55, 0.86, 1.72], [1.14, 0.72, 0.36], pushK(f, 88, 0.0018), { fov: 35, roll: 0.014 });
const S2b = (f: number) => dolly([1.42, 0.84, 1.55], [1.16, 0.72, 0.36], pushK(f, 122, 0.0024), { fov: 32 });
// 3: the whole cat, tail first
const S3a = (f: number) => dolly([2.62, 0.62, 2.35], [1.28, 0.50, 0.34], pushK(f, 150, 0.0018), { fov: 42, roll: 0.012 });
const S3b = (f: number) => dolly([2.46, 0.58, 2.10], [1.30, 0.50, 0.34], pushK(f, 196, 0.0022), { fov: 39 });
// 4: the mouse at his hole, watching
const S4a = (f: number) => dolly([1.45, 0.48, 2.55], [0.86, 0.26, 0.93], pushK(f, 228, 0.0018), { fov: 36, roll: -0.014 });
const S4b = (f: number) => dolly([1.32, 0.44, 2.25], [0.87, 0.27, 0.93], pushK(f, 268, 0.0022), { fov: 33 });
// 5: the cat, amused
const S5a = (f: number) => dolly([2.00, 0.90, 1.55], [1.18, 0.69, 0.36], pushK(f, 300, 0.0018), { fov: 34, roll: -0.012 });
const S5b = (f: number) => dolly([1.88, 0.89, 1.44], [1.18, 0.70, 0.36], pushK(f, 336, 0.0024), { fov: 31 });
// 6: the mouse, chin up
const S6a = (f: number) => dolly([1.28, 0.42, 2.10], [0.82, 0.27, 0.98], pushK(f, 372, 0.0016), { fov: 32, roll: 0.012 });
const S6b = (f: number) => dolly([1.18, 0.40, 1.98], [0.84, 0.28, 0.97], pushK(f, 410, 0.0022), { fov: 29 });
// 7: the promenade
const S7a = (f: number) => dolly([1.14, 0.34, 1.86], [0.80, 0.24, 0.94], pushK(f, 450, 0.0014), { fov: 36, roll: -0.01 });
const S7b = (f: number) => dolly([1.08, 0.32, 1.74], [0.84, 0.25, 0.94], pushK(f, 496, 0.0016), { fov: 33 });
// 8: the tail goes up
const S8a = (f: number) => dolly([1.15, 0.30, 1.80], [0.94, 0.30, 0.94], pushK(f, 540, 0.0016), { fov: 42, roll: 0.012 });
const S8b = (f: number) => dolly([1.05, 0.28, 1.66], [0.94, 0.31, 0.94], pushK(f, 582, 0.0020), { fov: 39 });
// 9: the king of the vineyard, from below
const S9a = (f: number) => dolly([1.05, 0.20, 1.55], [0.93, 0.30, 0.94], pushK(f, 624, 0.0016), { fov: 44, roll: -0.016 });
const S9b = (f: number) => dolly([0.98, 0.17, 1.40], [0.93, 0.31, 0.94], pushK(f, 656, 0.0020), { fov: 41 });
// 10: the cat folds into the grass
const S10a = (f: number) => dolly([2.12, 0.52, 1.78], [1.14, 0.52, 0.36], pushK(f, 690, 0.0016), { fov: 42, roll: 0.014 });
const S10b = (f: number) => dolly([1.98, 0.50, 1.62], [1.14, 0.52, 0.36], pushK(f, 736, 0.0022), { fov: 39 });
// 11: both of them, and the leap
const S11a = (f: number) => dolly([2.36, 0.56, 3.50], [1.02, 0.52, 0.62], pushK(f, 780, 0.0012), { fov: 47, roll: 0.008 });
const S11b = (f: number) => dolly([2.16, 0.50, 3.10], [1.02, 0.46, 0.66], pushK(f, 826, 0.0014), { fov: 44 });
// 12: the dash into the hole
const S12a = (f: number) => dolly([1.72, 0.62, 3.02], [0.84, 0.34, 0.98], pushK(f, 882, 0.0018), { fov: 48, roll: -0.012 });
const S12b = (f: number) => dolly([1.55, 0.55, 2.65], [0.84, 0.32, 0.98], pushK(f, 918, 0.0022), { fov: 44 });
// 13: the cat, alone, dirt on his face
const S13a = (f: number) => dolly([1.90, 0.66, 2.65], [1.02, 0.55, 0.74], pushK(f, 960, 0.0014), { fov: 40, roll: 0.01 });
const S13b = (f: number) => dolly([1.78, 0.62, 2.45], [1.02, 0.55, 0.74], pushK(f, 1002, 0.0018), { fov: 37 });
// 14: the moral, over the empty row
const S14a = (f: number) => dolly([2.75, 1.05, 4.90], [1.45, 0.90, 0.20], pushK(f, 1056, 0.0011), { fov: 44, roll: 0.008 });
const S14b = (f: number) => dolly([2.55, 1.02, 4.40], [1.42, 0.95, 0.10], pushK(f, 1122, 0.0014), { fov: 42 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 44, dur: 26, s: S1b }],
  2: [{ f: 88, s: S2a }, { f: 122, dur: 22, s: S2b }],
  3: [{ f: 150, s: S3a }, { f: 196, dur: 26, s: S3b }],
  4: [{ f: 228, s: S4a }, { f: 268, dur: 24, s: S4b }],
  5: [{ f: 300, s: S5a }, { f: 336, dur: 24, s: S5b }],
  6: [{ f: 372, s: S6a }, { f: 410, dur: 24, s: S6b }],
  7: [{ f: 450, s: S7a }, { f: 496, dur: 28, s: S7b }],
  8: [{ f: 540, s: S8a }, { f: 582, dur: 24, s: S8b }],
  9: [{ f: 624, s: S9a }, { f: 656, dur: 22, s: S9b }],
  10: [{ f: 690, s: S10a }, { f: 736, dur: 26, s: S10b }],
  11: [{ f: 780, s: S11a }, { f: 826, dur: 26, s: S11b }],
  12: [{ f: 882, s: S12a }, { f: 918, dur: 24, s: S12b }],
  13: [{ f: 960, s: S13a }, { f: 1002, dur: 28, s: S13b }],
  14: [{ f: 1056, s: S14a }, { f: 1122, dur: 42, s: S14b }],
};

/** small camera kicks on the beats that land (the tail flick, the leap, the dash) */
const KICKS: [number, number][] = [[5.0, 0.3], [20.6, 0.35], [29.05, 0.9], [30.2, 0.45]];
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
const catTail = (): V3 => [1.42, 0.45, 0.34];
const leapEyes = (): V3 => [1.10, 0.42, 0.58];
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },
  { f: 88, cInf: 8, focus: catEyes },
  { f: 150, cInf: 9, focus: catTail },
  { f: 228, cInf: 8, focus: mouseEyes },
  { f: 300, cInf: 8, focus: catEyes },
  { f: 372, cInf: 7, focus: mouseEyes },
  { f: 450, cInf: 7, focus: mouseEyes },
  { f: 540, cInf: 8, focus: mouseEyes },
  { f: 624, cInf: 6, focus: mouseEyes },
  { f: 690, cInf: 9, focus: catEyes },
  { f: 780, cInf: 5, focus: leapEyes },
  { f: 882, cInf: 7, focus: mouseEyes },
  { f: 960, cInf: 8, focus: catEyes },
  { f: 1056, cInf: 0 },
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
  { a: 1056, b: TOTAL, kit: "cart", pos: [3.6, 0, 2.2], s: 0.75, yaw: -0.5 },
];

// ---------------- captions (word starts of the delivered mp3) ----------------
export type Cue = { s: number; e: number; text: string };
export const CUES: Cue[] = [
  { s: 0.00, e: 1.22, text: "En el viñedo vivía" },
  { s: 1.22, e: 3.22, text: "un ratón que admiraba al gato." },
  { s: 4.06, e: 6.26, text: "Cada tarde lo espiaba:" },
  { s: 6.26, e: 7.66, text: "cómo caminaba," },
  { s: 7.66, e: 8.98, text: "cómo movía la cola." },
  { s: 9.74, e: 11.96, text: "«Si yo fuera gato», se decía," },
  { s: 12.24, e: 14.40, text: "«nadie se atrevería conmigo»." },
  { s: 15.04, e: 16.62, text: "Se puso bigotes largos," },
  { s: 17.02, e: 17.96, text: "caminó despacio" },
  { s: 18.30, e: 19.60, text: "y levantó la cola." },
  { s: 20.27, e: 22.50, text: "Se sintió el rey del viñedo." },
  { s: 22.90, e: 24.30, text: "Pero olvidó una cosa:" },
  { s: 25.02, e: 27.36, text: "los gatos no imitan, cazan." },
  { s: 27.82, e: 29.20, text: "El gato saltó." },
  { s: 29.34, e: 31.30, text: "Y el ratón volvió a su agujero," },
  { s: 31.52, e: 32.90, text: "más ratón que nunca." },
];

export const MORAL: Cue[] = [
  { s: 33.88, e: 34.94, text: "Moraleja:" },
  { s: 35.32, e: 36.90, text: "quien imita a su enemigo," },
  { s: 36.94, e: 38.80, text: "olvida cómo salvarse." },
];
