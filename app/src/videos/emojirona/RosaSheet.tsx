// Drawing check for the rose: the full sticker at 1:1-ish, plus the two sizes it has to survive
// (200 px in a chat, 120 px in a feed). One frame, no animation. Not part of the series.
import React, { useMemo } from "react";
import { AbsoluteFill } from "remotion";
import { INK } from "../fabula/toon";
import { paperUrl } from "./paper";
import { roseUrl } from "./rose";

export const RosaSheet: React.FC = () => {
  const paper = useMemo(() => paperUrl(1080, 1920), []);
  const big = useMemo(() => roseUrl(820), []);
  const mid = useMemo(() => roseUrl(200), []);
  const small = useMemo(() => roseUrl(120), []);
  return (
    <AbsoluteFill style={{ background: "#f2e2c6", overflow: "hidden" }}>
      <img src={paper} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920 }} />
      <img src={big} style={{ position: "absolute", left: 130, top: 250, width: 820, height: 820 }} />
      <img src={mid} style={{ position: "absolute", left: 90, top: 1250, width: 200, height: 200 }} />
      <img src={small} style={{ position: "absolute", left: 330, top: 1290, width: 120, height: 120 }} />
      <div style={{ position: "absolute", left: 0, top: 1520, width: 1080, textAlign: "center", fontFamily: "Georgia, serif", fontSize: 34, color: INK }}>
        rosa · 820 / 200 / 120 px
      </div>
    </AbsoluteFill>
  );
};
