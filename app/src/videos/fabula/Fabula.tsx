// "La zorra y las uvas": one three.js vineyard (world.ts) posed per frame from story.ts, post chain of the bridge
// engine (ink -> lens DOF -> bloom -> neutral tone map -> grade), the narration + synthesized score in
// public/fabula/audio/master.wav, and burned-in captions (a bundled Lora, so the worker renders the same text).
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, continueRender, delayRender, getInputProps, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { World, loadKit } from "./world";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur, GrainEffect } from "./lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "./grade";
import { Kit } from "./build";
import { TOTAL, SHOTS, layersAt, dofAt, CUES, MORAL } from "./story";

export const FABULA_FRAMES = TOTAL;

type PostToggles = { ink: boolean; lens: boolean; pre: boolean; bloom: boolean; grade: boolean; grain: boolean; composer: boolean; msaa: boolean };
const toggles = (): PostToggles => ({ ink: true, lens: true, pre: true, bloom: true, grade: true, grain: false, composer: true, msaa: true, ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) });

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();
const useKit = () => {
  const [kit, setKit] = useState<Kit | null>(null);
  const [handle] = useState(() => delayRender("fabula kit"));
  useEffect(() => { loadKit().then((k) => { setKit(k); continueRender(handle); }); }, [handle]);
  return kit;
};

/** bundled serif for the captions (the worker has no system fonts we can rely on) */
const FONT = "FabulaSerif";
export const useCaptionFont = () => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("caption font"));
  useEffect(() => {
    const st = document.createElement("style");
    st.textContent = `@font-face{font-family:"${FONT}";src:url("${staticFile("fabula/fonts/Lora.ttf")}") format("truetype");font-weight:400 700;font-display:block;}`;
    document.head.appendChild(st);
    let done = false;
    const fin = () => { if (!done) { done = true; setReady(true); continueRender(handle); } };
    document.fonts.load(`600 52px ${FONT}`).then(fin).catch(fin);
    setTimeout(fin, 2500);
    return () => { document.head.removeChild(st); };
  }, [handle]);
  return ready;
};

const Inner: React.FC<{ id: number; kit: Kit }> = ({ id, kit }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new World(kit), [kit]);
  const target = useMemo(() => new THREE.Vector3(), []);
  const on = useMemo(toggles, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
    grain: new GrainEffect({ amount: 0.025, cellPx: 1.5 }),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={on.msaa ? 4 : 0}>
      {on.ink ? <primitive object={fx.ink} dispose={null} /> : null}
      {on.lens && on.pre ? <primitive object={fx.lens.pre} dispose={null} /> : null}
      {on.lens ? <primitive object={fx.lens.main} dispose={null} /> : null}
      {on.bloom ? <primitive object={fx.bloom} dispose={null} /> : null}
      <primitive object={fx.tone} dispose={null} />
      {on.grade ? <primitive object={fx.grade} dispose={null} /> : null}
      {on.grain ? <primitive object={fx.grain} dispose={null} /> : null}
    </EffectComposer>
  ), [fx, on]);
  const cam = camera as THREE.PerspectiveCamera;
  target.copy(world.update(id, f, cam, scene));
  noInkFallback(world.root);
  const d = dofAt(f);
  cam.getWorldDirection(fwd);
  if (d.focus) fpt.set(...d.focus(f)); else fpt.copy(target);
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
  fx.lens.cInf = d.cInf;
  gradeFor(fx.grade, SHOTS[id - 1].light);
  fx.grain.seed = f;
  return (
    <>
      <primitive object={world.root} dispose={null} />
      {on.composer ? post : null}
    </>
  );
};

const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;

const ComposerWarm: React.FC = () => {
  const advance = useThree((s) => s.advance);
  const [handle] = useState(() => delayRender("composer warmup"));
  useEffect(() => {
    const t = setTimeout(() => { advance(performance.now()); continueRender(handle); }, 60);
    return () => clearTimeout(t);
  }, [advance, handle]);
  return null;
};

