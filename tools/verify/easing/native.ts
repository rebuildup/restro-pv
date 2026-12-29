import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { bundle } from "@remotion/bundler";
import { renderFrames, selectComposition } from "@remotion/renderer";

const root = resolve(import.meta.dirname, "../../..");
const id = process.argv[2];
if (!id || !/^[a-z0-9-]+$/.test(id)) throw new Error("Expected a fresh run ID");
const dir = resolve(root, ".tmp/runs", id);
mkdirSync(dir);
const serveUrl = await bundle({
  entryPoint: resolve(import.meta.dirname, "nativeEntry.tsx"),
  publicDir: resolve(root, "public"),
  outDir: resolve(dir, "bundle"),
  enableCaching: false,
});
const browser = {
  serveUrl,
  chromeMode: "chrome-for-testing" as const,
  chromiumOptions: { gl: "angle" as const },
  timeoutInMilliseconds: 120000,
  port: null,
};
for (const name of ["hero", "position", "ink"]) {
  const hero = name === "hero";
  const output = resolve(dir, name);
  mkdirSync(output);
  const inputProps = {
    raw: true,
    unpatched: hero,
    compName: hero ? "master" : "Baseline",
    bg: "#ffffff",
    onlyLayers: hero ? Array.from({ length: 17 }, (_, i) => 238 + i) : undefined,
  };
  const composition = await selectComposition({
    ...browser,
    id: "PV-Comp",
    inputProps,
    envVariables: { NATIVE_SET: name },
  });
  await renderFrames({
    ...browser,
    composition,
    inputProps,
    envVariables: { NATIVE_SET: name },
    frameRange: hero ? [0, 35] : [160, 191],
    imageFormat: "png",
    outputDir: output,
    concurrency: 2,
    onStart: () => console.log(name),
    onFrameUpdate: () => {},
  });
}
