// Timeline for "La rosa roja en WhatsApp": 567 frames = 18.900 s at 30 fps.
// Voice 18.901043 s (Orozco), round(18.901043 * 30) = 567. Every cut sits 5 frames before the word that
// opens its sentence, measured with faster-whisper word times (cache/words_raw.json).
// Seven screens: hook, five readings of the same flower, close. Every card carries the context that
// flips the reading, because that is the whole thesis: the flower does not change, the sender does.
import type { CSSProperties } from "react";

export const FPS = 30;
export const TOTAL = 567; // round(18.901043 * 30) = 567 frames = 18.900 s

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
/** overshoot then settle: 0 -> ~1.09 -> 1 (the entry pop of every sticker) */
export const backOut = (u: number) => {
  const x = clamp01(u), c = 1.70158;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};

export type Card = {
  id: string;
  kind: "hook" | "read" | "close";
  from: number;
  to: number;
  /** the label above the caption card */
  name: string;
  /** who sends it, and when: the variable that changes everything */
  ctx: string;
  /** what it reads as in that context */
  read: string;
  tilt: number;
  accent: string;
  /** the context card gets its own paper tone, so the shift is visible before reading a word */
  wash?: string;
  bg?: string;
  /** hook / close only */
  lines?: string[];
  size?: number;
  /** hook / close only: extra px of air between lines */
  gap?: number;
};

export const CARDS: Card[] = [
  {
    id: "hook", kind: "hook", from: 0, to: 57,
    name: "LA MISMA FLOR", ctx: "", read: "", tilt: -6,
    accent: "#cf3346", size: 68, gap: 6,
    lines: ["Una rosa no siempre", "es una rosa."],
  },
  {
    id: "halago", kind: "read", from: 57, to: 163,
    name: "HALAGO", ctx: "Tu crush, a medianoche.", read: "Romance dicho sin decirlo.",
    tilt: 5, accent: "#cf3346",
  },
  {
    id: "cortesia", kind: "read", from: 163, to: 257,
    name: "CORTESÍA", ctx: "Tu tía, en un «buenos días».", read: "Cariño de familia, no coqueteo.",
    tilt: -4, accent: "#4d8a3c",
    wash: "rgba(190,214,222,0.52)", bg: "#eff5f4",
  },
  {
    id: "gracias", kind: "read", from: 257, to: 326,
    name: "«GRACIAS»", ctx: "En China, a un cliente, en WeChat.", read: "Agradecimiento formal.",
    tilt: 3, accent: "#c98a2e",
  },
  {
    id: "indirecta", kind: "read", from: 326, to: 405,
    name: "INDIRECTA", ctx: "Un compañero, sin más texto.", read: "Se lee como insinuación.",
    tilt: -5, accent: "#b02a3c",
  },
  {
    id: "ironia", kind: "read", from: 405, to: 514,
    name: "IRONÍA", ctx: "Después de una discusión.", read: "Falsa cortesía: cierra la charla.",
    tilt: 4, accent: "#7b5ac9",
    wash: "rgba(196,186,214,0.34)", bg: "#f4eff8",
  },
  {
    id: "close", kind: "close", from: 514, to: TOTAL,
    name: "TU LECTURA", ctx: "", read: "", tilt: 3,
    accent: "#cf3346", size: 74,
    lines: ["¿Y a ti qué te", "quiso decir?"],
  },
];

/** the card on screen at frame f (last one wins) */
export const cardAt = (f: number): Card => {
  let c = CARDS[0];
  for (const k of CARDS) if (f >= k.from) c = k;
  return c;
};

/** hook / close lines land 2 frames after the cut, with a 7-frame rise */
export const lineIn = (f: number, c: Card, i: number) => easeOut((f - (c.from + 2 + i * 6)) / 7);

export const serifBase: CSSProperties = {
  fontFamily: "\"EmojiRosaSerif\", Georgia, serif",
  color: "#2a1a26",
  fontWeight: 600,
  fontKerning: "normal",
  textAlign: "center",
};
