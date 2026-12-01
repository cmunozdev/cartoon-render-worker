// EmojiNegroShort - "El corazón negro: duelo, ironía o ya no te quiero", 1080x1920, 30 fps,
// 613 frames = 20.433 s. round(20.433560 * 30) = 613, retimed to the Orozco narration; the score and
// SFX live in the master.wav that is muxed after the render (the composition itself stays silent).
//
// Sticker-on-paper format inherited from EmojiMalShort: one drawn heart (hearts.ts, never a system emoji
// font), hard cuts, one caption card per reading with CONTEXTO + LECTURA, and a stamp that says out loud
// whether the reading is a DATO or FOLCLORE. Seven cards: hook, five readings, close.
// The mourning card is the only one on the night sheet: same heart, ashier rim, a candle beside it.
// Three micro-movements, as in the rest of the series: 10-frame overshoot, slow breath, two-beat pulse.
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { INK } from "../fabula/toon";
import { candleUrl, heartUrl, type HeartId } from "./hearts";
import { nightUrl, paperUrl } from "./paper";
import { CARDS, TOTAL, cardAt, clamp01, easeOut, backOut, lineIn } from "./story";

export const EMOJINEGRO_FRAMES = TOTAL;

const FONT = "EmojiNegroSerif";
const MINI = 5; // the five readings in the strip

const useCaptionFont = () => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("emojinegro font"));
  useEffect(() => {
    const st = document.createElement("style");
    st.textContent = `@font-face{font-family:"${FONT}";src:url("${staticFile("emojinegro/fonts/Lora.ttf")}") format("truetype");font-weight:400 700;font-display:block;}`;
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

const ACCENT: Record<string, string> = {
  hook: "#d9a441",
  luto: "#c79a5f",
  humor: "#e0a13c",
  estetica: "#9b83bd",
  amor: "#e8404f",
  mito: "#b0344a",
  cierre: "#d9a441",
};

/** the two palettes: the warm sheet and the mourning sheet */
const PAL = {
  papel: {
    bg: "#f2e2c6", panel: "#fbf3e0", line: INK, text: "#2a1a26",
    soft: "rgba(36,23,38,0.10)", shadow: "0 14px 0 rgba(36,23,38,0.13), 0 34px 60px rgba(92,56,30,0.13)",
    inner: "rgba(36,23,38,0.10)",
  },
  noche: {
    bg: "#171019", panel: "#241a2a", line: "#e6d5b6", text: "#f6ead2",
    soft: "rgba(246,234,210,0.16)", shadow: "0 14px 0 rgba(0,0,0,0.30), 0 34px 60px rgba(0,0,0,0.38)",
    inner: "rgba(246,234,210,0.12)",
  },
};

/** one heart sticker: entry pop, a slow breath, and its own double heartbeat */
const Sticker: React.FC<{
  src: string; f: number; from: number; tilt: number; scale?: number;
  dx?: number; dy?: number; z?: number; beatAmt?: number; glow?: string;
}> = ({ src, f, from, tilt, scale = 1, dx = 0, dy = 0, z = 1, beatAmt = 1, glow }) => {
  const local = Math.max(0, f - from);
  const e = backOut(local / 10);
  const enter = easeOut(local / 8);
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
        filter: glow
          ? `drop-shadow(0 26px 26px rgba(0,0,0,0.42)) drop-shadow(0 0 60px ${glow})`
          : "drop-shadow(0 26px 24px rgba(86,46,24,0.25)) drop-shadow(0 4px 6px rgba(86,46,24,0.12))",
      }}
    >
      <img src={src} width={heroBox} height={heroBox} style={{ display: "block", width: heroBox, height: heroBox }} />
    </div>
  );
};

/** a labelled row inside the caption card: CONTEXTO / LECTURA */
const Row: React.FC<{ label: string; text: string; solid: boolean; size: number; p: typeof PAL.papel }> = ({ label, text, solid, size, p }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 24, width: "100%" }}>
    <div
      style={{
        width: 196, height: 50, borderRadius: 25, boxSizing: "border-box",
        border: `3px solid ${p.line}`, background: solid ? p.line : "transparent",
        color: solid ? p.panel : p.text, opacity: solid ? 1 : 0.66,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily: `"${FONT}", Georgia, serif`, fontWeight: 600, fontSize: 21, letterSpacing: 2.2,
        flex: "0 0 196px",
      }}
    >
      {label}
    </div>
    <div style={{ flex: 1, ...serif, color: p.text, textAlign: "left", fontSize: size, lineHeight: 1.12 }}>{text}</div>
  </div>
);

