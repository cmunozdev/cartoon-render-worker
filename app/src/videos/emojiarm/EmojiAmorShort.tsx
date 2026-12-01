// EmojiAmorShort - "Emojis de amor según lo que sientes", 1080x1920, 30 fps, 685 frames = 22.833 s.
// round(22.848435 * 30) = 685, retimed to the Orozco narration; the score and SFX live in the
// master.wav that is muxed after the render (the composition itself stays silent).
//
// Sticker-on-warm-paper format, inherited from EmojiMalShort / EmojiHeartsShort: every emoji is drawn by
// the engine's Pen (love.ts), never a system emoji font. Eight hard cuts (hook, six emojis ordered from
// cariño to pasión, close), one caption card per emoji, an intensity meter that fills one step per card,
// and three micro-movements: a 10-frame overshoot entry, a slow breath and a damped shake on the close.
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { INK } from "../fabula/toon";
import { LOVE_IDS, LOVE_META, loveUrl, type LoveId } from "./love";
import { paperUrl } from "./paper";
import { CARDS, TOTAL, cardAt, clamp01, easeOut, backOut, lineIn } from "./story";

export const EMOJIARM_FRAMES = TOTAL;

const FONT = "EmojiAmorSerif";

const useCaptionFont = () => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("emoji amor font"));
  useEffect(() => {
    const st = document.createElement("style");
    st.textContent = `@font-face{font-family:"${FONT}";src:url("${staticFile("emojiarm/fonts/Lora.ttf")}") format("truetype");font-weight:400 700;font-display:block;}`;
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
const heroTop = 268;

/** one sticker: entry pop, a slow breath, and its own double heartbeat */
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

/** the intensity meter: six bars of rising height, filled one per card */
const Meter: React.FC<{ level: number; local: number }> = ({ level, local }) => {
  const H = [26, 36, 46, 56, 66, 80];
  const W = 74, GAP = 12, X0 = 298;
  return (
    <div style={{ position: "absolute", top: 148, left: 0, width: 1080, height: 104 }}>
      <div
        style={{
          position: "absolute", left: 78, top: 0, width: 196, height: 88,
          display: "flex", alignItems: "center", justifyContent: "flex-start",
          ...serif, fontSize: 20, letterSpacing: 4.2, opacity: 0.5,
        }}
      >
        INTENSIDAD
      </div>
      {LOVE_IDS.map((id, i) => {
        const lit = level >= i + 1;
        const isNew = level === i + 1;
        const pop = isNew ? backOut(local / 9) : 1;
        const h = H[i] * (lit ? 0.34 + 0.66 * pop : 0.56);
        const accent = LOVE_META[id].accent;
        return (
          <div key={id} style={{ position: "absolute", left: X0 + i * (W + GAP), bottom: 14, width: W, height: H[i] }}>
            <div
              style={{
                position: "absolute", bottom: 0, width: W, height: h,
                background: lit ? accent : "rgba(36,23,38,0.055)",
                border: `3px solid ${lit ? INK : "rgba(36,23,38,0.20)"}`,
                borderRadius: 7, boxSizing: "border-box",
                boxShadow: lit ? "inset 0 -6px 0 rgba(36,23,38,0.10)" : "none",
              }}
            />
          </div>
        );
      })}
      <div style={{ position: "absolute", left: X0 - 4, top: 96, width: 6 * (W + GAP) - GAP + 8, height: 2, background: INK, opacity: 0.14 }} />
      <div style={{ position: "absolute", right: 76, top: 18, ...serif, fontSize: 42, letterSpacing: 1, opacity: level ? 0.85 : 0.32 }}>
        {level}
        <span style={{ fontSize: 24, opacity: 0.55 }}>/6</span>
      </div>
    </div>
  );
};

const GRID = [
  { dx: -300, dy: -210 }, { dx: 0, dy: -210 }, { dx: 300, dy: -210 },
  { dx: -300, dy: 150 }, { dx: 0, dy: 150 }, { dx: 300, dy: 150 },
];

export const EmojiAmorShort: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const fontReady = useCaptionFont();
  const paper = useMemo(() => paperUrl(1080, 1920), []);
  const big = useMemo(() => {
    const o = {} as Record<LoveId, string>;
    for (const id of LOVE_IDS) o[id] = loveUrl(id, 900);
    return o;
  }, []);

  const card = cardAt(f);
  // the hook is pre-rolled 12 frames: frame 0 must already read as a thumbnail, not as an empty sheet
  const lead = card.kind === "hook" ? 12 : 0;
  const local = f - card.from + lead;
  const lf = f + lead;
  const accent = card.emoji ? LOVE_META[card.emoji].accent : "#d9a441";

  const pe = backOut(local / 9);
  const panelS = 0.965 + 0.035 * pe;
  const panelY = 18 * (1 - easeOut(local / 7));
  const labelS = 0.9 + 0.1 * backOut(local / 8);

  // the reaction hit: a damped three-beat shake that only exists on the close
  const st = f - CARDS[CARDS.length - 1].from;
  const shake = card.kind === "close" && st >= 2 ? Math.sin(st * 1.9) * 11 * Math.exp(-st / 9) * clamp01((st - 2) / 3) : 0;
  const punch = card.kind === "close" && st >= 0 ? 1 + 0.010 * Math.exp(-st / 7) : 1;

  if (!fontReady) return <AbsoluteFill style={{ background: "#f2e2c6" }} />;

  return (
    <AbsoluteFill style={{ background: "#f2e2c6", overflow: "hidden" }}>
      <img
        src={paper}
        style={{
          position: "absolute", left: -24, top: -40, width: 1128, height: 2000,
          transform: `translate(${Math.sin(t * 0.16) * 9}px, ${Math.cos(t * 0.12) * 11}px) scale(1.01)`,
        }}
      />

      <div style={{ position: "absolute", inset: 0, transform: `translateX(${shake}px) rotate(${shake * 0.05}deg) scale(${punch})`, transformOrigin: "50% 55%" }}>
        {/* soft light behind the sticker, tinted by the emoji */}
        <div
          style={{
            position: "absolute", left: 170, top: heroTop + 40, width: 740, height: 640,
            background: `radial-gradient(closest-side, ${accent}3d, ${accent}00 100%)`,
            opacity: 0.75, transform: `rotate(${card.tilt * 1.6}deg)`,
          }}
        />

        {/* kicker */}
        <div style={{ position: "absolute", top: 88, left: 0, width: 1080, ...serif, fontSize: 30, letterSpacing: 7.5, opacity: 0.55 }}>
          EMOJIS DE AMOR
        </div>
        <div style={{ position: "absolute", top: 138, left: 400, width: 280, height: 2, background: INK, opacity: 0.16 }} />

        <Meter level={card.level} local={local} />

        {/* the hero(es) */}
        {card.kind === "hook" ? (
          <>
            <Sticker src={big.dos} f={f} from={card.from - lead} tilt={-8} scale={0.52} dx={-300} dy={10} z={1} beatAmt={0.7} />
            <Sticker src={big.flechazo} f={f} from={card.from - lead + 5} tilt={2} scale={0.52} dx={0} dy={-18} z={2} beatAmt={0.7} />
            <Sticker src={big.fuego} f={f} from={card.from - lead + 2} tilt={7} scale={0.52} dx={300} dy={10} z={3} beatAmt={0.7} />
          </>
        ) : card.kind === "close" ? (
          <>
            {LOVE_IDS.map((id, i) => (
              <Sticker
                key={id} src={big[id]} f={f} from={card.from + i * 2}
                tilt={(i % 2 ? 5 : -5) + card.tilt} scale={0.36} dx={GRID[i].dx} dy={GRID[i].dy}
                z={i} beatAmt={0.45}
              />
            ))}
          </>
        ) : (
          <Sticker src={big[card.emoji!]} f={f} from={card.from} tilt={card.tilt} />
        )}

        {/* label above the card */}
        {card.kind === "emoji" && (
          <div
            style={{
              position: "absolute", top: 1004, left: 0, width: 1080, height: 74,
              display: "flex", alignItems: "center", justifyContent: "center", gap: 18,
              transform: `scale(${labelS})`, transformOrigin: "50% 50%",
            }}
          >
            <span style={{ width: 24, height: 24, borderRadius: 12, background: accent, border: `4px solid ${INK}`, display: "inline-block", boxSizing: "border-box" }} />
            <span style={{ ...serif, fontSize: card.name.length > 12 ? 42 : 58, letterSpacing: card.name.length > 12 ? 4 : 9 }}>
              {card.name}
            </span>
          </div>
        )}

        {/* caption card */}
        <div
          style={{
            position: "absolute", left: 40, top: 1090, width: 1000, height: 404, boxSizing: "border-box",
            background: "#fbf3e0", border: `5px solid ${INK}`, borderRadius: 32,
            boxShadow: "0 14px 0 rgba(36,23,38,0.13), 0 34px 60px rgba(92,56,30,0.13)",
            transform: `translateY(${panelY}px) scale(${panelS})`, transformOrigin: "50% 60%",
            overflow: "hidden",
          }}
        >
          <div style={{ position: "absolute", inset: 14, border: "2px solid rgba(36,23,38,0.10)", borderRadius: 22 }} />
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "0 48px" }}>
            {card.kind === "emoji" ? (
              <>
                <div
                  style={{
                    opacity: lineIn(lf, card, 0),
                    transform: `translateY(${12 * (1 - lineIn(lf, card, 0))}px)`,
                    display: "flex", alignItems: "center", gap: 14, marginBottom: 18,
                  }}
                >
                  <span style={{ width: 16, height: 16, borderRadius: 8, background: accent, border: `3px solid ${INK}`, boxSizing: "border-box", display: "inline-block" }} />
                  <span style={{ ...serif, fontSize: 21, letterSpacing: 3.4, opacity: 0.72 }}>
                    NIVEL {card.level} / 6 · {card.levelLabel}
                  </span>
                </div>
                <div
                  style={{
                    ...serif, fontSize: (card.big ?? "").length > 30 ? 44 : 52, lineHeight: 1.1,
                    opacity: lineIn(lf, card, 1),
                    transform: `translateY(${14 * (1 - lineIn(lf, card, 1))}px) scale(${0.985 + 0.015 * lineIn(lf, card, 1)})`,
                  }}
                >
                  {card.big}
                </div>
                <div style={{ width: 120, height: 2, background: INK, opacity: 0.14 * lineIn(lf, card, 2), margin: "20px 0 16px" }} />
                <div
                  style={{
                    ...serif, fontWeight: 400, fontStyle: "italic", fontSize: 24, opacity: 0.48 * lineIn(lf, card, 2),
                    transform: `translateY(${8 * (1 - lineIn(lf, card, 2))}px)`,
                  }}
                >
                  {card.note}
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

        {/* the honest footnote: this is what the sources say, not folklore */}
        <div style={{ position: "absolute", top: 1524, left: 0, width: 1080, ...serif, fontSize: 25, fontStyle: "italic", fontWeight: 400, opacity: 0.44, letterSpacing: 0.4 }}>
          Fuentes: Emojipedia, El País y Dictionary.com.
        </div>
      </div>

      {/* bottom fade + a hairline of progress, both inside the safe area */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 170, background: "linear-gradient(to top, rgba(120,80,40,0.12), rgba(120,80,40,0))" }} />
      <div style={{ position: "absolute", left: 0, bottom: 0, height: 4, width: Math.max(2, (f / (TOTAL - 1)) * 1080), background: INK, opacity: 0.22 }} />
    </AbsoluteFill>
  );
};
