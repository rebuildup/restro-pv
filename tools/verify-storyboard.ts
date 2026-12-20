import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bundle } from "@remotion/bundler";
import {
  openBrowser,
  renderStill,
  selectComposition,
} from "@remotion/renderer";
import { PNG } from "pngjs";
import {
  CUT_BEATS,
  CUT_FRAMES,
  STORYBOARD_BOARDS,
  beatToFrame,
  frameToBeat,
} from "../video/src/design/timeScore.ts";
import { GRID } from "../video/src/design/tokens.ts";

const ROOT = join(import.meta.dirname, "..");
const VIDEO_DIR = join(ROOT, "video");
const OUT_DIR = join(ROOT, "verification", "goal");
const STILLS_DIR = join(OUT_DIR, "storyboard-stills");
const CHROME_DIR = join(OUT_DIR, "storyboard-chrome");

mkdirSync(STILLS_DIR, { recursive: true });
mkdirSync(CHROME_DIR, { recursive: true });

function readPng(path: string): PNG {
  return PNG.sync.read(readFileSync(path));
}

function diffRegion(
  a: PNG,
  b: PNG,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): { diffPixels: number; totalPixels: number; meanAbsChannelDelta: number } {
  let diffPixels = 0;
  let sumDelta = 0;
  const totalPixels = (x1 - x0) * (y1 - y0);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = (y * a.width + x) * 4;
      const dr = Math.abs(a.data[idx] - b.data[idx]);
      const dg = Math.abs(a.data[idx + 1] - b.data[idx + 1]);
      const db = Math.abs(a.data[idx + 2] - b.data[idx + 2]);
      const delta = (dr + dg + db) / 3;
      if (dr > 0 || dg > 0 || db > 0) {
        diffPixels++;
      }
      sumDelta += delta;
    }
  }
  return {
    diffPixels,
    totalPixels,
    meanAbsChannelDelta: sumDelta / totalPixels,
  };
}

function buildContactSheet(paths: string[], outPath: string): void {
  const cols = 6;
  const rows = 3;
  const thumbW = 360;
  const thumbH = 360;
  const pad = 12;
  const sheetW = cols * thumbW + (cols + 1) * pad;
  const sheetH = rows * thumbH + (rows + 1) * pad;
  const sheet = new PNG({ width: sheetW, height: sheetH });

  // Fill background #181A20
  for (let i = 0; i < sheet.data.length; i += 4) {
    sheet.data[i] = 0x18;
    sheet.data[i + 1] = 0x1a;
    sheet.data[i + 2] = 0x20;
    sheet.data[i + 3] = 255;
  }

  for (let idx = 0; idx < paths.length; idx++) {
    const src = readPng(paths[idx]);
    const c = idx % cols;
    const r = Math.floor(idx / cols);
    const ox = pad + c * (thumbW + pad);
    const oy = pad + r * (thumbH + pad);
    const scaleX = src.width / thumbW;
    const scaleY = src.height / thumbH;
    for (let y = 0; y < thumbH; y++) {
      const sy = Math.min(src.height - 1, Math.floor(y * scaleY));
      for (let x = 0; x < thumbW; x++) {
        const sx = Math.min(src.width - 1, Math.floor(x * scaleX));
        const si = (sy * src.width + sx) * 4;
        const di = ((oy + y) * sheetW + (ox + x)) * 4;
        sheet.data[di] = src.data[si];
        sheet.data[di + 1] = src.data[si + 1];
        sheet.data[di + 2] = src.data[si + 2];
        sheet.data[di + 3] = 255;
      }
    }
  }
  writeFileSync(outPath, PNG.sync.write(sheet));
}

// 1. Collect all unique frames to render
const boardFrames = STORYBOARD_BOARDS.map((b) => ({
  ...b,
  frame: beatToFrame(b.beat),
}));
const boundaryBeats = [
  { name: "A1->A2", beat: CUT_BEATS.A2[0], frame: CUT_FRAMES.A2[0] },
  { name: "A2->B", beat: CUT_BEATS.B[0], frame: CUT_FRAMES.B[0] },
  { name: "B->C", beat: CUT_BEATS.C[0], frame: CUT_FRAMES.C[0] },
  { name: "C->D", beat: CUT_BEATS.D[0], frame: CUT_FRAMES.D[0] },
  { name: "D->E1", beat: CUT_BEATS.E1[0], frame: CUT_FRAMES.E1[0] },
  { name: "E1->E2", beat: CUT_BEATS.E2[0], frame: CUT_FRAMES.E2[0] },
];
const guardSampleFrames = [0, 45, 111, 178, 290, 379, 446, 479];

const neededFrames = new Set<number>([
  0,
  479,
  ...boardFrames.map((b) => b.frame),
  ...boundaryBeats.flatMap((b) => [b.frame - 1, b.frame]),
  ...guardSampleFrames,
]);

const missingMain = [...neededFrames]
  .sort((a, b) => a - b)
  .filter((f) => !existsSync(join(STILLS_DIR, `f${String(f).padStart(3, "0")}.png`)));
const missingChrome = guardSampleFrames.filter(
  (f) => !existsSync(join(CHROME_DIR, `f${String(f).padStart(3, "0")}.png`)),
);

