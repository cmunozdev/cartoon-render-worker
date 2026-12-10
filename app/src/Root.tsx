import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { FoxSheet } from "./videos/fabula/foxsheet";
import { FabulaShort, FABULA_FRAMES } from "./videos/fabula/Fabula";
import { ColaShort, COLA_FRAMES } from "./videos/cola/Cola";
import { CiervoShort, CIERVO_FRAMES } from "./videos/ciervo/Ciervo";
import { VinaShort, VINA_FRAMES } from "./videos/vina/Vina";
import { VasijasShort, VASIJAS_FRAMES } from "./videos/vasijas/Vasijas";
import { CuervoShort, CUERVO_FRAMES } from "./videos/cuervo/Cuervo";
import { GatoShort, GATO_FRAMES } from "./videos/gato/Gato";
import { RatonShort, RATON_FRAMES } from "./videos/raton/Raton";
import { AsambleaShort, ASAMBLEA_FRAMES } from "./videos/asamblea/Asamblea";
import { ViejoShort, VIEJO_FRAMES } from "./videos/viejo/Viejo";
import { RatonGatoShort, RATONGATO_FRAMES } from "./videos/ratongato/RatonGato";
import { CatPoseSheet } from "./videos/viejo/catsheet";
import { EmojiHeartsShort, EMOJIHEARTS_FRAMES } from "./videos/emojihearts/EmojiHeartsShort";
import { EmojiMalShort, EMOJIMAL_FRAMES } from "./videos/emojimal/EmojiMalShort";
import { EmojiRosaShort, EMOJIROSA_FRAMES } from "./videos/emojirona/EmojiRosaShort";
import { EmojiNegroShort, EMOJINEGRO_FRAMES } from "./videos/emojinegro/EmojiNegroShort";
import { EmojiDicShort, EMOJIDIC_FRAMES } from "./videos/emojidic/EmojiDicShort";
import { EmojiAmorShort, EMOJIARM_FRAMES } from "./videos/emojiarm/EmojiAmorShort";
import { EmojiDailyShort, EMOJI_DAILY_FRAMES } from "./videos/emojidaily/EmojiDailyShort";
import { EMOJI_DAILY_DEFAULT_PROPS, dailyDuration } from "./videos/emojidaily/props";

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
    <Composition
      id="CiervoShort"
      component={CiervoShort}
      durationInFrames={CIERVO_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="VinaShort"
      component={VinaShort}
      durationInFrames={VINA_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="VasijasShort"
      component={VasijasShort}
      durationInFrames={VASIJAS_FRAMES}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ characterKey: "tortoise" }}
    />
    <Composition
      id="ColaShort"
      component={ColaShort}
      durationInFrames={COLA_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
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
    <Composition id="FoxSheet" component={FoxSheet} durationInFrames={30} fps={30} width={1080} height={1920} />
    <Composition
      id="ViejoShort"
      component={ViejoShort}
      durationInFrames={VIEJO_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition id="CatPoseSheet" component={CatPoseSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition
      id="RatonGatoShort"
      component={RatonGatoShort}
      durationInFrames={RATONGATO_FRAMES}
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
      id="EmojiDicShort"
      component={EmojiDicShort}
      durationInFrames={EMOJIDIC_FRAMES}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="EmojiNegroShort"
      component={EmojiNegroShort}
      durationInFrames={EMOJINEGRO_FRAMES}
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
    <Composition
      id="EmojiAmorShort"
      component={EmojiAmorShort}
      durationInFrames={EMOJIARM_FRAMES}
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
  </>
);
