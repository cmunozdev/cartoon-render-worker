// Local-only pose sheet for the crow card (composition CrowSheet, not part of the film):
// six poses + a head close-up with the beak open, so the drawing can be checked before it enters the 3D scene.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, continueRender, delayRender } from "remotion";
import { Pen } from "./toon";
import { crowSide, CrowPose } from "./crow";

const W = 1080, H = 1920;
const POSES: { name: string; pose: CrowPose }[] = [
  { name: "perched / neutral", pose: { expr: "neutral", puff: 0.05, tail: 0 } },
  { name: "proud", pose: { expr: "proud", puff: 0.4, tail: 8, headTilt: 6 } },
  { name: "chest fully puffed", pose: { expr: "smug", puff: 0.95, tail: 20, headTilt: 8, blink: 0 } },
  { name: "singing / beak open", pose: { expr: "sing", puff: 0.95, tail: 22, headTilt: 24, beak: 1 } },
  { name: "alarm", pose: { expr: "alarm", puff: 0.5, tail: 14, headTilt: -6, beak: 0.3, wing: 0.6 } },
  { name: "sad / defeated", pose: { expr: "sad", puff: 0.18, tail: -6, headTilt: -18, lookDown: 0.8, squash: 0.12 } },
];

export const CrowSheet: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [handle] = React.useState(() => delayRender("crow sheet"));
  useLayoutEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const g = cv.getContext("2d")!;
    g.fillStyle = "#cfe3f2";
    g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(36,23,38,0.15)";
    g.lineWidth = 2;
    POSES.forEach((p, i) => {
      const cx = (i % 2) * 540, cy = Math.floor(i / 2) * 620;
      g.strokeRect(cx + 8, cy + 8, 524, 604);
      g.save();
      g.translate(cx + 120, cy + 40);
      g.scale(0.5, 0.5);
      crowSide(new Pen(g), p.pose);
      g.restore();
      g.fillStyle = "#241726";
      g.font = "600 28px Georgia";
      g.fillText(p.name, cx + 20, cy + 590);
    });
    // head close-up, beak open, so the beak/eye read can be judged at size
    const cx = 20, cy = 1270;
    g.strokeRect(cx + 8, cy + 8, 1044, 604);
    g.save();
    g.translate(cx + 120 - 420 * 0.95, cy + 40 - 300 * 0.95);
    g.scale(0.95, 0.95);
    crowSide(new Pen(g), { expr: "sing", puff: 0.8, headTilt: 18, beak: 1, tail: 18 });
    g.restore();
    g.fillStyle = "#241726";
    g.font = "600 28px Georgia";
    g.fillText("head close-up, beak open", cx + 20, cy + 590);
    continueRender(handle);
  }, [handle]);
  return <AbsoluteFill style={{ background: "#cfe3f2" }}><canvas ref={ref} width={W} height={H} /></AbsoluteFill>;
};