if (missingMain.length > 0 || missingChrome.length > 0) {
  console.log(
    `Bundling once for ${missingMain.length} main + ${missingChrome.length} chrome stills...`,
  );
  const serveUrl = await bundle({
    entryPoint: join(VIDEO_DIR, "src", "index.ts"),
  });
  const browser = await openBrowser("chrome");
  try {
    if (missingMain.length > 0) {
      const comp = await selectComposition({
        serveUrl,
        id: "PV-Storyboard",
        puppeteerInstance: browser,
      });
      for (const f of missingMain) {
        const output = join(STILLS_DIR, `f${String(f).padStart(3, "0")}.png`);
        await renderStill({
          composition: comp,
          serveUrl,
          output,
          frame: f,
          puppeteerInstance: browser,
        });
      }
    }
    if (missingChrome.length > 0) {
      const chromeComp = await selectComposition({
        serveUrl,
        id: "PV-Storyboard-Chrome",
        puppeteerInstance: browser,
      });
      for (const f of missingChrome) {
        const output = join(CHROME_DIR, `f${String(f).padStart(3, "0")}.png`);
        await renderStill({
          composition: chromeComp,
          serveUrl,
          output,
          frame: f,
          puppeteerInstance: browser,
        });
      }
    }
  } finally {
    await browser.close({ silent: true });
  }
}

// 2. Build 18-board contact sheet
const boardPaths = boardFrames.map((b) =>
  join(STILLS_DIR, `f${String(b.frame).padStart(3, "0")}.png`),
);
const contactSheetPath = join(OUT_DIR, "storyboard-contact-sheet.png");
buildContactSheet(boardPaths, contactSheetPath);

// 3. Verify 0f vs 479f loop identity
const png0 = readPng(join(STILLS_DIR, "f000.png"));
const png479 = readPng(join(STILLS_DIR, "f479.png"));
const loopDiff = diffRegion(png0, png479, 0, 0, GRID.w, GRID.h);

// 4. Verify left-column protection x in [0, 460)
const guardChecks = guardSampleFrames.map((f) => {
  const full = readPng(join(STILLS_DIR, `f${String(f).padStart(3, "0")}.png`));
  const chrome = readPng(join(CHROME_DIR, `f${String(f).padStart(3, "0")}.png`));
  const diff = diffRegion(full, chrome, 0, 0, GRID.leftGuardX, GRID.h);
  return {
    frame: f,
    beat: Number(frameToBeat(f).toFixed(2)),
    ...diff,
    pass: diff.diffPixels === 0,
  };
});

// 5. Verify all 6 cut boundaries
const boundaryChecks = boundaryBeats.map((b) => {
  const prev = readPng(join(STILLS_DIR, `f${String(b.frame - 1).padStart(3, "0")}.png`));
  const next = readPng(join(STILLS_DIR, `f${String(b.frame).padStart(3, "0")}.png`));
  const diff = diffRegion(prev, next, GRID.leftGuardX, 0, GRID.w, GRID.h);
  return {
    ...b,
    prevFrame: b.frame - 1,
    nextFrame: b.frame,
    expectedBeatFrame: beatToFrame(b.beat),
    beatSynced: b.frame === beatToFrame(b.beat),
    rightStageDelta: Number(diff.meanAbsChannelDelta.toFixed(2)),
    changedRatio: Number((diff.diffPixels / diff.totalPixels).toFixed(4)),
    pass: b.frame === beatToFrame(b.beat) && diff.diffPixels > 0,
  };
});

const proof = {
  generatedAt: new Date().toISOString(),
  contactSheet: "verification/goal/storyboard-contact-sheet.png",
  boards: boardFrames.map((b) => ({
    index: b.index,
    cut: b.cut,
    key: b.key,
    beat: b.beat,
    frame: b.frame,
  })),
  loopCheck: {
    frameA: 0,
    frameB: 479,
    ...loopDiff,
    pass: loopDiff.diffPixels === 0,
  },
  leftColumnGuard: {
    leftGuardX: GRID.leftGuardX,
    checks: guardChecks,
    pass: guardChecks.every((c) => c.pass),
  },
  boundaryChecks: {
    checks: boundaryChecks,
    pass: boundaryChecks.every((c) => c.pass),
  },
  overallPass:
    loopDiff.diffPixels === 0 &&
    guardChecks.every((c) => c.pass) &&
    boundaryChecks.every((c) => c.pass),
};

const jsonPath = join(OUT_DIR, "storyboard-proof.json");
writeFileSync(jsonPath, JSON.stringify(proof, null, 2));

const lines = [
  "=== PV-Storyboard Integration Proof (#45) ===",
  `Contact sheet: ${proof.contactSheet} (${boardFrames.length} boards, 6x3)`,
  `Loop identity (0f vs 479f): ${proof.loopCheck.pass ? "PASS" : "FAIL"} (diffPixels=${proof.loopCheck.diffPixels}, meanDelta=${proof.loopCheck.meanAbsChannelDelta.toFixed(4)})`,
  `Left column guard (x < ${GRID.leftGuardX}): ${proof.leftColumnGuard.pass ? "PASS" : "FAIL"}`,
  ...guardChecks.map(
    (c) => `  - f${String(c.frame).padStart(3, "0")} (B${c.beat}): diffPixels=${c.diffPixels} [${c.pass ? "PASS" : "FAIL"}]`,
  ),
  `6 Cut Boundaries (beat sync & right-stage cut): ${proof.boundaryChecks.pass ? "PASS" : "FAIL"}`,
  ...boundaryChecks.map(
    (c) => `  - ${c.name} @ B${c.beat} (${c.prevFrame}f->${c.nextFrame}f): delta=${c.rightStageDelta}, changed=${(c.changedRatio * 100).toFixed(1)}% [${c.pass ? "PASS" : "FAIL"}]`,
  ),
  `OVERALL: ${proof.overallPass ? "PASS" : "FAIL"}`,
];
const txtPath = join(OUT_DIR, "storyboard-proof.txt");
writeFileSync(txtPath, lines.join("\n") + "\n");
console.log(lines.join("\n"));

if (!proof.overallPass) {
  process.exit(1);
}
