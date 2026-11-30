# cartoon-render-worker

HTTP render worker for the Remotion app in `app/` (composition `BridgeShort`, 1080x1920 @ 30 fps,
three.js + WebGL post-processing). Node standard library only — no web framework.

The image bakes in Node 22, `ffmpeg`, Chrome Headless Shell and the Remotion compositor, so a
container needs **no network at runtime**. SwiftShader/ANGLE (`REMOTION_GL=swangle`) does the WebGL
without a GPU.

## Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | no | node, ffmpeg, remotion, chrome, disk, projects, queue |
| POST | `/render` | `x-render-token` | enqueue a render, returns `{ id }` |
| GET | `/status/<id>` | `x-render-token` | state, progress, timing, log tail |
| GET | `/out/<id>.mp4` | `x-render-token` | rendered file (Range supported) |
| GET | `/log/<id>` | `x-render-token` | full job log |

`POST /render` body:

```json
{ "project": "bridge", "composition": "BridgeShort", "frames": [0, 150], "scale": 0.5 }
```

* `frames` — `[start, end)`, end **exclusive**, optional (default: the whole composition).
* `scale` — output scale, default `1`.
* `inputProps` — optional object passed to the composition.

Without `RENDER_TOKEN` set, only `/health` answers (503 for everything else).

## Env

| var | default | meaning |
|---|---|---|
| `PORT` | `8788` | listen port |
| `RENDER_TOKEN` | — | required auth token |
| `DATA_DIR` | `/data/tmp` | all temp, bundles and outputs (mount a volume here) |
| `PROJECTS_ROOT` | `/opt/projects` | one directory per project, each a Remotion app |
| `APP_DIR` | `/opt/projects/bridge` | app whose `node_modules` provides Remotion |
| `REMOTION_GL` | `swangle` | `swangle` = SwiftShader, for GPU-less hosts |
| `RENDER_CONCURRENCY` | `1` | Remotion tab concurrency inside a render |
| `RENDER_QUEUE_CONCURRENCY` | `1` | jobs rendered at once |
| `KEEP_HOURS` | `72` | outputs older than this are deleted |

## Build / run

```bash
docker build -t cartoon-render-worker .
docker run --rm -p 8788:8788 -e RENDER_TOKEN=secret -v cartoon_tmp:/data/tmp cartoon-render-worker
curl localhost:8788/health
curl -X POST localhost:8788/render -H 'x-render-token: secret' \
  -H 'content-type: application/json' \
  -d '{"project":"bridge","composition":"BridgeShort","frames":[0,150],"scale":0.5}'
```

## Layout

```
Dockerfile        node:22-bookworm + ffmpeg + chromium libs + Chrome Headless Shell
server.mjs        HTTP server, queue (concurrency 1), bundling cache, render, progress
app/              copy of the Remotion app (src, public, scripts, package files)
```

Outputs, bundles and job metadata live under `$DATA_DIR` (`out/`, `bundles/`, `work/`, `tmp/`).

## Measured on the VPS (18 cores, SwiftShader, `RENDER_CONCURRENCY=1`)

| job | frames | per frame |
|---|---|---|
| `BridgeShort` @ scale 0.5 (540x960) | 150 | **3.84 s** |
| `BridgeShort` @ scale 1 (1080x1920) | 12 | **4.09 s** |

Cost is dominated by per-frame three.js work, not pixel fill, so the two are close:
2025 frames ≈ **2.2–2.3 h** single-threaded. Raising `RENDER_CONCURRENCY` (e.g. 4–6 on
18 cores) is the lever if that is too slow.
