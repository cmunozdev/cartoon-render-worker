// Timeline for "Emojis que usas mal todos los días": 592 frames = 19.7333 s at 30 fps.
// Voice 19.736961 s (Orozco, 66 words), so the frame count is round(19.736961 * 30) = 592.
// One card per emoji: hook, six emojis, close. Every cut sits 5 frames before the first content word
// of its sentence, measured with faster-whisper word times (cache/words_raw.json), so the sticker's
// overshoot peak lands on the stressed syllable - the same rule as emojihearts.
// Pure functions of the frame, like the rest of the engine's stories.
import type { EmojiId } from "./emojis";

export const FPS = 30;
export const TOTAL = 592; // round(19.736961 * 30) = 592 frames = 19.7333 s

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
  /** what people think it means */
  err: string;
  /** what it actually means */
  real: string;
  tilt: number;
  /** hook / close only: the line, set by hand so nothing wraps by accident */
  lines?: string[];
  size?: number;
};

// whisper word starts (s): cara 2.560 | calavera 5.060 | esmalte 7.980 | manos 10.860 |
// payaso 13.720 | carita 16.440 | Cuál 18.720. Cut = round(start*30) - 5: 72 / 147 / 234 / 321 /
// 407 / 488 / 557. The speech pauses land at 7.34, 10.16 and 13.10 s; every cut inside a pause sits
// just before the next word, never mid-sentence.
export const CARDS: Card[] = [
  {
    id: "hook", kind: "hook", from: 0, to: 72,
    name: "SEIS ERRORES", err: "", real: "", tilt: 0, size: 66,
    lines: ["Estás usando estos emojis", "mal todos los días."],
  },
  {
    id: "upside", kind: "emoji", from: 72, to: 147, emoji: "upside", // "cara" at 2.56 s
    name: "CARA AL REVÉS", err: "“Estoy feliz”", real: "Ironía o resignación.", tilt: -5,
  },
  {
    id: "skull", kind: "emoji", from: 147, to: 234, emoji: "skull", // "calavera" at 5.06 s
    name: "CALAVERA", err: "“Alguien se murió”", real: "“Me muero de risa”.", tilt: 4,
  },
  {
    id: "nails", kind: "emoji", from: 234, to: 321, emoji: "nails", // "esmalte" at 7.98 s
    name: "ESMALTE", err: "“Me hice las uñas”", real: "“Me da igual”.", tilt: -4,
  },
  {
    id: "pray", kind: "emoji", from: 321, to: 407, emoji: "pray", // "manos" at 10.86 s
    name: "MANOS JUNTAS", err: "“Solo es rezar”", real: "“Por favor” o “gracias”.", tilt: 3,
  },
  {
    id: "clown", kind: "emoji", from: 407, to: 488, emoji: "clown", // "payaso" at 13.72 s
    name: "PAYASO", err: "“Voy al circo”", real: "“Estás haciendo el ridículo”.", tilt: -3,
  },
  {
    id: "melt", kind: "emoji", from: 488, to: 557, emoji: "melt", // "carita" at 16.44 s
    name: "DERRITIÉNDOSE", err: "“Qué calor”", real: "Vergüenza ajena o agobio.", tilt: 4,
  },
  {
    id: "close", kind: "close", from: 557, to: TOTAL, // "Cuál" at 18.72 s
    name: "TU TURNO", err: "", real: "", tilt: -2, size: 70,
    lines: ["¿Cuál usabas mal?"],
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
