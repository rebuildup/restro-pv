import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bundle } from "@remotion/bundler";
import { Config } from "@remotion/cli/config";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { PNG } from "pngjs";
import {
  beatToFrame,
  CUT_BEATS,
  CUT_FRAMES,
  STORYBOARD_BOARDS,
} from "../../video/src/design/timeScore.ts";

const ROOT = join(import.meta.dirname, "..", "..");
const VIDEO_DIR = join(ROOT, "video");
// The API path does not auto-load video/remotion.config.ts. Without IPv4 the
// bundle server binds ::1 where Bun accepts but never answers, so the rec/*.mp4
// asset proxy returns 500 and the compositor cannot extract frames.
Config.setIPv4(true);
Config.setChromeMode("chrome-for-testing");
const OUT_DIR = join(ROOT, "docs", "verification", "master");
const TMP = process.env.PV_PROOF_DIR ?? join(ROOT, ".tmp", "master-verify");
const TMP_MASTER = join(TMP, "master");
const TMP_CHROME = join(TMP, "chrome");
const FRESH = process.argv.includes("--fresh");

if (FRESH) {
  if (process.env.PV_PROOF_DIR) throw new Error("Use a new proof directory instead of --fresh");
  rmSync(TMP_MASTER, { recursive: true, force: true });
  rmSync(TMP_CHROME, { recursive: true, force: true });
}
mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(TMP_MASTER, { recursive: true });
mkdirSync(TMP_CHROME, { recursive: true });

// 18 representative frames covering all 6 acts of PV-Master on the soundtrack score
const SHEET_FRAMES = STORYBOARD_BOARDS.map((b) => ({
  label: `${b.cut} ${b.key}`,
  beat: b.beat,
  frame: Math.min(479, beatToFrame(b.beat)),
}));

const BOUNDARIES = [
  { name: "A1->A2", beat: CUT_BEATS.A2[0], frame: CUT_FRAMES.A2[0] },
  { name: "A2->B", beat: CUT_BEATS.B[0], frame: CUT_FRAMES.B[0] },
  { name: "B->C", beat: CUT_BEATS.C[0], frame: CUT_FRAMES.C[0] },
  { name: "C->D", beat: CUT_BEATS.D[0], frame: CUT_FRAMES.D[0] },
  { name: "D->E", beat: CUT_BEATS.E[0], frame: CUT_FRAMES.E[0] },
  { name: "E1->E2", beat: CUT_BEATS.E2[0], frame: CUT_FRAMES.E2[0] },
] as const;

const GUARD_FRAMES = [
  0,
  CUT_FRAMES.A2[0],
  CUT_FRAMES.B[0],
  CUT_FRAMES.C[0],
  CUT_FRAMES.D[0],
  CUT_FRAMES.E[0],
  CUT_FRAMES.E2[0],
  479,
] as const;

function readPng(path: string): PNG {
  return PNG.sync.read(readFileSync(path));
}

