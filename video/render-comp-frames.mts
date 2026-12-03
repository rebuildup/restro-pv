// Render PV-Comp (raw dumped comp, optional layer subset) frames to PNG.
//
//   bun video/render-comp-frames.mts <compName> <frames-csv> <outDir> [onlyLayers-json-file]
//
// Used by the AE-vs-port pixel comparison (verification/easing): the AE
// side renders layer-isolated PNG sequences via saveFrameToPng; this
// renders the same comp/time/layer set through the Remotion port.
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
import fs from "node:fs";

const [compName = "master", framesCsv = "0", outDirArg, layersFile] = process.argv.slice(2);
const frames = framesCsv.split(",").map(Number).filter(Number.isFinite);
const outDir = path.resolve(outDirArg ?? ".tmp/comp-frames");
fs.mkdirSync(outDir, { recursive: true });

const onlyLayers = layersFile ? JSON.parse(fs.readFileSync(layersFile, "utf8")) : undefined;

const serveUrl = await bundle({
  entryPoint: path.resolve("video/src/index.ts"),
  onProgress: () => {},
});

const composition = await selectComposition({
  serveUrl,
  id: "PV-Comp",
  timeoutInMilliseconds: 600000,
  props: { compName, raw: true, ...(onlyLayers ? { onlyLayers } : {}) },
});

for (const frame of frames) {
  const out = path.join(outDir, `f${String(frame).padStart(4, "0")}.png`);
  if (fs.existsSync(out)) {
    console.log("skip", out);
    continue;
  }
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
