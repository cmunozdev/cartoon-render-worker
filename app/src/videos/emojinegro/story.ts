// Timeline for "El corazón negro: duelo, ironía o ya no te quiero".
// 613 frames = 20.433 s at 30 fps: voice 20.433560 s (Orozco), round(20.433560 * 30) = 613.
// The cut lands 5 frames before the word that opens each sentence - measured with faster-whisper word
// times (cache/words_raw.json), not planned by word count - so the card that explains a sentence is
// already on screen when the narrator starts it.
// Pure functions of the frame, like the rest of the engine's stories.
export const FPS = 30;
export const TOTAL = 613; // round(20.433560 * 30) = 613 frames = 20.433 s

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
/** overshoot then settle: 0 -> ~1.09 -> 1 (the entry pop of every sticker) */
export const backOut = (u: number) => {
  const x = clamp01(u), c = 1.70158;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};

export type Card = {
  id: string;
  kind: "hook" | "use" | "close";
  from: number;
  to: number;
  /** the label above the caption card */
  name: string;
  /** noche = the mourning card: dark sheet, dark panel, ash rim */
  tone: "papel" | "noche";
  /** what the card is answering: the situation */
  ctx?: string;
  /** what it means there */
  read?: string;
  /** evidence stamp, the honest part of the format */
  stamp?: "DATO" | "FOLCLORE";
  /** hook / close only */
  lines?: string[];
  sub?: string;
  size?: number;
  tilt: number;
};

export const CARDS: Card[] = [
  {
    id: "hook", kind: "hook", from: 0, to: 101, name: "CORAZÓN NEGRO", tone: "papel", tilt: -3,
    size: 66,
    lines: ["Ese corazón negro", "no significa", "lo que crees."],
    sub: "No es «te odio».",
  },
  {
    id: "luto", kind: "use", from: 101, to: 203, name: "DUELO", tone: "noche", tilt: -4, // "En" 3.54 s
    ctx: "Un velorio, un aniversario.", read: "Acompaña sin palabras.", stamp: "DATO",
  },
  {
    id: "humor", kind: "use", from: 203, to: 278, name: "HUMOR NEGRO", tone: "papel", tilt: 3, // "Con" 6.94 s
    ctx: "Una frase irónica.", read: "Reírse de lo que duele.", stamp: "DATO",
  },
  {
    id: "estetica", kind: "use", from: 278, to: 364, name: "ESTÉTICA", tone: "papel", tilt: -3, // "En" 9.44 s
    ctx: "Una portada, una playlist.", read: "Negro porque combina.", stamp: "DATO",
  },
  {
    id: "amor", kind: "use", from: 364, to: 477, name: "AMOR", tone: "papel", tilt: 3, // "El" 12.30 s
    ctx: "El uso más frecuente.", read: "Amor, pero sin rojo.", stamp: "DATO",
  },
  {
    id: "mito", kind: "use", from: 477, to: 558, name: "EL MITO", tone: "papel", tilt: -3, // "El" 16.08 s
    ctx: "«Se acabó la relación».", read: "Lo dicen las redes, no los datos.", stamp: "FOLCLORE",
  },
  {
    id: "cierre", kind: "close", from: 558, to: TOTAL, name: "TU TURNO", tone: "papel", tilt: -2,
    size: 74,
    lines: ["¿Para qué lo usas?"],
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
