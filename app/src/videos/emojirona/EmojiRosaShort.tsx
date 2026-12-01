// EmojiRosaShort - "La rosa roja en WhatsApp: cuándo es halago y cuándo es indirecta",
// 1080x1920, 30 fps, 567 frames = 18.900 s. round(18.901043 * 30) = 567, retimed to the Orozco
// narration; the score and SFX live in the master.wav that is muxed after the render.
//
// Same sticker-on-warm-paper engine as EmojiMalShort / EmojiHeartsShort: the rose is drawn by the
// Pen (rose.ts), never a system emoji font. One hard cut per reading, a caption card that pairs
// CONTEXTO with SE LEE, a wash of colour behind the context cards so the shift in meaning is felt
// before it is read, and the series' three micro-movements: 10-frame overshoot entry, slow breath,
// damped shake on the close.
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { INK } from "../fabula/toon";
import { paperUrl } from "./paper";
import { petalUrl, roseUrl } from "./rose";
import { CARDS, TOTAL, cardAt, clamp01, easeOut, backOut, lineIn, serifBase as serif } from "./story";

export const EMOJIROSA_FRAMES = TOTAL;

const FONT = "EmojiRosaSerif";

const useCaptionFont = () => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("emojirona font"));
  useEffect(() => {
    const st = document.createElement("style");
    st.textContent = `@font-face{font-family:"${FONT}";src:url("${staticFile("emojirona/fonts/Lora.ttf")}") format("truetype");font-weight:400 700;font-display:block;}`;
    document.head.appendChild(st);
    let done = false;
    const fin = () => { if (!done) { done = true; setReady(true); continueRender(handle); } };
    document.fonts.load(`600 84px ${FONT}`).then(fin).catch(fin);
    setTimeout(fin, 2500);
    return () => { document.head.removeChild(st); };
  }, [handle]);
  return ready;
};

const heroBox = 740;
const heroTop = 244;

/** the rose sticker: entry pop, a slow breath, its own double heartbeat, and a permanent slow sway */
const Sticker: React.FC<{ f: number; from: number; tilt: number; scale?: number; dx?: number; dy?: number; beatAmt?: number }> =
  ({ f, from, tilt, scale = 1, dx = 0, dy = 0, beatAmt = 1 }) => {
    const local = Math.max(0, f - from);
    const e = backOut(local / 10);
    const enter = easeOut(local / 8);
    const bp = (((local - 8) / 30 + 1.9) % 1.9) / 1.9;
    const g = (c: number, w: number) => Math.exp(-((bp - c) ** 2) / (2 * w * w));
    const beat = g(0.05, 0.045) + 0.55 * g(0.21, 0.055);
    const breathe = 0.008 * Math.sin((2 * Math.PI * local) / 30 / 3.6);
    const s = (0.72 + 0.28 * e) * scale * (1 + breathe + 0.04 * beat * beatAmt);
    const sx = s * (1 + 0.012 * beat * beatAmt);
    const sy = s * (1 - 0.008 * beat * beatAmt);
    const wob = Math.sin(local * 0.55) * 2.6 * Math.exp(-local / 16) + Math.sin(local * 0.12) * 1.4;
    const rot = tilt + (tilt >= 0 ? 10 : -10) * (1 - enter) + wob;
    return (
      <div
        style={{
          position: "absolute",
          left: 540 - heroBox / 2 + dx,
          top: heroTop + dy,
          width: heroBox,
          height: heroBox,
          transform: `translateY(${54 * (1 - enter)}px) rotate(${rot}deg) scale(${sx}, ${sy})`,
          opacity: clamp01(local / 3),
          filter: "drop-shadow(0 26px 24px rgba(86,46,24,0.25)) drop-shadow(0 4px 6px rgba(86,46,24,0.12))",
        }}
      >
        <img src={roseUrl(900)} width={heroBox} height={heroBox} style={{ display: "block", width: heroBox, height: heroBox }} />
      </div>
    );
  };

/** a labelled row: [CONTEXTO] who and when / [SE LEE] what it means in that situation */
const Row: React.FC<{ label: string; text: string; solid: boolean; size: number }> = ({ label, text, solid, size }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 24, width: "100%" }}>
    <div
      style={{
        width: 196, height: 50, borderRadius: 25, boxSizing: "border-box",
        border: `3px solid ${INK}`, background: solid ? INK : "transparent",
        color: solid ? "#fbf3e0" : "#2a1a26", opacity: solid ? 1 : 0.62,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily: `"${FONT}", Georgia, serif`, fontWeight: 600, fontSize: 19, letterSpacing: 2.0,
        flex: "0 0 196px",
      }}
    >
      {label}
    </div>
    <div style={{ flex: 1, ...serif, textAlign: "left", fontSize: size, lineHeight: 1.12 }}>{text}</div>
  </div>
);

