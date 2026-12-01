// EmojiDailyShort - the daily, data-driven short. 1080x1920, 30 fps, length = props.durationInFrames.
//
// Nothing in this file is per-video: hook, sticker, accent colour, 3-8 cards and closing all arrive
// as inputProps (a JSON body on the worker's POST /render). The layout adapts to the number of
// cards; `props.ts` normalises missing or malformed data; `emojis.ts` draws every emoji with the
// engine's Pen, so no system emoji font is involved.
//
// Structure: hook card (big sticker + hook) -> one row per card (small sticker, label, meaning) ->
// closing card. Every row enters with the same overshoot + double heartbeat as the hand-made shorts,
// the active row keeps the accent ring lit, and a hairline of accent at the bottom is the progress.
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { INK } from "../fabula/toon";
import { emojiComponent } from "./emojis";
import { paperUrl } from "./paper";
import { resolveDailyProps, type EmojiDailyProps } from "./props";

export const EMOJI_DAILY_FPS = 30;
/** kept for symmetry with the other shorts; the real length comes from props via calculateMetadata */
export { DEFAULT_DURATION as EMOJI_DAILY_FRAMES } from "./props";

const FONT = "EmojiDailySerif";
const MAX_W = 1080;
const SAFE_BOTTOM = 1792;

const useCaptionFont = () => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("emojidaily font"));
  useEffect(() => {
    const st = document.createElement("style");
    st.textContent = `@font-face{font-family:"${FONT}";src:url("${staticFile("emojidaily/fonts/Lora.ttf")}") format("truetype");font-weight:400 700;font-display:block;}`;
    document.head.appendChild(st);
    let done = false;
    const fin = () => { if (!done) { done = true; setReady(true); continueRender(handle); } };
    document.fonts.load(`600 84px ${FONT}`).then(fin).catch(fin);
    setTimeout(fin, 2500);
    return () => { document.head.removeChild(st); };
  }, [handle]);
  return ready;
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
/** overshoot then settle: 0 -> ~1.09 -> 1, the entry pop of the channel */
const backOut = (u: number) => {
  const x = clamp01(u), c = 1.70158;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};

/** the double heartbeat of the sticker shorts, as a 0..1 bump repeated every 1.9 s */
const heartbeat = (sec: number) => {
  const bp = ((sec / 1.9) % 1 + 1) % 1;
  const g = (c: number, w: number) => Math.exp(-((bp - c) ** 2) / (2 * w * w));
  return g(0.05, 0.045) + 0.55 * g(0.21, 0.055);
};

/** shrink until the text fits the box: explicit \n breaks are respected, the rest wraps by estimate */
const fitSize = (text: string, maxW: number, maxH: number, maxSize: number, minSize = 22, lh = 1.08) => {
  const explicit = text.split("\n");
  let s = maxSize;
  while (s > minSize) {
    const per = Math.max(1, Math.floor(maxW / (s * 0.52)));
    const lines = explicit.reduce((a, ln) => a + Math.max(1, Math.ceil(ln.length / per)), 0);
    if (lines * s * lh <= maxH) return s;
    s -= 2;
  }
  return minSize;
};

const serif = (size: number): React.CSSProperties => ({
  fontFamily: `"${FONT}", Georgia, serif`,
  color: "#2a1a26",
  fontWeight: 600,
  fontSize: size,
  lineHeight: 1.08,
  letterSpacing: 0,
  textAlign: "center",
  whiteSpace: "pre-wrap",
  overflowWrap: "anywhere",
  fontKerning: "normal",
});

