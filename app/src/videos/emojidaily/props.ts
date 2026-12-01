// Data contract of EmojiDailyShort. Everything the composition needs comes from `inputProps`;
// this module normalises whatever arrives (missing fields, wrong types, too many cards, unknown
// emoji keys) into a complete, safe shape. The composition never reads the raw props directly.
import { emojiMeta, resolveEmojiKey } from "./emojis";

export const FPS = 30;
export const DEFAULT_DURATION = 600; // 20 s
export const MIN_DURATION = 90; //  3 s
export const MAX_DURATION = 1800; // 60 s
export const MAX_CARDS = 8;

export type DailyCardInput =
  | { label?: unknown; text?: unknown; emojiKey?: unknown }
  | string;

/** what the JSON may contain: every field is optional on purpose */
export type EmojiDailyProps = {
  hook?: string;
  emojiKey?: string;
  accentColor?: string;
  cards?: DailyCardInput[];
  closing?: string;
  durationInFrames?: number;
  /** optional voice alignment: frame each card takes the spotlight, and the frame the closer punches */
  cardStarts?: number[];
  closeStart?: number;
};

export type DailyCard = { label: string; text: string; emojiKey: string };

export type ResolvedDailyProps = {
  hook: string;
  emojiKey: string;
  accentColor: string;
  cards: DailyCard[];
  closing: string;
  durationInFrames: number;
  /** voice alignment: frame per card, or [] when the props carry none (even walk) */
  cardStarts: number[];
  /** frame the closer punches, or -1 for the 87 % default */
  closeStart: number;
};

export const DEFAULT_ACCENT = "#e8404f";
const DEFAULT_HOOK = "¿Qué significa este emoji?";
const DEFAULT_CLOSING = "¿Cuál usas tú?";

export const DEFAULT_CARDS: DailyCard[] = [
  { label: "ROJO", text: "amor y romance", emojiKey: "heart_red" },
  { label: "VERDE", text: "no es celos", emojiKey: "heart_green" },
  { label: "AZUL", text: "confianza y calma", emojiKey: "heart_blue" },
];

/** what Remotion registers as defaultProps and what the Studio shows on a cold start */
export const EMOJI_DAILY_DEFAULT_PROPS: Required<Pick<
  EmojiDailyProps,
  "hook" | "emojiKey" | "accentColor" | "closing" | "durationInFrames"
>> & { cards: DailyCard[] } = {
  hook: "¿Te mandan un corazón y no sabes qué significa?",
  emojiKey: "heart_red",
  accentColor: DEFAULT_ACCENT,
  cards: DEFAULT_CARDS,
  closing: DEFAULT_CLOSING,
  durationInFrames: DEFAULT_DURATION,
};

const clampInt = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(n)));

/** trim + collapse whitespace, keep explicit newlines, cap the length so one bad string can't blow the layout */
const clean = (v: unknown, max: number): string => {
  if (typeof v === "number" && Number.isFinite(v)) v = String(v);
  if (typeof v !== "string") return "";
  return v
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
};

/** #abc / #aabbcc only; anything else falls back to the emoji's own colour */
export const normalizeAccent = (v: unknown): string => {
  if (typeof v !== "string") return "";
  const s = v.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) return ("#" + s.slice(1).split("").map((c) => c + c).join("")).toLowerCase();
  return "";
};

const normalizeCard = (raw: unknown, hookEmoji: string, i: number): DailyCard => {
  if (typeof raw === "string") {
    const text = clean(raw, 90);
    return { label: `EMOJI ${i + 1}`, text: text || "significado pendiente", emojiKey: hookEmoji };
  }
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const label = clean(o.label, 28) || `EMOJI ${i + 1}`;
  const text = clean(o.text, 90) || clean(o.descripcion, 90) || "significado pendiente";
  // a known key wins; a missing key inherits the hook emoji; a wrong key becomes the generic sticker
  const emojiKey = o.emojiKey == null || o.emojiKey === "" ? hookEmoji : resolveEmojiKey(o.emojiKey);
  return { label, text, emojiKey };
};

/** the single entry point: raw JSON in, complete props out, no exceptions */
export const resolveDailyProps = (raw?: EmojiDailyProps | null): ResolvedDailyProps => {
  const p = (raw && typeof raw === "object" ? raw : {}) as EmojiDailyProps;
  const emojiKey = resolveEmojiKey(p.emojiKey);
  const accent = normalizeAccent(p.accentColor) || emojiMeta(emojiKey).accent || DEFAULT_ACCENT;

  const rawCards = Array.isArray(p.cards) ? p.cards : [];
  const cards = rawCards.slice(0, MAX_CARDS).map((c, i) => normalizeCard(c, emojiKey, i));

  const duration = Number(p.durationInFrames);
  const resolved = Number.isFinite(duration) && duration > 0
    ? clampInt(duration, MIN_DURATION, MAX_DURATION)
    : DEFAULT_DURATION;
  // voice alignment is optional: only whole, finite, ordered frame lists survive
  const rawStarts = Array.isArray(p.cardStarts) ? p.cardStarts : [];
  const cardStarts = rawStarts.length === cards.length && rawStarts.every((v) => Number.isFinite(Number(v)))
    ? rawStarts.map((v) => clampInt(Number(v), 0, resolved - 1))
    : [];
  const closeStart = Number.isFinite(Number(p.closeStart)) ? clampInt(Number(p.closeStart), 0, resolved - 1) : -1;
  return {
    hook: clean(p.hook, 220) || DEFAULT_HOOK,
    emojiKey,
    accentColor: accent,
    cards: cards.length ? cards : DEFAULT_CARDS.map((c) => ({ ...c })),
    closing: clean(p.closing, 140) || DEFAULT_CLOSING,
    durationInFrames: resolved,
    cardStarts,
    closeStart,
  };
};

/** used by calculateMetadata: the composition's length is data, not a build step */
export const dailyDuration = (raw?: EmojiDailyProps | null): number => resolveDailyProps(raw).durationInFrames;

