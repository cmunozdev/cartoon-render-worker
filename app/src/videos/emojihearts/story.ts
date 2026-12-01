// Timeline for "Los corazones de WhatsApp por color": 518 frames = 17.267 s at 30 fps (voice 17.276 s).
// Eight cards: a hook, six colors, and one closer that busts the two internet myths (green = jealousy,
// black = hate). Each cut sits 5 frames before its colour word, so the sticker's overshoot peak lands on
// the stressed syllable, measured with faster-whisper word times (cache/words_raw.json).
// Pure functions of the frame, like the rest of the engine's stories.
import type { ColorId } from "./hearts";

export const FPS = 30;
export const TOTAL = 518; // round(17.275646 * 30) = 518 frames = 17.267 s

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const easeInOut = (u: number) => { const x = clamp01(u); return x * x * (3 - 2 * x); };
/** overshoot then settle: 0 -> ~1.09 -> 1 (the entry pop of every sticker) */
export const backOut = (u: number) => {
  const x = clamp01(u), c = 1.70158;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};

export type Card = {
  id: string;
  kind: "hook" | "color" | "close";
  from: number;
  to: number;
  /** which heart is the hero (hook has none: it shows a trio) */
  color?: ColorId;
  label: string;
  /** the meaning, one string per line, set by hand so nothing wraps by accident */
  lines: string[];
  size: number;
  tilt: number;
  /** closer only: the secondary myth and the punchline */
  sub?: string;
  note?: string;
};

export const CARDS: Card[] = [
  {
    id: "hook", kind: "hook", from: 0, to: 78,
    label: "GUÍA RÁPIDA", tilt: 0, size: 80,
    lines: ["¿Te mandan un corazón", "y no sabes", "qué significa?"],
  },
  {
    id: "rojo", kind: "color", from: 78, to: 109, color: "rojo", // "rojo" at 2.78 s
    label: "ROJO", tilt: -5, size: 88,
    lines: ["Amor y romance.", "El clásico."],
  },
  {
    id: "naranja", kind: "color", from: 109, to: 180, color: "naranja", // "naranja" at 3.80 s
    label: "NARANJA", tilt: 4, size: 82,
    lines: ["Ánimo y entusiasmo.", "Cariño, sin romance."],
  },
  {
    id: "amarillo", kind: "color", from: 180, to: 238, color: "amarillo", // "amarillo" at 6.16 s
    label: "AMARILLO", tilt: -3, size: 84,
    lines: ["Amistad y alegría.", "Me haces bien."],
  },
  {
    id: "azul", kind: "color", from: 238, to: 287, color: "azul", // "azul" at 8.10 s
    label: "AZUL", tilt: 5, size: 82,
    lines: ["Confianza y lealtad.", "El más tranquilo."],
  },
  {
    id: "morado", kind: "color", from: 287, to: 338, color: "morado", // "morado" at 9.72 s
    label: "MORADO", tilt: -4, size: 84,
    lines: ["Admiración.", "Y mucho K-pop."],
  },
  {
    id: "blanco", kind: "color", from: 338, to: 398, color: "blanco", // "blanco" at 11.44 s
    label: "BLANCO", tilt: 3, size: 80,
    lines: ["Paz, o un recuerdo.", "Para quien ya no está."],
  },
  {
    id: "close", kind: "close", from: 398, to: TOTAL, color: "verde", // "verde" at 13.42 s
    label: "EL MÁS MALINTERPRETADO", tilt: -2, size: 84,
    lines: ["El verde no es celos."],
    sub: "El negro tampoco es odio.",
    note: "Eso se lo inventó internet, no WhatsApp.",
  },
];

/** the card on screen at frame f (last one wins at the very end) */
export const cardAt = (f: number): Card => {
  let c = CARDS[0];
  for (const k of CARDS) if (f >= k.from) c = k;
  return c;
};

/** index of the card, used by the mini-heart strip */
export const cardIndex = (c: Card) => CARDS.findIndex((k) => k.id === c.id);

/** each glyph line lands 2 frames after the cut, 7-frame rise; the closer's lines are staggered */
export const lineIn = (f: number, c: Card, i: number) => {
  const start = c.kind === "close" ? c.from + i * 15 : c.from + 2 + i * 3;
  return easeOut((f - start) / 7);
};
