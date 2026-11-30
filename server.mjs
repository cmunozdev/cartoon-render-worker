#!/usr/bin/env node
/**
 * cartoon-render-worker — HTTP render service for Remotion projects.
 *
 * Endpoints
 *   GET  /health              no auth: node / ffmpeg / remotion / disk / queue
 *   POST /render              auth: { project, composition, frames:[start,end], scale, inputProps }
 *   GET  /status/<id>         auth: job state + progress + timing + log tail
 *   GET  /out/<id>.mp4        auth: the rendered file (supports Range)
 *   GET  /log/<id>            auth: full job log (text/plain)
 *
 * Auth: header `x-render-token` must equal RENDER_TOKEN. Without RENDER_TOKEN
 * configured only /health answers.
 *
 * Queue: one job at a time (RENDER_QUEUE_CONCURRENCY), a single Remotion render
 * per job. Everything temporary lives under DATA_DIR (default /data/tmp), which
 * is meant to be a volume.
 */
import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const PORT = Number(process.env.PORT || 8788);
const HOST = process.env.HOST || "0.0.0.0";
const TOKEN = (process.env.RENDER_TOKEN || "").trim();

const DATA_DIR = path.resolve(process.env.DATA_DIR || "/data/tmp");
const WORK_DIR = path.join(DATA_DIR, "work");
const OUT_DIR = path.join(DATA_DIR, "out");
const BUNDLE_ROOT = path.join(DATA_DIR, "bundles");
const TMP_ROOT = path.join(DATA_DIR, "tmp");

const PROJECTS_ROOT = path.resolve(process.env.PROJECTS_ROOT || "/opt/projects");
const APP_DIR = path.resolve(process.env.APP_DIR || path.join(import.meta.dirname, ".."));
// Resolve Remotion from the app's own node_modules, wherever this file lives.
const requireFromApp = createRequire(path.join(APP_DIR, "package.json"));

const QUEUE_CONCURRENCY = Math.max(1, Number(process.env.RENDER_QUEUE_CONCURRENCY || 1));
const RENDER_CONCURRENCY = Number(process.env.RENDER_CONCURRENCY || 1);
const REMOTION_GL = process.env.REMOTION_GL || "swangle"; // SwiftShader/ANGLE: no GPU on the VPS
const CHROME_PATH = process.env.CHROME_PATH || "";
const KEEP_HOURS = Number(process.env.KEEP_HOURS || 72);
const LOG_TAIL = 200;

// Everything temporary must land on the volume, never on the container layer.
for (const dir of [DATA_DIR, WORK_DIR, OUT_DIR, BUNDLE_ROOT, TMP_ROOT]) {
  fs.mkdirSync(dir, { recursive: true });
}
process.env.TEMP = TMP_ROOT;
process.env.TMP = TMP_ROOT;
process.env.TMPDIR = TMP_ROOT;
process.env.REMOTION_TMP = TMP_ROOT;

/* ------------------------------------------------------------------ utils */

const now = () => Date.now();
const iso = (ms) => new Date(ms).toISOString();
const id = () => `r${now().toString(36)}${crypto.randomBytes(3).toString("hex")}`;

let ffmpegVersion = null;
function probeFfmpeg() {
  if (ffmpegVersion !== null) return ffmpegVersion;
  try {
    const out = execFileSync("ffmpeg", ["-version"], { encoding: "utf8", timeout: 10000 });
    ffmpegVersion = out.split("\n")[0].trim();
  } catch (err) {
    ffmpegVersion = `unavailable: ${err.message}`;
  }
  return ffmpegVersion;
}

function disk() {
  try {
    const st = fs.statfsSync(DATA_DIR);
    const gb = (n) => Math.round((n * st.bsize) / 1e9 * 10) / 10;
    return { path: DATA_DIR, totalGB: gb(st.blocks), freeGB: gb(st.bavail) };
  } catch (err) {
    return { path: DATA_DIR, error: String(err && err.message) };
  }
}

function pkgVersion(name) {
  for (const base of [path.join(APP_DIR, "node_modules", name, "package.json")]) {
    try {
      return JSON.parse(fs.readFileSync(base, "utf8")).version;
    } catch {}
  }
  return null;
}

function safeName(v) {
  if (typeof v !== "string" || v.length > 64) return null;
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(v)) return null;
  if (v.includes("..")) return null;
  return v;
}

function readBody(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) {
        reject(Object.assign(new Error("body too large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function send(res, status, body, headers = {}) {
  const payload = typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body, null, 1);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers,
  });
  res.end(payload);
}