function regionStats(
  a: PNG,
  b: PNG,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): { diffPixels: number; totalPixels: number; meanDelta: number; ssim: number } {
  const totalPixels = (x1 - x0) * (y1 - y0);
  let diffPixels = 0;
  let sumDelta = 0;
  let sumA = 0;
  let sumB = 0;
  let sumAA = 0;
  let sumBB = 0;
  let sumAB = 0;

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * a.width + x) * 4;
      const dr = Math.abs(a.data[i] - b.data[i]);
      const dg = Math.abs(a.data[i + 1] - b.data[i + 1]);
      const db = Math.abs(a.data[i + 2] - b.data[i + 2]);
      if (dr > 0 || dg > 0 || db > 0) diffPixels++;
      sumDelta += (dr + dg + db) / 3;
      const ya = 0.299 * a.data[i] + 0.587 * a.data[i + 1] + 0.114 * a.data[i + 2];
      const yb = 0.299 * b.data[i] + 0.587 * b.data[i + 1] + 0.114 * b.data[i + 2];
      sumA += ya;
      sumB += yb;
      sumAA += ya * ya;
      sumBB += yb * yb;
      sumAB += ya * yb;
    }
  }

  let ssim = 1;
  if (diffPixels > 0) {
    const muA = sumA / totalPixels;
    const muB = sumB / totalPixels;
    const varA = Math.max(0, sumAA / totalPixels - muA * muA);
    const varB = Math.max(0, sumBB / totalPixels - muB * muB);
    const covAB = sumAB / totalPixels - muA * muB;
    const c1 = (0.01 * 255) ** 2;
    const c2 = (0.03 * 255) ** 2;
    ssim =
      ((2 * muA * muB + c1) * (2 * covAB + c2)) /
      ((muA * muA + muB * muB + c1) * (varA + varB + c2));
  }

  return {
    diffPixels,
    totalPixels,
    meanDelta: sumDelta / totalPixels,
    ssim,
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

const masterNeeded = [
  ...new Set<number>([
    0,
    479,
    ...SHEET_FRAMES.map((s) => s.frame),
    ...BOUNDARIES.flatMap((b) => [b.frame - 1, b.frame]),
    ...GUARD_FRAMES,
  ]),
].sort((a, b) => a - b);

const missingMaster = masterNeeded.filter(
  (f) => !existsSync(join(TMP_MASTER, `f${String(f).padStart(3, "0")}.png`)),
);
const missingChrome = GUARD_FRAMES.filter(
  (f) => !existsSync(join(TMP_CHROME, `f${String(f).padStart(3, "0")}.png`)),
);

if (missingMaster.length > 0 || missingChrome.length > 0) {
  console.log(
    `Bundling PV-Master for ${missingMaster.length} master + ${missingChrome.length} chrome stills...`,
  );
  const serveUrl = await bundle({
    entryPoint: join(VIDEO_DIR, "src", "index.ts"),
    publicDir: join(ROOT, "public"),
    enableCaching: false,
  });
  const browser = await openBrowser("chrome", { chromeMode: "chrome-for-testing" });
  try {
    if (missingMaster.length > 0) {
      const comp = await selectComposition({
        serveUrl,
        id: "PV-Master",
        puppeteerInstance: browser,
        timeoutInMilliseconds: 120000,
      });
      for (const f of missingMaster) {
        await renderStill({
          composition: comp,
          serveUrl,
          output: join(TMP_MASTER, `f${String(f).padStart(3, "0")}.png`),
          frame: f,
          puppeteerInstance: browser,
          timeoutInMilliseconds: 120000,
        });
      }
    }
    if (missingChrome.length > 0) {
      const chromeComp = await selectComposition({
        serveUrl,
        id: "PV-Chrome",
        puppeteerInstance: browser,
        timeoutInMilliseconds: 120000,
      });
      for (const f of missingChrome) {
        await renderStill({
          composition: chromeComp,
          serveUrl,
          output: join(TMP_CHROME, `f${String(f).padStart(3, "0")}.png`),
          frame: f,
          puppeteerInstance: browser,
          timeoutInMilliseconds: 120000,
        });
      }
    }
  } finally {
    await browser.close({ silent: true });
  }
}

const sheetPaths = SHEET_FRAMES.map((s) =>
  join(TMP_MASTER, `f${String(s.frame).padStart(3, "0")}.png`),
);
const sheetPngTmp = join(TMP, "contact-sheet.png");
buildContactSheet(sheetPaths, sheetPngTmp);
const sheetOut = join(OUT_DIR, "contact-sheet.webp");

async function pngToWebpViaChrome(pngPath: string, webpPath: string): Promise<number> {
  const b64 = readFileSync(pngPath).toString("base64");
  const browser = await openBrowser("chrome", { chromeMode: "chrome-for-testing" });
  try {
    const page = await (
      browser as unknown as {
        newPage: (opts: Record<string, unknown>) => Promise<{
          evaluate: <T, A>(fn: (arg: A) => Promise<T>, arg: A) => Promise<T>;
        }>;
      }
    ).newPage({
      context: "still",
      logLevel: "error",
      indent: false,
      pageIndex: 0,
      onBrowserLog: undefined,
      onLog: () => {},
    });
    for (const quality of [0.84, 0.76, 0.68, 0.58]) {
      const dataUrl = await page.evaluate(
        async ({ src, q }) => {
          const img = new Image();
          img.src = `data:image/png;base64,${src}`;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("2d context unavailable");
          ctx.drawImage(img, 0, 0);
          return canvas.toDataURL("image/webp", q);
        },
        { src: b64, q: quality },
      );
      const prefix = "data:image/webp;base64,";
      if (!dataUrl.startsWith(prefix)) {
        throw new Error("Chrome canvas did not emit WebP data URL");
      }
      const buf = Buffer.from(dataUrl.slice(prefix.length), "base64");
      if (buf.length <= 524288 || quality === 0.58) {
        writeFileSync(webpPath, buf);
        return buf.length;
      }
    }
    throw new Error("Failed to encode contact-sheet.webp");
  } finally {
    await browser.close({ silent: true });
  }
}

const sheetBytes = await pngToWebpViaChrome(sheetPngTmp, sheetOut);
if (sheetBytes > 524288) {
  throw new Error(`contact-sheet.webp exceeds 512 KiB media limit: ${sheetBytes} bytes`);
}

const png0 = readPng(join(TMP_MASTER, "f000.png"));
const png479 = readPng(join(TMP_MASTER, "f479.png"));
const loopStats = regionStats(png0, png479, 0, 0, 1080, 1080);

const guardChecks = GUARD_FRAMES.map((f) => {
  const m = readPng(join(TMP_MASTER, `f${String(f).padStart(3, "0")}.png`));
  const c = readPng(join(TMP_CHROME, `f${String(f).padStart(3, "0")}.png`));
  const st = regionStats(m, c, 0, 0, 460, 1080);
  return {
    frame: f,
    ssim: Number(st.ssim.toFixed(6)),
    diffPixels: st.diffPixels,
    pass: st.ssim >= 0.999,
  };
});

const boundaryChecks = BOUNDARIES.map((b) => {
  const prev = readPng(join(TMP_MASTER, `f${String(b.frame - 1).padStart(3, "0")}.png`));
  const next = readPng(join(TMP_MASTER, `f${String(b.frame).padStart(3, "0")}.png`));
  const st = regionStats(prev, next, 460, 0, 1080, 1080);
  return {
    name: b.name,
    prevFrame: b.frame - 1,
    nextFrame: b.frame,
    meanDelta: Number(st.meanDelta.toFixed(2)),
    changedRatio: Number((st.diffPixels / st.totalPixels).toFixed(4)),
    pass: st.diffPixels > 0,
  };
});

const proof = {
  composition: "PV-Master",
  generatedAt: new Date().toISOString(),
  contactSheet: "docs/verification/master/contact-sheet.webp",
  contactSheetBytes: sheetBytes,
  sheetFrames: SHEET_FRAMES,
  loopCheck: {
    frameA: 0,
    frameB: 479,
    diffPixels: loopStats.diffPixels,
    meanDelta: Number(loopStats.meanDelta.toFixed(4)),
    ssim: Number(loopStats.ssim.toFixed(6)),
    pass: loopStats.diffPixels === 0,
  },
  leftColumnGuard: {
    crop: "x in [0, 460), y in [0, 1080)",
    threshold: 0.999,
    checks: guardChecks,
    pass: guardChecks.every((c) => c.pass),
  },
  boundaryChecks: {
    checks: boundaryChecks,
    pass: boundaryChecks.every((c) => c.pass),
  },
};

writeFileSync(join(OUT_DIR, "master-proof.json"), JSON.stringify(proof, null, 2));

const lines = [
  "=== PV-Master Integration Proof (#45) ===",
  `Contact sheet: ${proof.contactSheet} (18 frames, 6x3, soundtrack score)`,
  `Loop check (f000 vs f479): SSIM=${proof.loopCheck.ssim.toFixed(6)}, diffPixels=${proof.loopCheck.diffPixels}, meanDelta=${proof.loopCheck.meanDelta.toFixed(4)} [${proof.loopCheck.pass ? "PASS" : "FAIL"}]`,
  `Left column guard (x < 460, threshold >= 0.999): ${proof.leftColumnGuard.pass ? "PASS" : "FAIL"}`,
  ...guardChecks.map(
    (c) =>
      `  - f${String(c.frame).padStart(3, "0")}: SSIM=${c.ssim.toFixed(6)}, diffPixels=${c.diffPixels} [${c.pass ? "PASS" : "FAIL"}]`,
  ),
  `6 Boundaries (right stage x >= 460): ${proof.boundaryChecks.pass ? "PASS" : "FAIL"}`,
  ...boundaryChecks.map(
    (c) =>
      `  - ${c.name} (${c.prevFrame}f->${c.nextFrame}f): delta=${c.meanDelta}, changed=${(c.changedRatio * 100).toFixed(1)}% [${c.pass ? "PASS" : "FAIL"}]`,
  ),
];
writeFileSync(join(OUT_DIR, "master-proof.txt"), `${lines.join("\n")}\n`);
console.log(lines.join("\n"));

if (!proof.loopCheck.pass || !proof.leftColumnGuard.pass || !proof.boundaryChecks.pass) {
  process.exit(1);
}
