import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bundle } from "@remotion/bundler";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { PNG } from "pngjs";

// Generates dense consecutive motion strips (2-4f step across all 6 transitions
// and major motion zones) plus 1080x1080 high-res representative frames for the
// independent blind-reviewer loop mandated by docs/design/08-quality-assurance.md.
//
// Outputs (all WebP <= 512 KiB, single-hyphen filenames per guard naming rules):
//   docs/verification/master/strip-a.webp   (A1->A2 match-cut & crossing proof)
//   docs/verification/master/strip-ab.webp  (A2->B directional transition)
//   docs/verification/master/strip-b.webp   (B optical plane, inset & 13-stroke burst)
//   docs/verification/master/strip-c1.webp .. strip-c3.webp  (C ribbon stage, f178..f289, 4f step)
//   docs/verification/master/strip-d1.webp .. strip-d3.webp  (D two AE windows & exit, f290..f378, 4f step)
//   docs/verification/master/strip-e.webp   (E1 assembly, hold relief, sweep-out & E2 loop)
//
// Also caches full 1080x1080 PNGs in .tmp/strip-verify/frames/ for close inspection.

const ROOT = join(import.meta.dirname, "..", "..");
const VIDEO_DIR = join(ROOT, "video");
const OUT_DIR = join(ROOT, "docs", "verification", "master");
const TMP_DIR = process.env.PV_PROOF_DIR ?? join(ROOT, ".tmp", "strip-verify");
const FRAMES_DIR = join(TMP_DIR, "frames");
const FRESH = process.argv.includes("--fresh");

if (FRESH) {
  if (process.env.PV_PROOF_DIR) throw new Error("Use a new proof directory instead of --fresh");
  rmSync(FRAMES_DIR, { recursive: true, force: true });
}
mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(FRAMES_DIR, { recursive: true });

export interface StripSpec {
  id: string;
  file: string;
  title: string;
  cols: number;
  frames: readonly number[];
}

export const STRIP_SPECS: readonly StripSpec[] = [
  {
    id: "A1-A2",
    file: "strip-a.webp",
    title: "Cut A1->A2 push-in, match-cut & authored hidden-hook interlude f54-f81",
    cols: 5,
    frames: [0, 8, 20, 35, 36, 46, 55, 68, 74, 81, 89, 98],
  },
  {
    id: "A2-B",
    file: "strip-ab.webp",
    title: "Cut A2->B: hold the projection, then cut to the new silhouette",
    cols: 4,
    frames: [97, 98, 100, 101, 102, 103, 108, 114],
  },
  {
    id: "B",
    file: "strip-b.webp",
    title: "Cut B darkroom filter plane, hidden interior vertices & 13-stroke burst",
    cols: 5,
    frames: [115, 121, 130, 138, 143, 152, 157, 162, 167, 174],
  },
  {
    id: "B2",
    file: "strip-b2.webp",
    title: "Cut B hidden-tip fill f124-f152, 2f step: unfilled crossing to reconstructed stroke",
    cols: 5,
    frames: [124, 126, 128, 130, 132, 134, 136, 138, 140, 142, 144, 146, 148, 150, 152],
  },
  {
    id: "C1",
    file: "strip-c1.webp",
    title: "Cut C f178-f214, 4f step: ResolvedFude first alignment as works arrive",
    cols: 5,
    frames: [178, 182, 186, 190, 194, 198, 202, 206, 210, 214],
  },
  {
    id: "C2",
    file: "strip-c2.webp",
    title: "Cut C ribbon stage f218-f254, 4f step: per-work artwork actions and camera push",
    cols: 5,
    frames: [218, 222, 226, 230, 234, 238, 242, 246, 250, 254],
  },
  {
    id: "C3",
    file: "strip-c3.webp",
    title: "Cut C ribbon stage f258-f289: settled rest pose matched into Cut D",
    cols: 5,
    frames: [258, 262, 266, 270, 274, 278, 281, 282, 286, 289],
  },
  {
    id: "D1",
    file: "strip-d1.webp",
    title: "Cut D f290-f326, 4f step: decompose layers appear, upper crown drag, merge begins",
    cols: 5,
    frames: [290, 294, 298, 302, 306, 310, 314, 318, 322, 326],
  },
  {
    id: "D2",
    file: "strip-d2.webp",
    title:
      "Cut D f330-f358, 4f step: four selected layers become one while adjacent strokes remain",
    cols: 4,
    frames: [330, 334, 338, 342, 346, 350, 354, 358],
  },
  {
    id: "D0",
    file: "strip-d0.webp",
    title: "Cut D merge selection f330-f358, 2f step: selected strokes to one merged shape",
    cols: 5,
    frames: [330, 332, 334, 336, 338, 340, 342, 344, 346, 348, 350, 352, 354, 356, 358],
  },
  {
    id: "D3",
    file: "strip-d3.webp",
    title: "Cut D exit f362-f378, 4f step: windows and scrim clear into the sales lead",
    cols: 5,
    frames: [362, 366, 370, 374, 378],
  },
  {
    id: "E",
    file: "strip-e.webp",
    title: "Cut E1 orderly assembly, hold relief, sweep-out & E2 thumbnail return",
    cols: 5,
    frames: [381, 385, 389, 395, 404, 418, 436, 446, 452, 463],
  },
];

