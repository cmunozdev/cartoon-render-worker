// Render EmojiDailyShort straight from a JSON of props (the same body the VPS worker receives).
//
// usage:
//   node scripts/emojidaily-render.mjs still <props.json> <outPrefix> <frame,frame,...> [scale]
//   node scripts/emojidaily-render.mjs video <props.json> <out.mp4> [scale] [concurrency] [from,to]
//
// The composition is selected with the same inputProps as the render, so calculateMetadata makes
// durationInFrames follow the JSON. Bundles once per process, Chrome/ANGLE like the other scripts.
import fs from "node:fs";
import path from "node:path";
const TMPDIR = process.env.REMOTION_TMP || path.join(process.cwd(), "tmp", "remotion");
fs.mkdirSync(TMPDIR, { recursive: true }); process.env.TEMP = process.env.TMP = TMPDIR;
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";

const [mode, propsFile, outArg, arg1, arg2, arg3] = process.argv.slice(2);
if (!mode || !propsFile || !outArg) {
  console.error("usage: still <props.json> <outPrefix> <frame,...> [scale] | video <props.json> <out.mp4> [scale] [concurrency] [from,to]");
  process.exit(1);
}
const inputProps = JSON.parse(fs.readFileSync(propsFile, "utf8"));
const browserExecutable = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const chromiumOptions = { gl: "angle" };
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id: "EmojiDailyShort", inputProps, browserExecutable, chromiumOptions });
console.log(
  `EmojiDailyShort ${composition.width}x${composition.height} ${composition.fps}fps ` +
  `${composition.durationInFrames} frames = ${(composition.durationInFrames / composition.fps).toFixed(2)} s ` +
  `(props ${path.basename(propsFile)})`,
);
const onBrowserLog = (l) => { if (l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, l.text.slice(0, 400)); };

if (mode === "still") {
  const frames = arg1 || "0";
  const scale = Number(arg2 || "1") || 1;
  for (const f of String(frames).split(",").map(Number)) {
    const t0 = Date.now();
    await renderStill({
      composition, serveUrl, inputProps, frame: f, output: `${outArg}${f}.jpg`,
      imageFormat: "jpeg", jpegQuality: 92, scale,
      browserExecutable, chromiumOptions, timeoutInMilliseconds: 240000, onBrowserLog,
    });
    console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s");
  }
} else if (mode === "video") {
  const scale = Number(arg1 || "1") || 1;
  const concurrency = Number(arg2 || "4") || 4;
  const [from, to] = (arg3 || "").split(",").filter((s) => s !== "").map(Number);
  const t0 = Date.now();
  await renderMedia({
    composition, serveUrl, inputProps,
    codec: "h264", outputLocation: outArg, scale, concurrency, imageFormat: "jpeg", jpegQuality: 92,
    ...(Number.isFinite(from) ? { frameRange: [from, Number.isFinite(to) ? to : composition.durationInFrames - 1] } : {}),
    chromiumOptions, browserExecutable, timeoutInMilliseconds: 600000, onBrowserLog,
    onProgress: ({ progress }) => { if (progress > 0 && Math.round(progress * 100) % 20 === 0) console.log("progress", Math.round(progress * 100) + "%"); },
  });
  console.log("rendered", outArg, ((Date.now() - t0) / 1000).toFixed(1) + "s");
} else {
  console.error("unknown mode", mode);
  process.exit(1);
}
