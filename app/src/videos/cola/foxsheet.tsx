// Local-only pose sheet for the fox card (composition FoxSheet, not part of the film):
// five poses at 0.5 design scale + a head close-up, so the drawing can be checked before it enters the 3D scene.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, continueRender, delayRender } from "remotion";
import { Pen } from "./toon";
import { foxSide, FoxPose } from "./fox";

const W = 1080, H = 1920;
const POSES: { name: string; pose: FoxPose }[] = [
  { name: "stand / neutral", pose: { expr: "neutral", tail: 0, arm: "down" } },
  { name: "curious (looks up)", pose: { expr: "curious", headTilt: 26, tail: 14, arm: "down" } },
  { name: "crouch / determined", pose: { expr: "determined", hip: 520, lean: 14, headTilt: 30, legs: "crouch", tail: -18, arm: "back" } },
  { name: "leap / reach", pose: { expr: "strain", hip: 640, lean: 10, headTilt: 18, legs: "tuck", arm: "reach", armK: 1, tail: 34 } },
  { name: "sit / panting", pose: { expr: "pant", hip: 500, lean: -6, headTilt: -16, legs: "sit", tail: -34, arm: "down", tongue: true, pant: 0.6, earBack: 0.5 } },
];

export const FoxSheet: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [handle] = React.useState(() => delayRender("fox sheet"));
  useLayoutEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const g = cv.getContext("2d")!;
    g.fillStyle = "#efe4cd";
    g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(36,23,38,0.15)";
    g.lineWidth = 2;
    POSES.forEach((p, i) => {
      const cx = (i % 2) * 540, cy = Math.floor(i / 2) * 640;
      g.strokeRect(cx + 8, cy + 8, 524, 624);
      g.save();
      g.translate(cx + 110, cy + 30);
      g.scale(0.5, 0.5);
      foxSide(new Pen(g), p.pose);
      g.restore();
      g.fillStyle = "#241726";
      g.font = "600 28px Georgia";
      g.fillText(p.name, cx + 20, cy + 610);
    });
    // head close-up of the disdain face
    const cx = 540, cy = 1280;
    g.strokeRect(cx + 8, cy + 8, 524, 624);
    g.save();
    g.translate(cx + 300 - 366 * 1.32, cy + 330 - 330 * 1.32);
    g.scale(1.32, 1.32);
    foxSide(new Pen(g), { expr: "disdain", headTilt: 12, legs: "stand", tail: 20, arm: "hip" });
    g.restore();
    g.fillStyle = "#241726";
    g.font = "600 28px Georgia";
    g.fillText("disdain, close", cx + 20, cy + 610);
    continueRender(handle);
  }, [handle]);
  return <AbsoluteFill style={{ background: "#efe4cd" }}><canvas ref={ref} width={W} height={H} /></AbsoluteFill>;
};
