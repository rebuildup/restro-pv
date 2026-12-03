import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
import fs from "node:fs";
const frames = (process.argv[2] ?? "50").split(",").map(Number);
const compName = process.argv[3] ?? "master";
const outDir = path.resolve(".tmp/raw-stills");
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), onProgress: () => {} });
const composition = await selectComposition({ serveUrl, id: "PV-Comp", timeoutInMilliseconds: 600000, props: { compName, raw: true } });
for (const frame of frames) {
  const out = path.join(outDir, `${compName}-f${frame}.png`);
  await renderStill({ composition, serveUrl, frame, output: out, imageFormat: "png", chromiumOptions: { gl: "angle" }, timeoutInMilliseconds: 600000 });
  console.log("rendered", out);
}
