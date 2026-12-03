// Render PV-Comp (raw dumped comp, optional layer subset) frames to PNG.
//
//   bun video/render-comp-frames.mts <compName> <frames-csv> <outDir> [onlyLayers-json-file] [excludeLayers-json-file] [unpatched]
//
// Used by the AE-vs-port pixel comparison (verification/easing): the AE
// side renders layer-isolated PNG sequences via saveFrameToPng; this
// renders the same comp/time/layer set through the Remotion port.
// `unpatched` renders the master comp's pre-production-patch dump state
// so the port sees exactly what the untouched AEP renders.
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
import fs from "node:fs";

const [compName = "master", framesCsv = "0", outDirArg, layersFile, excludeFile, unpatchedFlag] = process.argv.slice(2);
const frames = framesCsv.split(",").map(Number).filter(Number.isFinite);
const outDir = path.resolve(outDirArg ?? ".tmp/comp-frames");
fs.mkdirSync(outDir, { recursive: true });

const onlyLayers = layersFile ? JSON.parse(fs.readFileSync(layersFile, "utf8")) : undefined;
const excludeLayers = excludeFile ? JSON.parse(fs.readFileSync(excludeFile, "utf8")) : undefined;
const unpatched = unpatchedFlag === "unpatched";

// The bundled chrome-headless-shell wedges at startup on this host and
// the system Chrome stalls Remotion's DevTools handshake; the
// chrome-for-testing build Remotion downloads for chromeMode
// "chrome-for-testing" is the verified-working executable. Override
// with REMOTION_BROWSER_EXECUTABLE (empty string = let Remotion pick).
const CfT = "node_modules/.remotion/chrome-for-testing/win64/chrome-win64/chrome.exe";
const SYS_CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browserExecutable =
  process.env.REMOTION_BROWSER_EXECUTABLE !== undefined
    ? process.env.REMOTION_BROWSER_EXECUTABLE || undefined
    : fs.existsSync(CfT)
      ? CfT
      : fs.existsSync(SYS_CHROME)
        ? SYS_CHROME
        : undefined;

const serveUrl = await bundle({
  entryPoint: path.resolve("video/src/index.ts"),
  onProgress: () => {},
});

const composition = await selectComposition({
  serveUrl,
  id: "PV-Comp",
  timeoutInMilliseconds: 600000,
  browserExecutable,
  // system Chrome is a full Chrome, not the headless shell: it needs
  // --headless=new (chrome-for-testing mode), the old headless flag was
  // removed from Chrome and the browser never answers DevTools.
  chromeMode: "chrome-for-testing",
  props: {
    compName,
    raw: true,
    ...(unpatched ? { unpatched: true } : {}),
    ...(onlyLayers ? { onlyLayers } : {}),
    ...(excludeLayers ? { excludeLayers } : {}),
  },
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
    browserExecutable,
    chromeMode: "chrome-for-testing",
    chromiumOptions: { gl: "angle" },
    timeoutInMilliseconds: 600000,
  });
  console.log("rendered", out);
}
