import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";

/**
 * Composition contract (from the skill):
 *   id BridgeShort, 1080x1920, 30 fps, duration = TOTAL frames of story.ts (2025 = 67.5 s).
 * The component takes no props: it reads its own timeline from story.ts and the
 * optional Remotion inputProps `{ post: { ink, lens, bloom, grade, grain, dpr } }`
 * toggles are test-only switches (all on by default).
 */
export const RemotionRoot: React.FC = () => (
  <Composition
    id="BridgeShort"
    component={BridgeShort}
    durationInFrames={BRIDGE_FRAMES}
    fps={30}
    width={1080}
    height={1920}
  />
);
