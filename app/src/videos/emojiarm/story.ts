// Timeline for "Emojis de amor según lo que sientes": 685 frames = 22.833 s at 30 fps.
// Voice 22.848435 s (Orozco), round(22.848435 * 30) = 685. Every cut sits 5 frames before the word that
// opens its sentence, measured with faster-whisper word times (cache/words_raw.json), so the sticker's
// overshoot peak lands on the stressed syllable.
// One card per emoji, ordered by intensity: the picture keeps the narration's measured pace.
// Pure functions of the frame, like the rest of the engine's stories.
import type { LoveId } from "./love";

export const FPS = 30;
export const TOTAL = 685; // round(22.848435 * 30) = 685 frames = 22.833 s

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
  emoji?: LoveId;
  /** the label above the card */
  name: string;
  /** 1..6 on the intensity meter, 0 for hook and close */
  level: number;
  levelLabel?: string;
  /** the line inside the card */
  big?: string;
  /** the source note, small and italic at the foot of the card */
  note?: string;
  tilt: number;
  /** hook / close only: the line, set by hand so nothing wraps by accident */
  lines?: string[];
  size?: number;
};

// Word budget per card: 9 | 7 | 7 | 8 | 7 | 8 | 7 | 7 = 60 words.
// Cut = cumulative words / 60 * 486: 0 | 73 | 130 | 186 | 251 | 308 | 373 | 429 | 486.
export const CARDS: Card[] = [
  {
    id: "hook", kind: "hook", from: 0, to: 71,
    name: "", level: 0, tilt: 0, size: 62,
    lines: ["No todos los emojis de amor", "dicen lo mismo."],
  },
  {
    id: "dos", kind: "emoji", from: 71, to: 156, emoji: "dos",
    name: "DOS CORAZONES", level: 1, levelLabel: "CARIÑO", tilt: -5,
    big: "Cariño cotidiano, también con amigos.",
    note: "Emojipedia: «el amor está en el aire».",
  },
  {
    id: "beso", kind: "emoji", from: 156, to: 237, emoji: "beso",
    name: "BESO", level: 2, levelLabel: "AFECTO", tilt: 4,
    big: "Un beso de buenas noches.",
    note: "Emojipedia: despedida o buenas noches.",
  },
  {
    id: "ternura", kind: "emoji", from: 237, to: 324, emoji: "ternura",
    name: "CARITA CON CORAZONES", level: 3, levelLabel: "TERNURA", tilt: -4,
    big: "Ternura que te calma.",
    note: "Emojipedia: «sentimental, pero no sexual».",
  },
  {
    id: "flechazo", kind: "emoji", from: 324, to: 413, emoji: "flechazo",
    name: "OJOS DE CORAZÓN", level: 4, levelLabel: "FLECHAZO", tilt: 3,
    big: "Flechazo y adoración.",
    note: "Emojipedia: amor, enamoramiento, adoración.",
  },
  {
    id: "brillo", kind: "emoji", from: 413, to: 500, emoji: "brillo",
    name: "CORAZÓN BRILLANTE", level: 5, levelLabel: "AMOR", tilt: -3,
    big: "Amor que brilla y se nota.",
    note: "Emojipedia: corazón rosa con destellos.",
  },
  {
    id: "fuego", kind: "emoji", from: 500, to: 621, emoji: "fuego",
    name: "CORAZÓN EN LLAMAS", level: 6, levelLabel: "PASIÓN", tilt: 4,
    big: "Pasión: amor que quema.",
    note: "Emojipedia: «amor o deseo extremo».",
  },
  {
    id: "close", kind: "close", from: 621, to: TOTAL,
    name: "", level: 6, tilt: -2, size: 70,
    lines: ["¿Cuál mandas cuando", "te gusta alguien?"],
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
