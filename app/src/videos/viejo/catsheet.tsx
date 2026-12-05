// Local-only pose sheet for the cat card (composition CatPoseSheet, not part of the film): the seated
// variants the "playing dead" beat needs, so the pose can be checked before it enters the 3D scene.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, continueRender, delayRender } from "remotion";
import { Pen } from "./toon";
import { catSide, CatPose } from "./cat";

const W = 1080, H = 1920;
const POSES: { name: string; pose: CatPose }[] = [
  { name: "sit hip600 arm hip", pose: { expr: "happy", blink: 1, legs: "sit", hip: 600, lean: 0, arm: "hip", tail: 8 } },
  { name: "sit hip660 arm hip", pose: { expr: "happy", blink: 1, legs: "sit", hip: 660, lean: 0, arm: "hip", tail: 8 } },
  { name: "sit hip720 arm hip", pose: { expr: "happy", blink: 1, legs: "sit", hip: 720, lean: 0, arm: "hip", tail: 8 } },
  { name: "sit hip660 arm down", pose: { expr: "happy", blink: 1, legs: "sit", hip: 660, lean: -4, arm: "down", tail: 8 } },
  { name: "tuck hip660 arm hip", pose: { expr: "happy", blink: 1, legs: "tuck", hip: 660, lean: 0, arm: "hip", tail: 4 } },
  { name: "open eye neutral", pose: { expr: "neutral", blink: 0, legs: "sit", hip: 660, lean: 0, arm: "hip", tail: 8, look: 0.8 } },
];

export const CatPoseSheet: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [handle] = React.useState(() => delayRender("cat sheet"));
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
      catSide(new Pen(g), p.pose);
      g.restore();
      g.fillStyle = "#241726";
      g.font = "600 28px Georgia";
      g.fillText(p.name, cx + 20, cy + 610);
    });
    continueRender(handle);
  }, [handle]);
  return <AbsoluteFill style={{ background: "#efe4cd" }}><canvas ref={ref} width={W} height={H} /></AbsoluteFill>;
};