// Additional key 1080x1080 representative frames to ensure cached for blind review
const REP_FRAMES = [
  0, 22, 39, 45, 78, 106, 117, 143, 167, 178, 234, 284, 307, 348, 370, 388, 418, 463, 479,
];

function framePath(f: number): string {
  return join(FRAMES_DIR, `f${String(f).padStart(3, "0")}.png`);
}

function readPng(path: string): PNG {
  return PNG.sync.read(readFileSync(path));
}

function buildStripPng(frames: readonly number[], cols: number, outPng: string): void {
  const rows = Math.ceil(frames.length / cols);
  const thumbW = 360;
  const thumbH = 360;
  const pad = 10;
  const sheetW = cols * thumbW + (cols + 1) * pad;
  const sheetH = rows * thumbH + (rows + 1) * pad;
  const sheet = new PNG({ width: sheetW, height: sheetH });

  for (let i = 0; i < sheet.data.length; i += 4) {
    sheet.data[i] = 0x14;
    sheet.data[i + 1] = 0x16;
    sheet.data[i + 2] = 0x1c;
    sheet.data[i + 3] = 255;
  }

  for (let idx = 0; idx < frames.length; idx++) {
    const src = readPng(framePath(frames[idx]));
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
  writeFileSync(outPng, PNG.sync.write(sheet));
}

async function pngToWebp(
  browser: Awaited<ReturnType<typeof openBrowser>>,
  pngPath: string,
  webpPath: string,
): Promise<number> {
  const b64 = readFileSync(pngPath).toString("base64");
  const page = await (
    browser as unknown as {
      newPage: (opts: Record<string, unknown>) => Promise<{
        evaluate: <T, A>(fn: (arg: A) => Promise<T>, arg: A) => Promise<T>;
        close: () => Promise<void>;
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
  try {
    for (const quality of [0.84, 0.76, 0.68, 0.58, 0.48]) {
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
      if (buf.length <= 524288 || quality === 0.48) {
        writeFileSync(webpPath, buf);
        return buf.length;
      }
    }
    throw new Error(`Failed to encode ${webpPath}`);
  } finally {
    await page.close();
  }
}

const needed = [
  ...new Set<number>([...REP_FRAMES, ...STRIP_SPECS.flatMap((s) => [...s.frames])]),
].sort((a, b) => a - b);

// Reuse existing fresh master-verify stills if not --fresh
const missing = needed.filter((f) => !existsSync(framePath(f)));

const browser = await openBrowser("chrome", { chromeMode: "chrome-for-testing" });
try {
  if (missing.length > 0) {
    console.log(`Bundling PV-Master for ${missing.length} strip/rep frames...`);
    const serveUrl = await bundle({
      entryPoint: join(VIDEO_DIR, "src", "index.ts"),
      publicDir: join(ROOT, "public"),
    });
    const comp = await selectComposition({
      serveUrl,
      id: "PV-Master",
      puppeteerInstance: browser,
      timeoutInMilliseconds: 120000,
    });
    for (const f of missing) {
      await renderStill({
        composition: comp,
        serveUrl,
        output: framePath(f),
        frame: f,
        puppeteerInstance: browser,
        timeoutInMilliseconds: 120000,
      });
    }
  }

  const manifest: {
    id: string;
    file: string;
    bytes: number;
    frames: readonly number[];
  }[] = [];

  for (const spec of STRIP_SPECS) {
    const tmpPng = join(TMP_DIR, `${spec.id}.png`);
    const outWebp = join(OUT_DIR, spec.file);
    buildStripPng(spec.frames, spec.cols, tmpPng);
    const bytes = await pngToWebp(browser, tmpPng, outWebp);
    if (bytes > 524288) {
      throw new Error(`${spec.file} exceeds 512 KiB limit: ${bytes} bytes`);
    }
    manifest.push({
      id: spec.id,
      file: `docs/verification/master/${spec.file}`,
      bytes,
      frames: spec.frames,
    });
    console.log(
      `${spec.id.padEnd(6)} -> docs/verification/master/${spec.file} (${bytes} bytes, ${spec.frames.length}f)`,
    );
  }

  writeFileSync(
    join(TMP_DIR, "manifest.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), strips: manifest }, null, 2),
  );
} finally {
  await browser.close({ silent: true });
}