function authorized(req) {
  if (!TOKEN) return false;
  const given = String(req.headers["x-render-token"] || "");
  const a = Buffer.from(given);
  const b = Buffer.from(TOKEN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* ------------------------------------------------------------- job store */

/** @type {Map<string, any>} */
const jobs = new Map();

function jobFile(jobId) {
  return path.join(OUT_DIR, `${jobId}.json`);
}

function persist(job) {
  try {
    fs.writeFileSync(jobFile(job.id), JSON.stringify(job, null, 1));
  } catch {}
}

function publicJob(job) {
  return {
    id: job.id,
    status: job.status,
    project: job.project,
    composition: job.composition,
    frames: job.frames,
    scale: job.scale,
    createdAt: iso(job.createdAt),
    startedAt: job.startedAt ? iso(job.startedAt) : null,
    finishedAt: job.finishedAt ? iso(job.finishedAt) : null,
    queuePosition: job.status === "queued" ? queue.indexOf(job) + 1 : 0,
    progress: job.progress,
    timing: job.timing,
    output: job.output ? `/out/${job.id}.mp4` : null,
    outputBytes: job.outputBytes || null,
    error: job.error || null,
  };
}

function loadJobsFromDisk() {
  let files = [];
  try {
    files = fs.readdirSync(OUT_DIR).filter((f) => f.endsWith(".json"));
  } catch {
    return;
  }
  for (const f of files.slice(-500)) {
    try {
      const job = JSON.parse(fs.readFileSync(path.join(OUT_DIR, f), "utf8"));
      if (job && job.id) {
        if (job.status === "queued" || job.status === "running" || job.status === "bundling") {
          job.status = "error";
          job.error = "worker restarted while the job was running";
        }
        job.queuePosition = 0;
        jobs.set(job.id, job);
      }
    } catch {}
  }
}

function gcOldFiles() {
  const cutoff = now() - KEEP_HOURS * 3600_000;
  for (const dir of [OUT_DIR, WORK_DIR]) {
    let entries = [];
    try {
      entries = fs.readdirSync(dir);
    } catch {
      continue;
    }
    for (const e of entries) {
      const p = path.join(dir, e);
      try {
        if (fs.statSync(p).mtimeMs < cutoff) {
          if (fs.statSync(p).isDirectory()) fs.rmSync(p, { recursive: true, force: true });
          else fs.unlinkSync(p);
        }
      } catch {}
    }
  }
}

/* ---------------------------------------------------------------- bundles */

async function walk(dir, acc = [], cap = 20000) {
  let entries;
  try {
    entries = await fsp.readdir(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entries) {
    if (acc.length >= cap) break;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await walk(p, acc, cap);
    else acc.push(p);
  }
  return acc;
}

async function fingerprint(projectDir) {
  const files = [];
  for (const sub of ["src", "public", "scripts"]) await walk(path.join(projectDir, sub), files);
  for (const f of ["package.json", "tsconfig.json"]) files.push(path.join(projectDir, f));
  files.sort();
  const h = crypto.createHash("sha1");
  for (const f of files) {
    try {
      const st = await fsp.stat(f);
      const rel = path.relative(projectDir, f);
      h.update(`${rel}:${st.size}:`);
      // Small sources are hashed by content so a rebuild (which resets mtimes) still hits the cache.
      if (st.size <= 2_000_000) h.update(await fsp.readFile(f));
      else h.update(String(Math.floor(st.mtimeMs)));
      h.update("\n");
    } catch {}
  }
  return h.digest("hex").slice(0, 12);
}

function entryPointFor(projectDir) {
  const candidates = ["src/index.ts", "src/index.tsx", "src/index.js", "src/index.jsx", "src/index.mjs"];
  for (const c of candidates) {
    const p = path.join(projectDir, c);
    if (fs.existsSync(p)) return p;
  }
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(projectDir, "package.json"), "utf8"));
    const ep = pkg?.remotion?.entryPoint;
    if (ep) return path.join(projectDir, ep);
  } catch {}
  return null;
}

function listProjects() {
  let dirs = [];
  try {
    dirs = fs.readdirSync(PROJECTS_ROOT, { withFileTypes: true })
      .filter((d) => d.isDirectory() || (d.isSymbolicLink() && fs.statSync(path.join(PROJECTS_ROOT, d.name)).isDirectory()))
      .map((d) => d.name);
  } catch {}
  return dirs.map((name) => {
    const dir = path.join(PROJECTS_ROOT, name);
    const ep = entryPointFor(dir);
    return { name, path: dir, entryPoint: ep ? path.relative(dir, ep) : null };
  });
}

