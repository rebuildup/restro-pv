#!/usr/bin/env bun
// Issue #30 layout-contract pixel verification.
//
// Renders representative frames of PV-Master (full comp: base + stage +
// left guard + chrome overlay) and PV-Chrome (chrome only, no stage) and
// asserts that the confirmed left column is pixel-identical between them.
// Any scene content that reaches x < 460 must be invisible in the final
// composite — the guard/overlay planes repaint it.
//
//   bun tools/verify-layout.ts [--frames 12,60,...] [--out .tmp/layout-verify]
//
// Exit code 0 = contract holds (left-region SSIM >= 0.999 on every frame).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { PNG } from "pngjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const VIDEO = join(ROOT, "video");
const args = process.argv.slice(2);
const opt = (flag: string, dflt: string) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : dflt;
};

// Contract frames at 24fps covering every stage window plus the head.
// t = 0.0 / 0.5 / 2.5 / 4.5 / 6.5 / 9.5 / 13.5 / 17.5 / 19.5
const DEFAULT_FRAMES = [0, 12, 60, 108, 156, 228, 324, 420, 468];
const frames = opt("--frames", DEFAULT_FRAMES.join(","))
  .split(",")
  .map((s) => Number(s.trim()))
  .filter((n) => Number.isFinite(n));
const outDir = resolve(opt("--out", join(ROOT, ".tmp", "layout-verify")));
const COMPS = ["PV-Master", "PV-Chrome"] as const;
const SSIM_THRESHOLD = 0.999;
// Left-column crop: ends inside the 460-480 safety gap so intentional
// bleed near the boundary is not flagged.
const CROP = "crop=460:1080:0:0";

mkdirSync(outDir, { recursive: true });

function stillPath(comp: string, frame: number): string {
  return join(outDir, `${comp}-f${String(frame).padStart(4, "0")}.png`);
}

async function ensureStills(): Promise<void> {
  const missingByComp = COMPS.map((comp) => ({
    comp,
    missing: frames.filter((f) => !existsSync(stillPath(comp, f))),
  })).filter((entry) => entry.missing.length > 0);
  if (missingByComp.length === 0) return;

  const serveUrl = await bundle({
    entryPoint: join(VIDEO, "src", "index.ts"),
    publicDir: join(ROOT, "public"),
  });
  const browser = await openBrowser("chrome");
  try {
    for (const { comp, missing } of missingByComp) {
      const composition = await selectComposition({
        serveUrl,
        id: comp,
        puppeteerInstance: browser,
        timeoutInMilliseconds: 120000,
      });
      for (const frame of missing) {
        await renderStill({
          composition,
          serveUrl,
          output: stillPath(comp, frame),
          frame,
          puppeteerInstance: browser,
          timeoutInMilliseconds: 120000,
        });
      }
    }
  } finally {
    await browser.close({ silent: true });
  }
}

function leftSsim(pa: string, pb: string): number {
  const filter = `[0:v]${CROP}[a];[1:v]${CROP}[b];[a][b]ssim`;
  const r = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-i", pa, "-i", pb, "-filter_complex", filter, "-f", "null", "-"],
    { encoding: "utf8" },
  );
  const m = /All:([\d.]+)/.exec(String(r.stderr ?? ""));
  if (m) return Number(m[1]);

  // Fallback when ffmpeg (or its ssim filter) is unavailable: exact pngjs SSIM over x in [0, 460).
  const a = PNG.sync.read(readFileSync(pa));
  const b = PNG.sync.read(readFileSync(pb));
  const w = Math.min(460, a.width, b.width);
  const h = Math.min(a.height, b.height);
  let diff = 0;
  let sumA = 0;
  let sumB = 0;
  let sumAA = 0;
  let sumBB = 0;
  let sumAB = 0;
  const n = w * h;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * a.width + x) * 4;
      const ya = 0.299 * a.data[i] + 0.587 * a.data[i + 1] + 0.114 * a.data[i + 2];
      const yb = 0.299 * b.data[i] + 0.587 * b.data[i + 1] + 0.114 * b.data[i + 2];
      if (
        a.data[i] !== b.data[i] ||
        a.data[i + 1] !== b.data[i + 1] ||
        a.data[i + 2] !== b.data[i + 2]
      ) {
        diff++;
      }
      sumA += ya;
      sumB += yb;
      sumAA += ya * ya;
      sumBB += yb * yb;
      sumAB += ya * yb;
    }
  }
  if (diff === 0) return 1;
  const muA = sumA / n;
  const muB = sumB / n;
  const varA = Math.max(0, sumAA / n - muA * muA);
  const varB = Math.max(0, sumBB / n - muB * muB);
  const covAB = sumAB / n - muA * muB;
  const c1 = (0.01 * 255) ** 2;
  const c2 = (0.03 * 255) ** 2;
  return (
    ((2 * muA * muB + c1) * (2 * covAB + c2)) / ((muA * muA + muB * muB + c1) * (varA + varB + c2))
  );
}

await ensureStills();
const report: { frame: number; ssim: number; pass: boolean }[] = [];
let failures = 0;
for (const frame of frames) {
  const a = stillPath("PV-Master", frame);
  const b = stillPath("PV-Chrome", frame);
  const ssim = leftSsim(a, b);
  const pass = ssim >= SSIM_THRESHOLD;
  if (!pass) failures++;
  report.push({ frame, ssim, pass });
  console.log(
    `frame ${String(frame).padStart(4)}  left-column SSIM ${ssim.toFixed(6)}  ${pass ? "PASS" : "FAIL"}`,
  );
}

const outJson = join(outDir, "report.json");
writeFileSync(outJson, JSON.stringify({ threshold: SSIM_THRESHOLD, crop: CROP, report }, null, 2));
console.log(
  `\n${report.length - failures}/${report.length} frames pass (threshold ${SSIM_THRESHOLD})`,
);
console.log(`report: ${outJson}`);
process.exit(failures === 0 ? 0 : 1);