const ShotView: React.FC<{ id: number; kit: Kit; alpha: number }> = ({ id, kit, alpha }) => (
  <AbsoluteFill style={{ opacity: alpha }}>
    <ThreeCanvas width={1080} height={1920} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.2, far: 1500 }}>
      <Inner id={id} kit={kit} />
      <ComposerWarm />
    </ThreeCanvas>
  </AbsoluteFill>
);

const serif: React.CSSProperties = { fontFamily: `"${FONT}", Georgia, serif`, color: "#2a1a1e", fontWeight: 600 };

/** the spoken line, in a cream card at the foot of the frame */
const Caption: React.FC<{ text: string; a: number }> = ({ text, a }) => (
  <div style={{ position: "absolute", left: 0, right: 0, bottom: 150, display: "flex", justifyContent: "center", opacity: a }}>
    <div style={{ maxWidth: 920, background: "rgba(250,240,219,0.94)", border: "4px solid #2a1a1e", borderRadius: 20, padding: "14px 30px 16px",
      boxShadow: "0 8px 0 rgba(42,26,30,0.16)", textAlign: "center" }}>
      <span style={{ ...serif, fontSize: 54, lineHeight: 1.18, letterSpacing: 0.2 }}>{text}</span>
    </div>
  </div>
);

/** the moral, set as a centred card; each line lights up as it is spoken */
const Moral: React.FC<{ t: number; a: number }> = ({ t, a }) => {
  const lines = [
    { s: MORAL[0].s, text: MORAL[0].text, big: true },
    { s: MORAL[1].s, text: MORAL[1].text },
    { s: MORAL[2].s, text: MORAL[2].text },
    { s: MORAL[3].s, text: MORAL[3].text },
  ];
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", paddingBottom: 190, opacity: a }}>
      <div style={{ width: 860, background: "rgba(250,240,219,0.95)", border: "5px solid #2a1a1e", borderRadius: 26, padding: "40px 44px 44px",
        boxShadow: "0 12px 0 rgba(42,26,30,0.18)", textAlign: "center" }}>
        {lines.map((l, i) => (
          <div key={i} style={{ ...serif, fontSize: l.big ? 60 : 54, lineHeight: 1.22, marginTop: l.big ? 0 : 10,
            opacity: t >= l.s ? 1 : 0.24, transition: "none" }}>{l.text}</div>
        ))}
        <div style={{ marginTop: 26, height: 4, background: "#2a1a1e", opacity: 0.18, borderRadius: 2 }} />
      </div>
    </AbsoluteFill>
  );
};

export const FabulaShort: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const kit = useKit();
  const fontReady = useCaptionFont();
  const cue = CUES.find((c) => t >= c.s - 0.04 && t <= c.e + 0.16);
  const cueA = cue ? Math.min(1, (t - cue.s + 0.04) / 0.12, (cue.e + 0.16 - t) / 0.12) : 0;
  const moralIn = t >= MORAL[0].s - 0.25;
  const moralA = Math.max(0, Math.min(1, (t - (MORAL[0].s - 0.25)) / 0.4, (TOTAL / fps - 0.1 - t) / 0.3));
  if (!kit || !fontReady) return <AbsoluteFill style={{ background: "#cfe3f2" }} />;
  return (
    <AbsoluteFill style={{ background: "#cfe3f2" }}>
      {layersAt(f).map((l, i) => <ShotView key={i ? "over" : "base"} id={l.id} kit={kit} alpha={l.alpha} />)}
      {cue && !moralIn && <Caption text={cue.text} a={Math.max(0, cueA)} />}
      {moralIn && <Moral t={t} a={Math.max(0, moralA)} />}
      <Audio src={staticFile("fabula/audio/master.wav")} />
    </AbsoluteFill>
  );
};