async function ensureBundle(job, projectDir) {
  const { bundle } = requireFromApp("@remotion/bundler");
  const fp = await fingerprint(projectDir);
  const projectBundleRoot = path.join(BUNDLE_ROOT, job.project);
  const target = path.join(projectBundleRoot, fp);
  const entryPoint = entryPointFor(projectDir);

  if (fs.existsSync(path.join(target, "index.html"))) {
    job.log.push(`bundle: cache hit ${fp}`);
    job.bundlePath = target;
    return target;
  }

  await fsp.mkdir(projectBundleRoot, { recursive: true });
  const staging = path.join(projectBundleRoot, `.staging-${job.id}`);
  await fsp.rm(staging, { recursive: true, force: true });
  await fsp.mkdir(staging, { recursive: true });

  const publicDir = path.join(projectDir, "public");
  const t0 = now();
  job.log.push(`bundle: start entry=${entryPoint} out=${staging}`);
  await bundle({
    entryPoint,
    outDir: staging,
    publicDir: fs.existsSync(publicDir) ? publicDir : null,
    onProgress: (p) => {
      // bundle() reports either 0..1 or 0..100 depending on the phase; clamp to the 0-5% band.
      const ratio = p <= 1 ? p : p / 100;
      job.progress = { stage: "bundling", percent: Math.max(0, Math.min(5, Math.round(ratio * 5))) };
    },
  });
  await fsp.rm(target, { recursive: true, force: true });
  await fsp.rename(staging, target);
  job.timing.bundleMs = now() - t0;
  job.log.push(`bundle: done in ${job.timing.bundleMs} ms -> ${target}`);

  const siblings = (await fsp.readdir(projectBundleRoot).catch(() => []))
    .filter((d) => d !== fp && !d.startsWith("."))
    .sort();
  for (const old of siblings.slice(0, Math.max(0, siblings.length - 1))) {
    await fsp.rm(path.join(projectBundleRoot, old), { recursive: true, force: true }).catch(() => {});
  }
  job.bundlePath = target;
  return target;
}

/* --------------------------------------------------------------- rendering */

async function runJob(job) {
  const projectDir = path.join(PROJECTS_ROOT, job.project);
  if (!fs.existsSync(path.join(projectDir, "package.json"))) {
    throw new Error(`unknown project '${job.project}' (no package.json in ${projectDir})`);
  }
  const entryPoint = entryPointFor(projectDir);
  if (!entryPoint) throw new Error(`no Remotion entry point found in ${projectDir}`);

  job.status = "bundling";
  job.startedAt = now();
  job.progress = { stage: "bundling", percent: 0 };
  persist(job);

  const serveUrl = await ensureBundle(job, projectDir);
  const { getCompositions, renderMedia } = requireFromApp("@remotion/renderer");

  const browserExecutable = CHROME_PATH || browserPath || null;
  const chromiumOptions = { gl: REMOTION_GL, enableMultiProcessOnLinux: true };
  const inputProps = job.inputProps || {};

  job.status = "rendering";
  job.progress = { stage: "compositions", percent: 5 };
  persist(job);

  const comps = await getCompositions({
    serveUrl,
    inputProps,
    browserExecutable,
    chromiumOptions,
    onBrowserLog: (l) => {
      if (l.type === "error" || l.type === "warning") job.log.push(`[browser:${l.type}] ${String(l.text).slice(0, 500)}`);
    },
  });

  const comp = job.composition
    ? comps.find((c) => c.id === job.composition)
    : comps[0];
  if (!comp) throw new Error(`composition '${job.composition}' not found (have: ${comps.map((c) => c.id).join(", ")})`);

  job.composition = comp.id;
  job.video = { width: comp.width, height: comp.height, fps: comp.fps, durationInFrames: comp.durationInFrames };
  job.frames = clampFrames(job.frames, comp.durationInFrames, job.log);

  const [start, end] = job.frames; // end exclusive
  const total = end - start;
  const output = path.join(OUT_DIR, `${job.id}.mp4`);
  const t0 = now();

  await renderMedia({
    composition: comp,
    serveUrl,
    inputProps,
    codec: "h264",
    outputLocation: output,
    frameRange: [start, end - 1],
    scale: job.scale,
    concurrency: RENDER_CONCURRENCY,
    browserExecutable,
    chromiumOptions,
    overwrite: true,
    logLevel: "info",
    timeoutInMilliseconds: 600_000,
    onBrowserLog: (l) => {
      if (l.type === "error" || l.type === "warning") job.log.push(`[browser:${l.type}] ${String(l.text).slice(0, 500)}`);
    },
    onProgress: ({ progress, renderedFrames, encodedFrames, stitchStage }) => {
      job.progress = {
        stage: stitchStage || "rendering",
        percent: Math.round(5 + progress * 95),
        renderedFrames,
        encodedFrames,
      };
      if (renderedFrames && renderedFrames % 15 === 0) persist(job);
    },
  });

  const renderMs = now() - t0;
  const bytes = fs.statSync(output).size;
  job.timing.renderMs = renderMs;
  job.timing.msPerFrame = Math.round((renderMs / total) * 10) / 10;
  job.timing.totalMs = now() - job.startedAt;
  job.outputBytes = bytes;
  job.output = output;
  job.status = "completed";
  job.finishedAt = now();
  job.progress = { stage: "done", percent: 100, renderedFrames: total, encodedFrames: total };
  job.log.push(`render: ${total} frames in ${(renderMs / 1000).toFixed(1)} s = ${job.timing.msPerFrame} ms/frame, ${(bytes / 1e6).toFixed(1)} MB`);
  persist(job);
}

