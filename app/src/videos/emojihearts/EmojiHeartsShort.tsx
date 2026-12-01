// EmojiHeartsShort - "Los corazones de WhatsApp por color", 1080x1920, 30 fps, 518 frames = 17.267 s.
// Voice 17.275646 s (Orozco); picture retimed to the faster-whisper word times so each cut lands on its colour.
//
// Sticker-on-warm-paper format: every heart is drawn by the engine's Pen (hearts.ts), never a system emoji
// font. Eight hard cuts (hook, six colors, myth-busting closer), one big caption card, a mini-heart strip that
// doubles as the progress bar, and two micro-movements: a 10-frame overshoot entry and a double heartbeat.
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { INK } from "../fabula/toon";
import { COLORS, COLOR_IDS, heartUrl, type ColorId } from "./hearts";
import { paperUrl } from "./paper";
import { CARDS, TOTAL, cardAt, clamp01, easeOut, backOut, lineIn } from "./story";

export const EMOJIHEARTS_FRAMES = TOTAL;

const FONT = "HeartsSerif";

const useCaptionFont = () => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("emoji-hearts font"));
  useEffect(() => {
    const st = document.createElement("style");
    st.textContent = `@font-face{font-family:"${FONT}";src:url("${staticFile("emojihearts/fonts/Lora.ttf")}") format("truetype");font-weight:400 700;font-display:block;}`;
    document.head.appendChild(st);
    let done = false;
    const fin = () => { if (!done) { done = true; setReady(true); continueRender(handle); } };
    document.fonts.load(`600 84px ${FONT}`).then(fin).catch(fin);
    setTimeout(fin, 2500);
    return () => { document.head.removeChild(st); };
  }, [handle]);
  return ready;
};

const serif: React.CSSProperties = {
  fontFamily: `"${FONT}", Georgia, serif`,
  color: "#2a1a26",
  fontWeight: 600,
  fontKerning: "normal",
  textAlign: "center",
};

const heroBox = 740;
const heroTop = 264;

/** one heart sticker, with its own entry pop, heartbeat and damped settle */
const Sticker: React.FC<{
  src: string;
  f: number;
  from: number;
  tilt: number;
  scale?: number;
  dx?: number;
  dy?: number;
  z?: number;
  beatAmt?: number;
}> = ({ src, f, from, tilt, scale = 1, dx = 0, dy = 0, z = 1, beatAmt = 1 }) => {
  const local = Math.max(0, f - from);
  const e = backOut(local / 10);
  const enter = easeOut(local / 8);
  // one double heartbeat per card, measured from the cut so every card gets its own
  const bp = (((local - 8) / 30 + 1.9) % 1.9) / 1.9;
  const g = (c: number, w: number) => Math.exp(-((bp - c) ** 2) / (2 * w * w));
  const beat = g(0.05, 0.045) + 0.55 * g(0.21, 0.055);
  const breathe = 0.007 * Math.sin((2 * Math.PI * local) / 30 / 3.4);
  const s = (0.72 + 0.28 * e) * scale * (1 + breathe + 0.042 * beat * beatAmt);
  const sx = s * (1 + 0.013 * beat * beatAmt);
  const sy = s * (1 - 0.009 * beat * beatAmt);
  const wob = Math.sin(local * 0.85) * 1.9 * Math.exp(-local / 7);
  const rot = tilt + (tilt >= 0 ? 10 : -10) * (1 - enter) + wob;
  return (
    <div
      style={{
        position: "absolute",
        left: 540 - heroBox / 2 + dx,
        top: heroTop + dy,
        width: heroBox,
        height: heroBox,
        zIndex: z,
        transform: `translateY(${54 * (1 - enter)}px) rotate(${rot}deg) scale(${sx}, ${sy})`,
        opacity: clamp01(local / 3),
        filter: "drop-shadow(0 26px 24px rgba(86,46,24,0.25)) drop-shadow(0 4px 6px rgba(86,46,24,0.12))",
      }}
    >
      <img src={src} width={heroBox} height={heroBox} style={{ display: "block", width: heroBox, height: heroBox }} />
    </div>
  );
};

