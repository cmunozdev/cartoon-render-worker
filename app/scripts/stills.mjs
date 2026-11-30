// usage: node scripts/stills.mjs <compositionId> <outPrefix> <frame,frame,...> [scale]
// Bundles once (temp on D:), renders JPEG stills through ANGLE/Chrome like bridge-stills.mjs.
import fs from "node:fs";
import path from "node:path";
const TMPDIR = process.env.REMOTION_TMP || path.join(process.cwd(), "tmp", "remotion");
fs.mkdirSync(TMPDIR, { recursive: true }); process.env.TEMP = process.env.TMP = TMPDIR;
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
const [id, prefix, frames, scale = "0.5"] = process.argv.slice(2);
const browserExecutable = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const chromiumOptions = { gl: "angle" };
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id, browserExecutable, chromiumOptions });
const onBrowserLog = (l) => { if (l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, l.text.slice(0, 400)); };
for (const f of frames.split(",").map(Number)) {
  const t0 = Date.now();
  await renderStill({ composition, serveUrl, frame: f, output: `${prefix}${f}.jpg`, imageFormat: "jpeg", jpegQuality: 90, scale: Number(scale),
    browserExecutable, chromiumOptions, timeoutInMilliseconds: 240000, onBrowserLog });
  console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