function clampFrames(frames, duration, log) {
  if (!Array.isArray(frames)) {
    log.push(`frames: whole composition [0,${duration}]`);
    return [0, duration];
  }
  let [start, end] = frames.map((n) => Math.floor(Number(n)));
  if (!Number.isFinite(start) || !Number.isFinite(end)) throw Object.assign(new Error("frames must be [start, end]"), { status: 400 });
  start = Math.max(0, Math.min(start, duration - 1));
  end = Math.max(start + 1, Math.min(end, duration));
  return [start, end];
}

/* ------------------------------------------------------------------- queue */

const queue = [];
let active = 0;

function pump() {
  while (active < QUEUE_CONCURRENCY && queue.length) {
    const job = queue.shift();
    active++;
    job.status = "running";
    job.startedAt = job.startedAt || now();
    persist(job);
    runJob(job)
      .catch((err) => {
        job.status = "error";
        job.finishedAt = now();
        job.error = String((err && err.stack) || err).slice(0, 8000);
        job.log.push(`error: ${String((err && err.message) || err)}`);
        job.progress = { stage: "error", percent: job.progress?.percent ?? 0 };
        console.error(`[job ${job.id}]`, err);
      })
      .finally(() => {
        active--;
        persist(job);
        pump();
      });
  }
}

/* -------------------------------------------------------------------- http */

let browserPath = null;
async function resolveBrowser() {
  if (!process.env.CHROME_PATH) {
    try {
      const baked = fs.readFileSync("/opt/worker/chrome-path.txt", "utf8").trim();
      if (baked && fs.existsSync(baked)) {
        browserPath = baked;
        console.log(`[boot] browser (baked): ${browserPath}`);
        return;
      }
    } catch {}
  }
  if (CHROME_PATH) {
    browserPath = CHROME_PATH;
    console.log(`[boot] browser (CHROME_PATH): ${browserPath}`);
    return;
  }
  try {
    const { ensureBrowser } = requireFromApp("@remotion/renderer");
    const status = await ensureBrowser({ logLevel: "warn" });
    browserPath = status.path;
    console.log(`[boot] browser: ${browserPath}`);
  } catch (err) {
    console.error("[boot] could not resolve browser:", err && err.message);
  }
}

