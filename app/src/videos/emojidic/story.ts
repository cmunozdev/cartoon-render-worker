// Timeline for "Diccionario rápido: qué significa cada emoji": 780 frames = 26.000 s at 30 fps.
// Voice 26.006349 s (Orozco), so the frame count is round(26.006349 * 30) = 780.
// One card per emoji, same hard-cut grammar as emojimal: the sticker overshoots on entry (10 frames),
// breathes for the rest of the card, and the close lands on a damped shake.
// Every cut sits 5 frames before the word that opens its sentence, measured with faster-whisper word
// times (cache/words_raw.json), so the sticker's overshoot peak lands on the stressed syllable.
import type { EmojiId } from "./emojis";

export const FPS = 30;
export const TOTAL = 780; // round(26.006349 * 30) = 780 frames = 26.000 s

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
/** overshoot then settle: 0 -> ~1.09 -> 1 (the entry pop of every sticker) */
export const backOut = (u: number) => {
  const x = clamp01(u), c = 1.70158;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};

export type Card = {
  id: string;
  kind: "hook" | "emoji" | "close";
  from: number;
  to: number;
  emoji?: EmojiId;
  /** the label above the card (the emoji's Spanish name) */
  name: string;
  /** the dictionary entry: the meaning in 3-5 words */
  meaning: string;
  /** a four-word example of the meaning in a real chat */
  example: string;
  tilt: number;
  /** hook / close only: the line, set by hand so nothing wraps by accident */
  lines?: string[];
  size?: number;
};

export const CARDS: Card[] = [
  {
    id: "hook", kind: "hook", from: 0, to: 129, // "Estos" at 0.00 s
    name: "SEIS EMOJIS", meaning: "", example: "", tilt: 0, size: 60,
    lines: ["Estos seis emojis los mandas", "todos los días."],
  },
  {
    id: "laugh", kind: "emoji", from: 129, to: 224, emoji: "laugh", // "Lágrimas" at 4.46 s
    name: "LLANTO DE RISA", meaning: "Risa incontrolable y contagiosa", example: "«No aguanto, me muero»", tilt: -5,
  },
  {
    id: "fire", kind: "emoji", from: 224, to: 330, emoji: "fire", // "Fuego" at 7.62 s
    name: "FUEGO", meaning: "Algo buenísimo o muy atractivo", example: "«Eso está que arde»", tilt: 4,
  },
  {
    id: "hundred", kind: "emoji", from: 330, to: 438, emoji: "hundred", // "Cien" at 11.16 s
    name: "CIEN PUNTOS", meaning: "Acuerdo total y perfecto", example: "«Dicho y hecho»", tilt: -3,
  },
  {
    id: "hearteyes", kind: "emoji", from: 438, to: 542, emoji: "hearteyes", // "Corazones" at 14.76 s
    name: "OJOS DE CORAZÓN", meaning: "Fascinación, deseo o admiración", example: "«Me encanta, es precioso»", tilt: 4,
  },
  {
    id: "eyes", kind: "emoji", from: 542, to: 618, emoji: "eyes", // "Ojos" at 18.24 s
    name: "OJOS", meaning: "Interés o «cuéntame más»", example: "«Cuenta, cuenta»", tilt: -4,
  },
  {
    id: "sparkles", kind: "emoji", from: 618, to: 721, emoji: "sparkles", // "Brillos" at 20.76 s
    name: "BRILLOS", meaning: "Énfasis, brillo o sarcasmo", example: "«Elegante, sin esfuerzo»", tilt: 3,
  },
  {
    id: "close", kind: "close", from: 721, to: TOTAL, // "Cuál" at 24.20 s
    name: "TU TURNO", meaning: "", example: "", tilt: -2, size: 68,
    lines: ["¿Cuál de los seis", "usas más?"],
  },
];

/** the card on screen at frame f (last one wins) */
export const cardAt = (f: number): Card => {
  let c = CARDS[0];
  for (const k of CARDS) if (f >= k.from) c = k;
  return c;
};

/** hook / close lines land 2 frames after the cut, with a 7-frame rise */
export const lineIn = (f: number, c: Card, i: number) => easeOut((f - (c.from + 2 + i * 5)) / 7);
