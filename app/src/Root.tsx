import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { FoxSheet } from "./videos/fabula/foxsheet";
import { FabulaShort, FABULA_FRAMES } from "./videos/fabula/Fabula";
import { CuervoShort, CUERVO_FRAMES } from "./videos/cuervo/Cuervo";
import { EmojiHeartsShort, EMOJIHEARTS_FRAMES } from "./videos/emojihearts/EmojiHeartsShort";
import { EmojiMalShort, EMOJIMAL_FRAMES } from "./videos/emojimal/EmojiMalShort";

/**
 * Compositions:
 *   BridgeShort  - the engine's reference short (untouched).
 *   FabulaShort  - "La zorra y las uvas", 1080x1920, 30 fps, 1139 frames = 37.967 s (voice 37.941 s).
 *   CuervoShort  - "La zorra y el cuervo", 1080x1920, 30 fps, 1144 frames = 38.133 s (voice 38.127 s).
 *   EmojiHeartsShort - "los corazones de WhatsApp por color", 1080x1920, 30 fps, 518 frames = 17.267 s.
 *   EmojiMalShort - "emojis que usas mal todos los días", 1080x1920, 30 fps, 592 frames = 19.733 s.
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
    <Composition
      id="CuervoShort"
      component={CuervoShort}
      durationInFrames={CUERVO_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition id="FoxSheet" component={FoxSheet} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition
      id="EmojiHeartsShort"
      component={EmojiHeartsShort}
      durationInFrames={EMOJIHEARTS_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="EmojiMalShort"
      component={EmojiMalShort}
      durationInFrames={EMOJIMAL_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
  </>
);
