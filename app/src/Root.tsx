import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { FoxSheet } from "./videos/fabula/foxsheet";
import { FabulaShort, FABULA_FRAMES } from "./videos/fabula/Fabula";
import { CuervoShort, CUERVO_FRAMES } from "./videos/cuervo/Cuervo";
import { CrowSheet } from "./videos/cuervo/crowsheet";
import { GatoShort, GATO_FRAMES } from "./videos/gato/Gato";
import { RatonShort, RATON_FRAMES } from "./videos/raton/Raton";
import { AsambleaShort, ASAMBLEA_FRAMES } from "./videos/asamblea/Asamblea";
import { ViejoShort, VIEJO_FRAMES } from "./videos/viejo/Viejo";
import { CatPoseSheet } from "./videos/viejo/catsheet";
import { EmojiShort, EMOJI_FRAMES } from "./videos/emoji/EmojiShort";
import { EmojiHeartsShort, EMOJIHEARTS_FRAMES } from "./videos/emojihearts/EmojiHeartsShort";
import { EmojiMalShort, EMOJIMAL_FRAMES } from "./videos/emojimal/EmojiMalShort";
import { EmojiRosaShort, EMOJIROSA_FRAMES } from "./videos/emojirona/EmojiRosaShort";
import { RosaSheet } from "./videos/emojirona/RosaSheet";
import { EmojiAmorShort, EMOJIARM_FRAMES } from "./videos/emojiarm/EmojiAmorShort";
import { EmojiNegroShort, EMOJINEGRO_FRAMES } from "./videos/emojinegro/EmojiNegroShort";
import { EmojiDicShort, EMOJIDIC_FRAMES } from "./videos/emojidic/EmojiDicShort";
import { EmojiDicSheet } from "./videos/emojidic/sheet";
import { EmojiDailyShort, EMOJI_DAILY_FRAMES } from "./videos/emojidaily/EmojiDailyShort";
import { EmojiDailyThumb } from "./videos/emojidaily/thumb";
import { EMOJI_DAILY_DEFAULT_PROPS, dailyDuration } from "./videos/emojidaily/props";
import { EmojiThumb } from "./videos/emojihearts/thumb";
import { EmojiFocus } from "./videos/emojihearts/focus";
import { EmojiThumbMal } from "./videos/emojimal/thumb_mal";

/**
 * Compositions:
 *   BridgeShort  - the engine's reference short (untouched).
 *   FabulaShort  - "La zorra y las uvas", 1080x1920, 30 fps, 1139 frames = 37.967 s (voice 37.941 s).
 *   CuervoShort  - "La zorra y el cuervo", 1080x1920, 30 fps, 1144 frames = 38.133 s (voice 38.127 s).
 *   FoxSheet     - local pose sheet of the fox card (drawing check only).
 *   EmojiShort   - "corazón vendado" niche test, 1080x1920, 30 fps, 300 frames = 10 s, silent.
 *   EmojiHeartsShort - "los corazones de WhatsApp por color", 1080x1920, 30 fps, 504 frames = 16.8 s, silent.
 *   EmojiMalShort - "emojis que usas mal todos los días", 1080x1920, 30 fps, 592 frames = 19.733 s, silent.
 *   EmojiAmorShort - "emojis de amor según lo que sientes", 1080x1920, 30 fps, 486 frames = 16.2 s, silent.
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
      id="GatoShort"
      component={GatoShort}
      durationInFrames={GATO_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="RatonShort"
      component={RatonShort}
      durationInFrames={RATON_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="AsambleaShort"
      component={AsambleaShort}
      durationInFrames={ASAMBLEA_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="ViejoShort"
      component={ViejoShort}
      durationInFrames={VIEJO_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition id="CrowSheet" component={CrowSheet} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition id="CatPoseSheet" component={CatPoseSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition
      id="EmojiShort"
      component={EmojiShort}
      durationInFrames={EMOJI_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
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
    <Composition
      id="EmojiRosaShort"
      component={EmojiRosaShort}
      durationInFrames={EMOJIROSA_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition id="RosaSheet" component={RosaSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition
      id="EmojiNegroShort"
      component={EmojiNegroShort}
      durationInFrames={EMOJINEGRO_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="EmojiDicShort"
      component={EmojiDicShort}
      durationInFrames={EMOJIDIC_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    {/*
      EmojiDailyShort - the only data-driven composition: hook, emojiKey, accentColor, cards[],
      closing and durationInFrames come from inputProps. calculateMetadata makes the render length
      follow the JSON, so the worker's POST /render needs no per-video build.
    */}
    <Composition
      id="EmojiDailyShort"
      component={EmojiDailyShort}
      durationInFrames={EMOJI_DAILY_FRAMES}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={EMOJI_DAILY_DEFAULT_PROPS}
      calculateMetadata={({ props }) => ({ durationInFrames: dailyDuration(props) })}
    />
    <Composition id="EmojiDicSheet" component={EmojiDicSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition
      id="EmojiAmorShort"
      component={EmojiAmorShort}
      durationInFrames={EMOJIARM_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="EmojiThumb"
      component={EmojiThumb}
      durationInFrames={1}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ variant: "A" as const }}
    />
    <Composition
      id="EmojiFocus"
      component={EmojiFocus}
      durationInFrames={1}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ variant: "A" as const }}
    />
    <Composition
      id="EmojiThumbMal"
      component={EmojiThumbMal}
      durationInFrames={1}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ variant: "A" as const }}
    />
    <Composition
      id="EmojiDailyThumb"
      component={EmojiDailyThumb}
      durationInFrames={1}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ variant: "A" as const, emojiKey: "skull" }}
    />
  </>
);
