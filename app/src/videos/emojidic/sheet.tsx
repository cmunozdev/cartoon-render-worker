// QA sheet: the six drawings of the dictionary short, large, on the same paper. One frame, no text,
// so a single still shows whether every silhouette reads as its emoji before any card is rendered.
import React, { useMemo } from "react";
import { AbsoluteFill } from "remotion";
import { EMOJI_IDS, emojiUrl } from "./emojis";
import { paperUrl } from "./paper";

const CELL = 420;
const POS = [
  { x: 110, y: 170 }, { x: 550, y: 170 },
  { x: 110, y: 690 }, { x: 550, y: 690 },
  { x: 110, y: 1210 }, { x: 550, y: 1210 },
];

export const EmojiDicSheet: React.FC = () => {
  const paper = useMemo(() => paperUrl(1080, 1920), []);
  const imgs = useMemo(() => {
    const o = {} as Record<string, string>;
    for (const id of EMOJI_IDS) o[id] = emojiUrl(id, CELL);
    return o;
  }, []);
  return (
    <AbsoluteFill style={{ background: "#f2e2c6" }}>
      <img src={paper} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920 }} />
      {EMOJI_IDS.map((id, i) => (
        <img key={id} src={imgs[id]} width={CELL} height={CELL} style={{ position: "absolute", left: POS[i].x, top: POS[i].y }} />
      ))}
    </AbsoluteFill>
  );
};