export const EmojiHeartsShort: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const fontReady = useCaptionFont();
  const paper = useMemo(() => paperUrl(1080, 1920), []);
  const big = useMemo(() => {
    const o = {} as Record<ColorId, string>;
    for (const id of Object.keys(COLORS) as ColorId[]) o[id] = heartUrl(id, 900);
    return o;
  }, []);
  const mini = useMemo(() => {
    const o = {} as Record<ColorId, string>;
    for (const id of Object.keys(COLORS) as ColorId[]) o[id] = heartUrl(id, 180);
    return o;
  }, []);

  const card = cardAt(f);
  // the hook is pre-rolled 12 frames: frame 0 must already read as a thumbnail, not as an empty sheet
  const lead = card.kind === "hook" ? 12 : 0;
  const local = f - card.from + lead;
  const lf = f + lead;
  const activeIdx = card.color ? COLOR_IDS.indexOf(card.color) : -1;
  const accent = card.color ? COLORS[card.color].base : "#d9a441";

  // panel + label get their own small pop so the cut feels stamped, not switched
  const pe = backOut(local / 9);
  const panelS = 0.965 + 0.035 * pe;
  const panelY = 18 * (1 - easeOut(local / 7));
  const labelS = 0.9 + 0.1 * backOut(local / 8);

  if (!fontReady) return <AbsoluteFill style={{ background: "#f2e2c6" }} />;

  return (
    <AbsoluteFill style={{ background: "#f2e2c6", overflow: "hidden" }}>
      {/* paper: slow drift, never enough to move the layout */}
      <img
        src={paper}
        style={{
          position: "absolute",
          left: -24,
          top: -40,
          width: 1128,
          height: 2000,
          transform: `translate(${Math.sin(t * 0.16) * 9}px, ${Math.cos(t * 0.12) * 11}px) scale(1.01)`,
        }}
      />

      {/* the color's own light behind the sticker: soft, not a filled shape */}
      <div
        style={{
          position: "absolute",
          left: 170,
          top: heroTop + 40,
          width: 740,
          height: 640,
          background: `radial-gradient(closest-side, ${accent}3d, ${accent}00 100%)`,
          opacity: 0.75,
          transform: `rotate(${card.tilt * 1.6}deg)`,
        }}
      />

      {/* kicker */}
      <div style={{ position: "absolute", top: 106, left: 0, width: 1080, ...serif, fontSize: 31, letterSpacing: 7.5, opacity: 0.52 }}>
        LOS CORAZONES DE WHATSAPP
      </div>
      <div style={{ position: "absolute", top: 158, left: 400, width: 280, height: 2, background: INK, opacity: 0.16 }} />

      {/* mini-heart strip: the palette, the progress and the color preview in one line */}
      <div style={{ position: "absolute", top: 176, left: 0, width: 1080, height: 96, display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }}>
        {COLOR_IDS.map((id, i) => {
          const on = i === activeIdx;
          const past = activeIdx >= 0 && i < activeIdx;
          const s = on ? 1.3 * (1 + 0.05 * Math.exp(-((((local - 4) / 30) % 1.9) ** 2) / 0.02)) : 1;
          return (
            <div key={id} style={{ width: 86, height: 86, opacity: on ? 1 : past ? 0.55 : 0.4, transform: `scale(${s})`, transformOrigin: "50% 60%" }}>
              <img src={mini[id]} width={86} height={86} style={{ display: "block", width: 86, height: 86 }} />
            </div>
          );
        })}
      </div>

      {/* the hero(es) */}
      {card.kind === "hook" ? (
        <>
          <Sticker src={big.naranja} f={f} from={card.from - lead} tilt={-14} scale={0.63} dx={-196} dy={52} z={1} beatAmt={0.7} />
          <Sticker src={big.morado} f={f} from={card.from - lead + 5} tilt={13} scale={0.6} dx={200} dy={46} z={2} beatAmt={0.7} />
          <Sticker src={big.rojo} f={f} from={card.from - lead + 2} tilt={0} scale={0.79} dy={-6} z={3} />
        </>
      ) : (
        <Sticker src={big[card.color as ColorId]} f={f} from={card.from} tilt={card.tilt} />
      )}

      {/* color name */}
      <div
        style={{
          position: "absolute", top: 986, left: 0, width: 1080, height: 74,
          display: "flex", alignItems: "center", justifyContent: "center", gap: 18,
          transform: `scale(${labelS})`, transformOrigin: "50% 50%",
        }}
      >
        <span style={{ width: 24, height: 24, borderRadius: 12, background: accent, border: `4px solid ${INK}`, display: "inline-block", boxSizing: "border-box" }} />
        <span style={{ ...serif, fontSize: card.label.length > 12 ? 38 : 62, letterSpacing: card.label.length > 12 ? 5 : 9 }}>
          {card.label}
        </span>
      </div>

      {/* caption card */}
      <div
        style={{
          position: "absolute", left: 40, top: 1072, width: 1000, height: 430, boxSizing: "border-box",
          background: "#fbf3e0", border: `5px solid ${INK}`, borderRadius: 32,
          boxShadow: "0 14px 0 rgba(36,23,38,0.13), 0 34px 60px rgba(92,56,30,0.13)",
          transform: `translateY(${panelY}px) scale(${panelS})`, transformOrigin: "50% 60%",
          overflow: "hidden",
        }}
      >
        <div style={{ position: "absolute", inset: 14, border: "2px solid rgba(36,23,38,0.10)", borderRadius: 22 }} />
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "0 46px" }}>
          {card.kind === "close" ? (
            <>
              <div style={{ ...serif, fontSize: card.size, lineHeight: 1.06, opacity: lineIn(lf, card, 0), transform: `translateY(${16 * (1 - lineIn(lf, card, 0))}px)` }}>
                {card.lines[0]}
              </div>
              <div style={{ ...serif, fontSize: 54, lineHeight: 1.1, marginTop: 14, display: "flex", alignItems: "center", gap: 12, opacity: lineIn(lf, card, 1), transform: `translateY(${16 * (1 - lineIn(lf, card, 1))}px)` }}>
                <span>{card.sub}</span>
                <img src={mini.negro} width={74} height={74} style={{ display: "block", width: 74, height: 74 }} />
              </div>
              <div style={{ ...serif, fontSize: 40, fontStyle: "italic", fontWeight: 400, opacity: 0.62 * lineIn(lf, card, 2), marginTop: 16, transform: `translateY(${12 * (1 - lineIn(lf, card, 2))}px)` }}>
                {card.note}
              </div>
            </>
          ) : (
            card.lines.map((ln, i) => {
              const a = lineIn(lf, card, i);
              return (
                <div
                  key={ln}
                  style={{
                    ...serif, fontSize: card.size, lineHeight: 1.1,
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

      {/* the honest footnote: no color is official */}
      <div style={{ position: "absolute", top: 1560, left: 0, width: 1080, ...serif, fontSize: 27, fontStyle: "italic", fontWeight: 400, opacity: 0.44, letterSpacing: 0.6 }}>
        Ningún color es oficial: es consenso de uso.
      </div>

      {/* bottom fade + a hairline of progress, both inside the safe area */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 170, background: "linear-gradient(to top, rgba(120,80,40,0.12), rgba(120,80,40,0))" }} />
      <div style={{ position: "absolute", left: 0, bottom: 0, height: 4, width: Math.max(2, (f / (TOTAL - 1)) * 1080), background: INK, opacity: 0.22 }} />
    </AbsoluteFill>
  );
};