const startedAt = now();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const route = url.pathname.replace(/\/+$/, "") || "/";

  try {
    if (req.method === "GET" && (route === "/health" || route === "/")) {
      const list = listProjects();
      return send(res, 200, {
        ok: true,
        service: "cartoon-render-worker",
        uptimeSeconds: Math.round((now() - startedAt) / 1000),
        node: process.version,
        platform: `${process.platform}/${process.arch}`,
        ffmpeg: probeFfmpeg(),
        remotion: pkgVersion("remotion"),
        chrome: browserPath || CHROME_PATH || null,
        gl: REMOTION_GL,
        renderConcurrency: RENDER_CONCURRENCY,
        tokenConfigured: Boolean(TOKEN),
        dataDir: DATA_DIR,
        projectsRoot: PROJECTS_ROOT,
        projects: listProjectsSafe(list),
        disk: disk(),
        queue: {
          running: active,
          pending: queue.length,
          maxConcurrency: QUEUE_CONCURRENCY,
        },
      });
    }

    if (!TOKEN) {
      return send(res, 503, { error: "RENDER_TOKEN is not configured on this worker; only /health is available" });
    }
    if (!authorized(req)) {
      return send(res, 401, { error: "missing or invalid x-render-token" });
    }

    if (req.method === "POST" && route === "/render") {
      const raw = await readBody(req);
      let body;
      try {
        body = raw ? JSON.parse(raw) : {};
      } catch {
        return send(res, 400, { error: "body is not valid JSON" });
      }
      const project = safeName(body.project || "bridge");
      if (!project) return send(res, 400, { error: "invalid project name" });
      const composition = body.composition == null ? null : String(body.composition);
      const scale = body.scale == null ? 1 : Number(body.scale);
      if (!(scale > 0.05 && scale <= 2)) return send(res, 400, { error: "scale must be in (0.05, 2]" });
      let frames = null;
      if (body.frames != null) {
        if (!Array.isArray(body.frames) || body.frames.length !== 2) {
          return send(res, 400, { error: "frames must be [start, end] (end exclusive)" });
        }
        frames = [Number(body.frames[0]), Number(body.frames[1])];
      }
      if (!fs.existsSync(path.join(PROJECTS_ROOT, project, "package.json"))) {
        return send(res, 404, { error: `unknown project '${project}'`, projects: listProjects().map((p) => p.name) });
      }
      const job = {
        id: id(),
        status: "queued",
        project,
        composition,
        frames,
        scale,
        inputProps: body.inputProps && typeof body.inputProps === "object" ? body.inputProps : null,
        createdAt: now(),
        startedAt: null,
        finishedAt: null,
        progress: { stage: "queued", percent: 0 },
        timing: {},
        log: [],
        error: null,
      };
      jobs.set(job.id, job);
      persist(job);
      queue.push(job);
      pump();
      return send(res, 202, { id: job.id, status: job.status, queuePosition: queue.indexOf(job) + 1 });
    }

    const statusMatch = route.match(/^\/status\/([a-zA-Z0-9]+)$/);
    if (req.method === "GET" && statusMatch) {
      const job = jobs.get(statusMatch[1]);
      if (!job) return send(res, 404, { error: "job not found" });
      return send(res, 200, { ...publicJob(job), log: job.log.slice(-40) });
    }

    const logMatch = route.match(/^\/log\/([a-zA-Z0-9]+)$/);
    if (req.method === "GET" && logMatch) {
      const job = jobs.get(logMatch[1]);
      if (!job) return send(res, 404, { error: "job not found" });
      return send(res, 200, job.log.join("\n") + "\n", { "Content-Type": "text/plain; charset=utf-8" });
    }

    const outMatch = route.match(/^\/out\/([a-zA-Z0-9]+)\.mp4$/);
    if (req.method === "GET" && outMatch) {
      const job = jobs.get(outMatch[1]);
      if (!job || !job.output || !fs.existsSync(job.output)) return send(res, 404, { error: "render not found" });
      const stat = fs.statSync(job.output);
      const range = req.headers.range;
      if (range && /^bytes=\d*-\d*$/.test(range)) {
        const [a, b] = range.replace("bytes=", "").split("-");
        const start = a ? Number(a) : 0;
        const end = b ? Math.min(Number(b), stat.size - 1) : stat.size - 1;
        res.writeHead(206, {
          "Content-Type": "video/mp4",
          "Content-Length": end - start + 1,
          "Content-Range": `bytes ${start}-${end}/${stat.size}`,
          "Accept-Ranges": "bytes",
          "Cache-Control": "no-store",
        });
        fs.createReadStream(job.output, { start, end }).pipe(res);
        return;
      }
      res.writeHead(200, {
        "Content-Type": "video/mp4",
        "Content-Length": stat.size,
        "Accept-Ranges": "bytes",
        "Cache-Control": "no-store",
      });
      fs.createReadStream(job.output).pipe(res);
      return;
    }

    return send(res, 404, { error: `no route for ${req.method} ${route}` });
  } catch (err) {
    const status = err && err.status ? err.status : 500;
    console.error("[http]", err);
    return send(res, status, { error: String((err && err.message) || err) });
  }
});

function listProjectsSafe(list) {
  return list.map((p) => ({ name: p.name, ready: Boolean(p.entryPoint), entryPoint: p.entryPoint }));
}

server.requestTimeout = 120_000;
server.headersTimeout = 130_000;

loadJobsFromDisk();
gcOldFiles();
const gcTimer = setInterval(gcOldFiles, 3600_000);
gcTimer.unref();

resolveBrowser().finally(() => {
  server.listen(PORT, HOST, () => {
    console.log(`[boot] cartoon-render-worker listening on ${HOST}:${PORT} (data=${DATA_DIR}, projects=${PROJECTS_ROOT}, gl=${REMOTION_GL})`);
  });
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    console.log(`[shutdown] ${sig}`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
