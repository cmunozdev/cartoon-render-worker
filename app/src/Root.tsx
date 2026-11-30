import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { FoxSheet } from "./videos/fabula/foxsheet";
import { FabulaShort, FABULA_FRAMES } from "./videos/fabula/Fabula";

/**
 * Compositions:
 *   BridgeShort  - the engine's reference short (untouched).
 *   FabulaShort  - "La zorra y las uvas", 1080x1920, 30 fps, 1139 frames = 37.967 s (voice 37.941 s).
 *   FoxSheet     - local pose sheet of the fox card (drawing check only).
 */
export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="BridgeShort"
      component={BridgeShort}
      durationInFrames={BRIDGE_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="FabulaShort"
      component={FabulaShort}
      durationInFrames={FABULA_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition id="FoxSheet" component={FoxSheet} durationInFrames={30} fps={30} width={1080} height={1920} />
  </>
);