/** four petals drifting down the sheet, well behind the sticker: ambience, not confetti */
const PETALS = [
  { x: 92, y0: 120, sp: 0.52, s: 66, rot: -12, op: 0.30 },
  { x: 948, y0: 780, sp: 0.40, s: 54, rot: 14, op: 0.24 },
  { x: 186, y0: 1420, sp: 0.60, s: 46, rot: 22, op: 0.20 },
  { x: 838, y0: 1860, sp: 0.46, s: 74, rot: -18, op: 0.26 },
];

export const EmojiRosaShort: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const fontReady = useCaptionFont();
  const paper = useMemo(() => paperUrl(1080, 1920), []);
  const petal = useMemo(() => petalUrl(120), []);

  const card = cardAt(f);
  // the hook is pre-rolled 12 frames: frame 0 must already read as a thumbnail, not an empty sheet
  const lead = card.kind === "hook" ? 12 : 0;
  const local = f - card.from + lead;
  const lf = f + lead;

  const readIdx = CARDS.filter((c) => c.kind === "read").findIndex((c) => c.id === card.id);
  const accent = card.accent;

  const pe = backOut(local / 9);
  const panelS = 0.965 + 0.035 * pe;
  const panelY = 18 * (1 - easeOut(local / 7));
  const labelS = 0.9 + 0.1 * backOut(local / 8);

  // the reaction hit: a damped three-beat shake that only exists on the close
  const st = f - CARDS[CARDS.length - 1].from;
  const shake = card.kind === "close" && st >= 2 ? Math.sin(st * 1.9) * 11 * Math.exp(-st / 9) * clamp01((st - 2) / 3) : 0;
  const punch = card.kind === "close" && st >= 0 ? 1 + 0.010 * Math.exp(-st / 7) : 1;

  if (!fontReady) return <AbsoluteFill style={{ background: "#f2e2c6" }} />;

  const longCtx = card.ctx.length > 27;

  return (
    <AbsoluteFill style={{ background: "#f2e2c6", overflow: "hidden" }}>
      <img
        src={paper}
        style={{
          position: "absolute", left: -24, top: -40, width: 1128, height: 2000,
          transform: `translate(${Math.sin(t * 0.16) * 9}px, ${Math.cos(t * 0.12) * 11}px) scale(1.01)`,
        }}
      />

      {/* the context tone: a wash that says "different situation" before a single word is read */}
      {card.wash && (
        <div
          style={{
            position: "absolute", inset: -40, background: card.wash,
            opacity: clamp01(local / 8),
          }}
        />
      )}

      {/* drifting petals */}
      <div style={{ position: "absolute", inset: 0 }}>
        {PETALS.map((p, i) => {
          const y = ((p.y0 + f * p.sp) % 2100) - 120;
          const x = p.x + Math.sin((f + i * 40) / 62) * 24;
          const rot = p.rot + Math.sin((f + i * 30) / 54) * 16;
          return (
            <img
              key={i}
              src={petal}
              style={{
                position: "absolute", left: x, top: y, width: p.s, height: p.s,
                transform: `rotate(${rot}deg)`, opacity: p.op,
              }}
            />
          );
        })}
      </div>

      <div style={{ position: "absolute", inset: 0, transform: `translateX(${shake}px) rotate(${shake * 0.05}deg) scale(${punch})`, transformOrigin: "50% 55%" }}>
        {/* soft light behind the sticker, tinted by the card's accent */}
        <div
          style={{
            position: "absolute", left: 170, top: heroTop + 40, width: 740, height: 640,
            background: `radial-gradient(closest-side, ${accent}3d, ${accent}00 100%)`,
            opacity: 0.75, transform: `rotate(${card.tilt * 1.6}deg)`,
          }}
        />

        {/* kicker */}
        <div style={{ position: "absolute", top: 104, left: 0, width: 1080, ...serif, fontSize: 31, letterSpacing: 7.5, opacity: 0.52 }}>
          LA ROSA EN WHATSAPP
        </div>
        <div style={{ position: "absolute", top: 158, left: 400, width: 280, height: 2, background: INK, opacity: 0.16 }} />

        {/* five readings, five pips: the progress and the count in one line */}
        {card.kind === "read" && (
          <div style={{ position: "absolute", top: 182, left: 0, width: 1080, height: 62, display: "flex", alignItems: "center", justifyContent: "center", gap: 13 }}>
            {CARDS.filter((c) => c.kind === "read").map((c, i) => {
              const on = i === readIdx;
              const past = i < readIdx;
              const w = on ? 52 : 16;
              return (
                <div
                  key={c.id}
                  style={{
                    width: w, height: 16, borderRadius: 8,
                    background: on ? accent : INK,
                    border: `2px solid ${INK}`,
                    boxSizing: "border-box",
                    opacity: on ? 1 : past ? 0.45 : 0.2,
                    transform: on ? `scaleY(${1.25 + 0.08 * Math.exp(-((((local - 4) / 30) % 1.9) ** 2) / 0.02)})` : "none",
                  }}
                />
              );
            })}
          </div>
        )}

        <Sticker f={f} from={card.from - lead} tilt={card.tilt} beatAmt={card.kind === "close" ? 0.5 : 1} />

        {/* label above the reading card */}
        <div
          style={{
            position: "absolute", top: 980, left: 0, width: 1080, height: 74,
            display: "flex", alignItems: "center", justifyContent: "center", gap: 18,
            transform: `scale(${labelS})`, transformOrigin: "50% 50%",
          }}
        >
          <span style={{ width: 24, height: 24, borderRadius: 12, background: accent, border: `4px solid ${INK}`, display: "inline-block", boxSizing: "border-box" }} />
          <span style={{ ...serif, fontSize: card.name.length > 10 ? 46 : 58, letterSpacing: card.name.length > 10 ? 6 : 9 }}>
            {card.name}
          </span>
        </div>

        {/* caption / reading card */}
        <div
          style={{
            position: "absolute", left: 40, top: 1068, width: 1000, height: 434, boxSizing: "border-box",
            background: card.bg ?? "#fbf3e0", border: `5px solid ${INK}`, borderRadius: 32,
            boxShadow: "0 14px 0 rgba(36,23,38,0.13), 0 34px 60px rgba(92,56,30,0.13)",
            transform: `translateY(${panelY}px) scale(${panelS})`, transformOrigin: "50% 60%",
            overflow: "hidden",
          }}
        >
          <div style={{ position: "absolute", inset: 14, border: "2px solid rgba(36,23,38,0.10)", borderRadius: 22 }} />
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: card.kind === "read" ? "space-between" : "center", padding: card.kind === "read" ? "54px 44px 58px" : "0 48px" }}>
            {card.kind === "read" ? (
              <>
                <div style={{ opacity: lineIn(lf, card, 0), transform: `translateY(${14 * (1 - lineIn(lf, card, 0))}px)`, width: "100%" }}>
                  <Row label="CONTEXTO" text={card.ctx} solid={false} size={longCtx ? 36 : 40} />
                </div>
                <div style={{ width: "100%", height: 2, background: INK, opacity: 0.12 }} />
                <div style={{ opacity: lineIn(lf, card, 1), transform: `translateY(${14 * (1 - lineIn(lf, card, 1))}px)`, width: "100%" }}>
                  <Row label="SE LEE" text={card.read} solid size={card.read.length > 24 ? 38 : 44} />
                </div>
              </>
            ) : (
              (card.lines ?? []).map((ln, i) => {
                const a = lineIn(lf, card, i);
                return (
                  <div
                    key={ln}
                    style={{
                      ...serif, fontSize: card.size, lineHeight: 1.14,
                      marginTop: i && card.gap ? card.gap : 0,
                      opacity: a,
                      transform: `translateY(${18 * (1 - a)}px) scale(${0.985 + 0.015 * a})`,
                    }}
                  >
                    {ln}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* the honest footnote: what the sources actually say */}
        <div style={{ position: "absolute", top: 1560, left: 0, width: 1080, ...serif, fontSize: 26, fontStyle: "italic", fontWeight: 400, opacity: 0.44, letterSpacing: 0.4 }}>
          Fuentes: Emojipedia, China Daily y fsymbols.
        </div>
      </div>

      {/* bottom fade + a hairline of progress, both inside the safe area */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 170, background: "linear-gradient(to top, rgba(120,80,40,0.12), rgba(120,80,40,0))" }} />
      <div style={{ position: "absolute", left: 0, bottom: 0, height: 4, width: Math.max(2, (f / (TOTAL - 1)) * 1080), background: INK, opacity: 0.22 }} />
    </AbsoluteFill>
  );
};
