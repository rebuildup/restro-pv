// scratch: render several PV-Master stills in one bundle
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
import fs from "node:fs";

const frames = process.argv[2]
  ? process.argv[2].split(",").map(Number)
  : [228];
const outDir = path.resolve(process.argv[3] ?? ".tmp/probe-c");
fs.mkdirSync(outDir, { recursive: true });

const serveUrl = await bundle({
  entryPoint: path.resolve("video/src/index.ts"),
  onProgress: () => {},
});

const composition = await selectComposition({
  serveUrl,
  id: process.env.PV_COMP ?? "PV-Master",
  timeoutInMilliseconds: 600000,
  logLevel: "verbose",
});

for (const frame of frames) {
  const out = path.join(outDir, `f${frame}.png`);
  await renderStill({
    composition,
    serveUrl,
    frame,
    output: out,
    imageFormat: "png",
    chromiumOptions: { gl: "angle" },
    timeoutInMilliseconds: 600000,
  });
  console.log("rendered", out);
}