export const EmojiDailyShort: React.FC<EmojiDailyProps> = (raw) => {
  const f = useCurrentFrame();
  const { durationInFrames: D } = useVideoConfig();
  const fontReady = useCaptionFont();
  const paper = useMemo(() => paperUrl(MAX_W, 1920), []);

  // one normalisation per frame: cheap, and it makes every field safe to read below
  const p = resolveDailyProps(raw);
  const accent = p.accentColor;
  const cards = p.cards;
  const n = cards.length;

  // ---------------------------------------------------------------- layout (adapts to 1..8 cards)
  const gap = n <= 4 ? 24 : n <= 6 ? 16 : 11;
  const hookTop = 150;
  const hookH = n <= 3 ? 560 : n <= 5 ? 500 : n <= 6 ? 450 : 415;
  const heroSize = n <= 3 ? 292 : n <= 5 ? 258 : n <= 6 ? 228 : 205;
  const listTop = hookTop + hookH + 22;
  const closeH = n <= 3 ? 236 : n <= 5 ? 212 : n <= 6 ? 190 : 172;
  const closeTop = SAFE_BOTTOM - closeH;
  const cardH = Math.min(300, Math.floor((closeTop - 22 - listTop - gap * (n - 1)) / n));

  // hook text box, under the sticker, inside the hook card (top is relative to the card)
  const hookTextTop = heroSize + 38;
  const hookTextH = hookH - heroSize - 64;
  const hookSize = fitSize(p.hook, 860, hookTextH, 76, 36);
  const cardTextW = 968 - 2 * Math.max(12, Math.min(24, cardH * 0.10)) - Math.min(132, Math.max(56, cardH - 34)) - 64;

  // ---------------------------------------------------------------- timeline
  // hook lead: frame 0 already reads as a thumbnail, exactly like the hand-made shorts
  const lead = 10;
  // every card is on screen almost immediately (the poster must read at frame 0); the spotlight
  // then walks the list for the rest of the video, so there is motion until the closer lands
  const entryFrom = (i: number) => 4 + i * 4;
  const spotStart = Math.round(D * 0.10);
  const spotStep = Math.max(8, (Math.round(D * 0.86) - spotStart) / n);
  // cardStarts (from the voice alignment) wins when it is complete; otherwise the even walk
  const spotFrom = (i: number) => (p.cardStarts.length === n ? p.cardStarts[i] : Math.round(spotStart + i * spotStep));
  const closeFrom = p.closeStart >= 0 ? p.closeStart : Math.round(D * 0.87);

  const HookEmoji = emojiComponent(p.emojiKey);
  const hookEntry = backOut((f + lead) / 12);
  const hookEnter = easeOut((f + lead) / 9);
  const hookBeat = heartbeat((f + lead) / 30);
  const hookBreath = 0.008 * Math.sin((2 * Math.PI * (f + lead)) / 30 / 3.6);
  const heroScale = (0.72 + 0.28 * hookEntry) * (1 + hookBreath + 0.035 * hookBeat);
  const heroRot = -6 * (1 - hookEnter) + Math.sin((f + lead) * 0.8) * 1.6 * Math.exp(-(f + lead) / 8);

  // the hook card settles in the same 12 frames, without the pop (the sticker carries it)
  const hookPanelE = easeOut((f + 6) / 12);
  const hookPanelS = 0.98 + 0.02 * backOut((f + 6) / 14);
  const hookLineA = easeOut((f - 1) / 12);

  // closing: visible from the start (it anchors the foot of the poster), punched at 87%
  const closeIn = easeOut((f - 12) / 12);
  const cf = f - closeFrom;
  const closeShake = cf >= 2 ? Math.sin(cf * 1.9) * 11 * Math.exp(-cf / 9) * clamp01((cf - 2) / 3) : 0;
  const closeScale = (0.96 + 0.04 * closeIn) * (cf >= 0 ? 1 + 0.014 * Math.exp(-cf / 7) : 1);

  if (!fontReady) return <AbsoluteFill style={{ background: "#f2e2c6" }} />;

  return (
    <AbsoluteFill style={{ background: "#f2e2c6", overflow: "hidden" }}>
      <img
        src={paper}
        style={{
          position: "absolute", left: -24, top: -40, width: 1128, height: 2000,
          transform: `translate(${Math.sin((f / 30) * 0.16) * 9}px, ${Math.cos((f / 30) * 0.12) * 11}px) scale(1.01)`,
        }}
      />

      {/* a hairline at the top keeps the sheet from starting in mid-air */}
      <div style={{ position: "absolute", top: 96, left: 420, width: 240, height: 3, borderRadius: 2, background: INK, opacity: 0.14 }} />

      {/* ---------------------------------------------------------------- hook card */}
      <div
        style={{
          position: "absolute", left: 56, top: hookTop, width: 968, height: hookH, boxSizing: "border-box",
          background: "#fbf3e0", border: `5px solid ${INK}`, borderRadius: 44,
          boxShadow: "0 14px 0 rgba(36,23,38,0.10), 0 32px 54px rgba(92,56,30,0.13)",
          transform: `translateY(${26 * (1 - hookPanelE)}px) scale(${hookPanelS})`,
          transformOrigin: "50% 40%",
        }}
      >
        <div style={{ position: "absolute", inset: 12, border: `3px solid ${accent}`, borderRadius: 34, opacity: 0.42 }} />
        {/* tinted light behind the sticker */}
        <div
          style={{
            position: "absolute", left: 540 - heroSize * 0.75, top: 8, width: heroSize * 1.5, height: heroSize * 1.35,
            background: `radial-gradient(closest-side, ${accent}33, ${accent}00 100%)`,
            opacity: 0.9,
          }}
        />
        <div
          style={{
            position: "absolute", left: 540 - heroSize / 2, top: 22, width: heroSize, height: heroSize,
            transform: `translateY(${46 * (1 - hookEnter)}px) rotate(${heroRot}deg) scale(${heroScale})`,
            opacity: clamp01((f + lead) / 4),
            filter: "drop-shadow(0 22px 20px rgba(86,46,24,0.24)) drop-shadow(0 3px 5px rgba(86,46,24,0.12))",
          }}
        >
          <HookEmoji size={heroSize} />
        </div>
        <div
          style={{
            position: "absolute", left: 60, top: hookTextTop, width: 848, height: hookTextH,
            display: "flex", alignItems: "center", justifyContent: "center",
            opacity: hookLineA, transform: `translateY(${16 * (1 - hookLineA)}px)`,
          }}
        >
          <div
            style={{
              ...serif(hookSize),
              display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 4, overflow: "hidden",
            }}
          >
            {p.hook}
          </div>
        </div>
      </div>

      {/* ---------------------------------------------------------------- the cards */}
      {cards.map((card, i) => {
        const from = entryFrom(i);
        const local = f - from;
        const visible = local >= 0;
        const e = backOut(local / 9);
        const enter = easeOut(local / 9);
        const focusAge = f - spotFrom(i);
        const isActive = f >= spotFrom(i) && (i === n - 1 || f < spotFrom(i + 1));
        const beat = isActive ? heartbeat((focusAge + 5) / 30) : 0;
        const breathe = 0.004 * Math.sin((2 * Math.PI * Math.max(0, local)) / 30 / 3.8);
        const scale = (0.9 + 0.1 * e) * (isActive ? 1 : 0.982) * (1 + breathe + 0.016 * beat);
        const pad = Math.max(12, Math.min(24, cardH * 0.10));
        const labelSize = Math.max(21, Math.min(30, Math.round(cardH * 0.17)));
        const es = Math.min(132, Math.max(56, cardH - 34));
        const textMaxH = Math.max(20, cardH - 2 * pad - labelSize * 1.55);
        const ts = fitSize(card.text, cardTextW, textMaxH, Math.min(56, Math.round(cardH * 0.28)), 20);
        const CardEmoji = emojiComponent(card.emojiKey);
        return (
          <div
            key={`${i}_${card.label}`}
            style={{
              position: "absolute", left: 56, top: listTop + i * (cardH + gap), width: 968, height: cardH,
              boxSizing: "border-box", background: "#fbf3e0", border: `5px solid ${INK}`, borderRadius: 26,
              boxShadow: isActive
                ? "0 10px 0 rgba(36,23,38,0.13), 0 26px 38px rgba(92,56,30,0.16)"
                : "0 7px 0 rgba(36,23,38,0.09), 0 16px 26px rgba(92,56,30,0.10)",
              opacity: visible ? clamp01(local / 4) : 0,
              transform: `translateY(${30 * (1 - enter)}px) scale(${scale})`,
              transformOrigin: "50% 50%",
              display: "flex", alignItems: "center", gap: 20, padding: `0 ${pad + 22}px`,
            }}
          >
            <div style={{ position: "absolute", inset: Math.max(7, pad - 5), border: `3px solid ${accent}`, borderRadius: 19, opacity: isActive ? 0.85 : 0.20 }} />
            {isActive && (
              <div style={{ position: "absolute", left: 7, top: 14, bottom: 14, width: 11, borderRadius: 6, background: accent }} />
            )}
            <div style={{ flex: `0 0 ${es}px`, width: es, height: es, display: "flex", alignItems: "center", justifyContent: "center", filter: "drop-shadow(0 8px 7px rgba(86,46,24,0.18))" }}>
              <CardEmoji size={es} />
            </div>
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "center" }}>
              <div
                style={{
                  fontFamily: `"${FONT}", Georgia, serif`, fontSize: labelSize, fontWeight: 600, letterSpacing: Math.max(1.4, labelSize * 0.10),
                  color: "#2a1a26", opacity: isActive ? 1 : 0.78, lineHeight: 1.1, whiteSpace: "nowrap",
                  borderBottom: `${Math.max(6, Math.round(labelSize * 0.32))}px solid ${accent}`, paddingBottom: 4, marginBottom: 12,
                }}
              >
                {card.label}
              </div>
              <div
                style={{
                  ...serif(ts), textAlign: "left",
                  display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden",
                  width: "100%",
                }}
              >
                {card.text}
              </div>
            </div>
          </div>
        );
      })}

      {/* ---------------------------------------------------------------- closing card */}
      <div
        style={{
          position: "absolute", left: 56, top: closeTop, width: 968, height: closeH, boxSizing: "border-box",
          background: INK, border: `5px solid ${INK}`, borderRadius: 34,
          boxShadow: "0 14px 0 rgba(36,23,38,0.16), 0 30px 46px rgba(92,56,30,0.18)",
          opacity: clamp01((f - 10) / 6),
          transform: `translateY(${22 * (1 - closeIn)}px) translateX(${closeShake}px) rotate(${closeShake * 0.04}deg) scale(${closeScale})`,
          display: "flex", alignItems: "center", justifyContent: "center", gap: 26, padding: "0 44px",
        }}
      >
        <div style={{ flex: `0 0 ${Math.round(closeH * 0.52)}px`, width: Math.round(closeH * 0.52), height: Math.round(closeH * 0.52), filter: "drop-shadow(0 8px 8px rgba(0,0,0,0.28))" }}>
          <HookEmoji size={Math.round(closeH * 0.52)} />
        </div>
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
          <div
            style={{
              ...serif(fitSize(p.closing, 640, closeH - 70, Math.min(72, Math.round(closeH * 0.34)), 30)),
              color: "#fbf3e0", textAlign: "left",
              display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden", width: "100%",
            }}
          >
            {p.closing}
          </div>
          <div style={{ width: cf >= 0 ? Math.max(8, 108 * backOut((cf + 2) / 10)) : 108, height: 9, borderRadius: 5, background: accent, marginTop: 14 }} />
        </div>
      </div>

      {/* bottom fade + the progress hairline in the accent colour */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 150, background: "linear-gradient(to top, rgba(120,80,40,0.12), rgba(120,80,40,0))" }} />
      <div style={{ position: "absolute", left: 0, bottom: 0, height: 5, width: Math.max(3, (f / Math.max(1, D - 1)) * MAX_W), background: accent, opacity: 0.8 }} />
    </AbsoluteFill>
  );
};