export const EmojiNegroShort: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const fontReady = useCaptionFont();
  const paper = useMemo(() => paperUrl(1080, 1920), []);
  const night = useMemo(() => nightUrl(1080, 1920), []);
  const hero: Record<HeartId, string> = useMemo(() => ({ dia: heartUrl("dia", 900), noche: heartUrl("noche", 900) }), []);
  const mini = useMemo(() => ({ dia: heartUrl("dia", 200), noche: heartUrl("noche", 200) }), []);
  const candle = useMemo(() => candleUrl(460), []);

  const card = cardAt(f);
  // the hook is pre-rolled 12 frames: frame 0 must already read as a thumbnail, not as an empty sheet
  const lead = card.kind === "hook" ? 12 : 0;
  const local = f - card.from + lead;
  const lf = f + lead;
  const p = PAL[card.tone];
  const accent = ACCENT[card.id] ?? "#d9a441";
  const dark = card.tone === "noche";

  const useIndex = CARDS.filter((c) => c.kind === "use").findIndex((c) => c.id === card.id);
  const activeIdx = useIndex;

  const pe = backOut(local / 9);
  const panelS = 0.965 + 0.035 * pe;
  const panelY = 18 * (1 - easeOut(local / 7));
  const labelS = 0.9 + 0.1 * backOut(local / 8);

  // the reaction hit only exists on the close, as in the rest of the series
  const st = f - CARDS[CARDS.length - 1].from;
  const shake = card.kind === "close" && st >= 2 ? Math.sin(st * 1.9) * 11 * Math.exp(-st / 9) * clamp01((st - 2) / 3) : 0;
  const punch = card.kind === "close" && st >= 0 ? 1 + 0.010 * Math.exp(-st / 7) : 1;

  if (!fontReady) return <AbsoluteFill style={{ background: p.bg }} />;

  return (
    <AbsoluteFill style={{ background: p.bg, overflow: "hidden" }}>
      <img
        src={dark ? night : paper}
        style={{
          position: "absolute", left: -24, top: -40, width: 1128, height: 2000,
          transform: `translate(${Math.sin(t * 0.16) * 9}px, ${Math.cos(t * 0.12) * 11}px) scale(1.01)`,
        }}
      />

      <div style={{ position: "absolute", inset: 0, transform: `translateX(${shake}px) rotate(${shake * 0.05}deg) scale(${punch})`, transformOrigin: "50% 55%" }}>
        {/* soft light behind the sticker, tinted by the reading */}
        <div
          style={{
            position: "absolute", left: 170, top: heroTop + 40, width: 740, height: 640,
            background: `radial-gradient(closest-side, ${accent}${dark ? "3a" : "3d"}, ${accent}00 100%)`,
            opacity: 0.75, transform: `rotate(${card.tilt * 1.6}deg)`,
          }}
        />

        {/* kicker */}
        <div style={{ position: "absolute", top: 106, left: 0, width: 1080, ...serif, color: p.text, fontSize: 30, letterSpacing: 6.4, opacity: 0.52 }}>
          EL EMOJI QUE MÁS SE MALINTERPRETA
        </div>
        <div style={{ position: "absolute", top: 158, left: 400, width: 280, height: 2, background: p.line, opacity: 0.16 }} />

        {/* mini strip: the five readings as progress */}
        {card.kind !== "close" && (
          <div style={{ position: "absolute", top: 176, left: 0, width: 1080, height: 96, display: "flex", alignItems: "center", justifyContent: "center", gap: 22 }}>
            {Array.from({ length: MINI }).map((_, i) => {
              const on = i === activeIdx;
              const past = activeIdx >= 0 && i < activeIdx;
              const s = on ? 1.26 * (1 + 0.05 * Math.exp(-((((local - 4) / 30) % 1.9) ** 2) / 0.02)) : 1;
              return (
                <div key={i} style={{ width: 84, height: 84, opacity: on ? 1 : past ? (dark ? 0.66 : 0.56) : (dark ? 0.44 : 0.34), transform: `scale(${s})`, transformOrigin: "50% 60%" }}>
                  <img src={dark ? mini.noche : mini.dia} width={84} height={84} style={{ display: "block", width: 84, height: 84 }} />
                </div>
              );
            })}
          </div>
        )}

        {/* the candle is the mourning card's only prop: it is what makes the dark sheet a vigil */}
        {dark && (
          <div style={{ position: "absolute", left: 716, top: 548, width: 460, height: 460, zIndex: 1, opacity: 0.96, filter: "drop-shadow(0 0 46px rgba(240,170,80,0.34))" }}>
            <img src={candle} width={460} height={460} style={{ display: "block", width: 460, height: 460 }} />
          </div>
        )}

        {/* the hero */}
        {card.kind === "hook" ? (
          <Sticker src={hero.dia} f={f} from={card.from - lead} tilt={card.tilt} scale={1.0} z={2} />
        ) : card.kind === "close" ? (
          <Sticker src={hero.dia} f={f} from={card.from} tilt={card.tilt} scale={0.80} z={2} beatAmt={0.75} />
        ) : (
          <Sticker
            src={dark ? hero.noche : hero.dia}
            f={f} from={card.from} tilt={card.tilt}
            scale={0.98} z={2}
            glow={dark ? "rgba(240,170,80,0.28)" : undefined}
          />
        )}

        {/* label above the card */}
        <div
          style={{
            position: "absolute", top: 986, left: 0, width: 1080, height: 74,
            display: "flex", alignItems: "center", justifyContent: "center", gap: 18,
            transform: `scale(${labelS})`, transformOrigin: "50% 50%",
          }}
        >
          <span style={{ width: 24, height: 24, borderRadius: 12, background: accent, border: `4px solid ${p.line}`, display: "inline-block", boxSizing: "border-box" }} />
          <span style={{ ...serif, color: p.text, fontSize: card.name.length > 11 ? 44 : 58, letterSpacing: card.name.length > 11 ? 5 : 9 }}>
            {card.name}
          </span>
        </div>

        {/* caption card */}
        <div
          style={{
            position: "absolute", left: 40, top: 1072, width: 1000, height: 430, boxSizing: "border-box",
            background: p.panel, border: `5px solid ${p.line}`, borderRadius: 32,
            boxShadow: p.shadow,
            transform: `translateY(${panelY}px) scale(${panelS})`, transformOrigin: "50% 60%",
            overflow: "hidden",
          }}
        >
          <div style={{ position: "absolute", inset: 14, border: `2px solid ${p.inner}`, borderRadius: 22 }} />

          {/* the evidence stamp, the honest part of the format */}
          {card.stamp && (
            <div
              style={{
                position: "absolute", top: 8, right: 26, transform: "rotate(-5deg)",
                padding: "7px 20px 8px", borderRadius: 10,
                border: `3px solid ${card.stamp === "DATO" ? p.line : "#b0344a"}`,
                background: card.stamp === "DATO" ? p.line : "transparent",
                color: card.stamp === "DATO" ? p.panel : "#b0344a",
                fontFamily: `"${FONT}", Georgia, serif`, fontWeight: 600, fontSize: 23, letterSpacing: 3.4,
                zIndex: 3,
              }}
            >
              {card.stamp}
            </div>
          )}

          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: card.kind === "use" ? "space-between" : "center", padding: card.kind === "use" ? "58px 44px 60px" : "0 44px" }}>
            {card.kind === "use" ? (
              <>
                <div style={{ opacity: lineIn(lf, card, 0), transform: `translateY(${14 * (1 - lineIn(lf, card, 0))}px)`, width: "100%" }}>
                  <Row label="CONTEXTO" text={card.ctx!} solid={false} size={36} p={p} />
                </div>
                <div style={{ width: "100%", height: 2, background: p.line, opacity: 0.14 }} />
                <div style={{ opacity: lineIn(lf, card, 1), transform: `translateY(${14 * (1 - lineIn(lf, card, 1))}px)`, width: "100%" }}>
                  <Row label="LECTURA" text={card.read!} solid size={40} p={p} />
                </div>
              </>
            ) : (
              <>
                {(card.lines ?? []).map((ln, i) => {
                  const a = lineIn(lf, card, i);
                  return (
                    <div
                      key={ln}
                      style={{
                        ...serif, color: p.text, fontSize: card.size, lineHeight: 1.1,
                        opacity: a,
                        transform: `translateY(${18 * (1 - a)}px) scale(${0.985 + 0.015 * a})`,
                      }}
                    >
                      {ln}
                    </div>
                  );
                })}
                {card.sub && (() => {
                  const a = lineIn(lf, card, 3);
                  return (
                    <div style={{ ...serif, color: accent, fontSize: 48, fontStyle: "italic", fontWeight: 400, marginTop: 18, opacity: a, transform: `translateY(${14 * (1 - a)}px)` }}>
                      {card.sub}
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        </div>

        {/* the honest footnote */}
        <div style={{ position: "absolute", top: 1560, left: 0, width: 1080, ...serif, color: p.text, fontSize: 26, fontStyle: "italic", fontWeight: 400, opacity: 0.44, letterSpacing: 0.4 }}>
          Fuentes: Emojipedia, El Comercio e Infobae.
        </div>
      </div>

      {/* bottom fade + a hairline of progress, both inside the safe area */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 170, background: "linear-gradient(to top, rgba(120,80,40,0.12), rgba(120,80,40,0))" }} />
      <div style={{ position: "absolute", left: 0, bottom: 0, height: 4, width: Math.max(2, (f / (TOTAL - 1)) * 1080), background: p.line, opacity: 0.22 }} />
    </AbsoluteFill>
  );
};
