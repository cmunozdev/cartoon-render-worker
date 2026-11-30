# Cartoon shorts — Remotion project (bridge template)

Working Remotion + three.js project built from `templates/bridge/` of
[mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) (MIT).
The template source is copied unchanged to `src/videos/bridge/`; only the post-composer
warm-up in `Bridge.tsx` was added (see "Known issues").

## Composition

| | |
|---|---|
| id | `BridgeShort` |
| size | 1080 x 1920 |
| fps | 30 |
| frames | 2025 (67.5 s) |
| props | none (timeline is in `src/videos/bridge/story.ts`) |

Optional test-only input props (all on by default):

```json
{ "post": { "ink": true, "lens": true, "pre": true, "bloom": true, "grade": true,
            "grain": false, "composer": true, "msaa": true, "dpr": 1 } }
```

## Setup

```bash
export TEMP=D:/Nichos/Video/tools/cartoon-shorts/app/tmp
export TMP=$TEMP
export REMOTION_TMP=$TEMP/remotion
npm install            # cache in ../.npm-cache, node_modules on D:
npx tsc --noEmit
npx remotion versions
```

Installed versions: remotion / @remotion/cli / @remotion/bundler / @remotion/renderer /
@remotion/three **4.0.547**, three **0.187.0**, @react-three/fiber 9.8.2,
@react-three/postprocessing 3.2.2, postprocessing 6.39.6, react 19.3.1.

## Stills

```bash
cd D:/Nichos/Video/tools/cartoon-shorts/app
export TEMP=$PWD/tmp TMP=$PWD/tmp REMOTION_TMP=$PWD/tmp/remotion
node scripts/bridge-stills.mjs out/stills/bridge_ 0,120,700,1500 1
```

`scale 1` gives full 1080x1920 output. The script bundles once and renders each frame as JPEG.
`BRIDGE_ENTRY=src/sandboxes/<n>/index.tsx` renders a sandbox entry instead of `src/index.ts`.

The stills script sets `TEMP`/`TMP` to `<project>/tmp/remotion` by default when `REMOTION_TMP`
is unset, and creates `public/` if missing — every Remotion bundle copies `public/` into the
temp folder, and C: only has ~5 GB free on this machine.

## Video render

```bash
npx remotion render src/index.ts BridgeShort out/<name>/video.mp4 --codec h264 --crf 16 --scale 1.3333
```

`--scale 1.3333` gives the final 1440x2560 (2K vertical).

## Known issues / notes

1. **Blank canvas with @react-three/postprocessing 3.x (fixed).** v3 constructs its
   `EffectComposer` in a `useEffect`; `@remotion/three`'s `FrameRenderer` advances the
   frameloop in an earlier sibling effect, so the first (and, for stills, only) advance
   happens before the composer exists and the canvas stays transparent. `ComposerWarm` in
   `Bridge.tsx` holds the frame and calls `advance()` once more after the composer mounts.
   Without it every frame is the flat `#cfe3f2` background.
   Related: after editing `node_modules`, delete `node_modules/.cache/webpack` or Remotion
   serves a stale bundle.
2. **Missing Kenney GLB props.** `world.ts` loads 26 models from
   `public/bridge/kenney/*.glb` (Kenney nature/city kit, CC0). Those assets are not in the
   skill repo, so the loads 404 and `loadKit()` returns `{}`. The town and bridge are
   procedural and still render; only the kit-based trees/stalls/cart/windmill/canoe/banners
   fall back to `VEG` or are skipped. Drop the GLBs into `public/bridge/kenney/` to restore
   them.
3. Three r187 logs `THREE.Clock is deprecated` (from R3F) and
   `PCFSoftShadowMap has been removed` (template requests it) — warnings only, rendering is
   unaffected.
