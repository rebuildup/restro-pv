#!/usr/bin/env bun
// Measure how much of each decomposed stroke is hidden UNDER another stroke.
//
// SPEC §5 A2 needs a subject whose interesting part is a stroke that is
// substantially covered by another stroke (重なり / occlusion), not merely
// crossed by it. This tool answers that question with numbers, from the
// plugin's own vector output: for every pair of STROKE_* layers it
// rasterises the real bezier paths (comp space, 1 px = 1 comp px) and
// reports
//
//   overlapPx(i,j)      pixels covered by both stroke i and stroke j
//   hiddenFrac(i | j)   overlapPx(i,j) / area(i)  — the share of stroke i
//                       that lies under stroke j
//
// and ranks the characters by the strongest hidden-stroke relation they
// contain.
//
//   bun tools/analyze/occlusion.ts [--in .tmp/rec-newmat2]
//                                  [--out verification/rec-newmat2]
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { dirname } from "node:path";

type Pt = [number, number];

type StrokePath = {
  vertices: Pt[];
  inTangents: Pt[];
  outTangents: Pt[];
  closed: boolean;
};

type Stroke = {
  index: number;
  name: string;
  enabled: boolean;
  pathCount: number;
  vertexCount: number;
  fill: boolean;
  areaControlPolygonPx2: number;
  bboxCompSpace: number[] | null;
  paths: StrokePath[];
};

type Run = {
  char: string;
  face: string;
  comp: string;
  font: string;
  compSize: [number, number];
  reply: string;
  layerCount: number;
  strokeCount: number;
  strokes: Stroke[];
};

const COMP_W = 1280;
const COMP_H = 720;
const CURVE_SEGMENTS = 24; // bezier flattening resolution

// ---------------------------------------------------------------------------
// geometry

/**
 * Flatten one AE path into its closed contour(s).
 *
 * An AE path is a list of vertices with an in/out tangent on each; the
 * curve from vertex i to vertex i+1 is the cubic bezier
 * (v[i], v[i]+out[i], v[i+1]+in[i+1], v[i+1]). All the segments of one
 * path form ONE contour — not one contour per segment.
 */
function flattenPath(path: StrokePath): Pt[][] {
  const v = path.vertices;
  const n = v.length;
  if (n < 3) return [];
  const outT = path.outTangents ?? [];
  const inT = path.inTangents ?? [];
  const contour: Pt[] = [];
  const segCount = path.closed ? n : n - 1;

  for (let i = 0; i < segCount; i++) {
    const p0 = v[i];
    const p1 = v[(i + 1) % n];
    const o = outT[i] ?? ([0, 0] as Pt);
    const t = inT[(i + 1) % n] ?? ([0, 0] as Pt);
    const c1: Pt = [p0[0] + o[0], p0[1] + o[1]];
    const c2: Pt = [p1[0] + t[0], p1[1] + t[1]];
    for (let s = 0; s < CURVE_SEGMENTS; s++) {
      const t2 = s / CURVE_SEGMENTS;
      const mt = 1 - t2;
      const a = mt * mt * mt;
      const b = 3 * mt * mt * t2;
      const c = 3 * mt * t2 * t2;
      const d = t2 * t2 * t2;
      contour.push([
        a * p0[0] + b * c1[0] + c * c2[0] + d * p1[0],
        a * p0[1] + b * c1[1] + c * c2[1] + d * p1[1],
      ]);
    }
  }
  return [contour];
}

/**
 * Rasterise a set of contours with the non-zero winding rule (the rule AE
 * uses for fills) into a mask over the comp.
 */
function rasterise(contours: Pt[][], mask: Uint8Array): void {
  const W = COMP_W;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const c of contours) {
    for (const p of c) {
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
  }
  if (!isFinite(minY)) return;
  const y0 = Math.max(0, Math.floor(minY));
  const y1 = Math.min(COMP_H - 1, Math.ceil(maxY));

  // Edge list: [x0,y0,x1,y1] with the winding direction.
  const edges: number[][] = [];
  for (const c of contours) {
    const n = c.length;
    for (let i = 0; i < n; i++) {
      const a = c[i];
      const b = c[(i + 1) % n];
      if (a[1] === b[1]) continue;
      edges.push([a[0], a[1], b[0], b[1]]);
    }
  }
  if (!edges.length) return;

  const xs: number[] = [];
  const dirs: number[] = [];
  for (let y = y0; y <= y1; y++) {
    const sy = y + 0.5;
    xs.length = 0;
    dirs.length = 0;
    for (const e of edges) {
      const [ax, ay, bx, by] = e;
      const dir = by > ay ? 1 : -1;
      const lo = Math.min(ay, by);
      const hi = Math.max(ay, by);
      if (sy < lo || sy >= hi) continue;
      const x = ax + ((sy - ay) / (by - ay)) * (bx - ax);
      xs.push(x);
      dirs.push(dir);
    }
    if (xs.length < 2) continue;
    const order = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b]);
    let winding = 0;
    for (let k = 0; k < order.length - 1; k++) {
      winding += dirs[order[k]];
      if (winding === 0) continue;
      const xa = xs[order[k]];
      const xb = xs[order[k + 1]];
      const px0 = Math.max(0, Math.ceil(xa - 0.5));
      const px1 = Math.min(W - 1, Math.floor(xb - 0.5));
      const row = y * W;
      for (let x = px0; x <= px1; x++) mask[row + x] = 1;
    }
  }
}

// ---------------------------------------------------------------------------
// measurement

type Pair = {
  a: string;
  b: string;
  overlapPx: number;
  hiddenFracA: number;
  hiddenFracB: number;
};

type CharResult = {
  char: string;
  face: string;
  comp: string;
  font: string;
  strokeCount: number;
  areaPx: Record<string, number>;
  unionPx: number;
  overlapPx: number;
  overlapRatio: number;
  maxHiddenFrac: number;
  maxHiddenFracStroke: string;
  maxHiddenFracUnder: string;
  maxHiddenPx: number;
  maxHiddenPxPair: [string, string];
  maxHiddenPxFrac: number;
  fullyHidden: { stroke: string; under: string; areaPx: number }[];
  pairs: Pair[];
};

function measure(run: Run): CharResult {
  const masks: Uint8Array[] = [];
  const areas: number[] = [];
  const names: string[] = [];

  for (const s of run.strokes) {
    const contours: Pt[][] = [];
    for (const p of s.paths) contours.push(...flattenPath(p));
    const mask = new Uint8Array(COMP_W * COMP_H);
    rasterise(contours, mask);
    let area = 0;
    for (let i = 0; i < mask.length; i++) area += mask[i];
    masks.push(mask);
    areas.push(area);
    names.push(s.name);
  }

  // coverage count per pixel
  const cover = new Uint8Array(COMP_W * COMP_H);
  for (const m of masks) {
    for (let i = 0; i < m.length; i++) if (m[i]) cover[i]++;
  }
  let union = 0;
  let overlapped = 0;
  for (let i = 0; i < cover.length; i++) {
    if (cover[i] > 0) union++;
    if (cover[i] > 1) overlapped++;
  }

  const pairs: Pair[] = [];
  let maxHiddenFrac = 0;
  let maxHiddenFracStroke = "";
  let maxHiddenFracUnder = "";
  let maxHiddenPx = 0;
  let maxHiddenPxPair: [string, string] = ["", ""];
  let maxHiddenPxFrac = 0;
  const fullyHidden: { stroke: string; under: string; areaPx: number }[] = [];

  for (let i = 0; i < masks.length; i++) {
    for (let j = i + 1; j < masks.length; j++) {
      const mi = masks[i];
      const mj = masks[j];
      let common = 0;
      for (let p = 0; p < mi.length; p++) if (mi[p] && mj[p]) common++;
      if (!common) continue;
      const fa = areas[i] ? common / areas[i] : 0;
      const fb = areas[j] ? common / areas[j] : 0;
      pairs.push({
        a: names[i],
        b: names[j],
        overlapPx: common,
        hiddenFracA: fa,
        hiddenFracB: fb,
      });
      if (fa > maxHiddenFrac) {
        maxHiddenFrac = fa;
        maxHiddenFracStroke = names[i];
        maxHiddenFracUnder = names[j];
      }
      if (fb > maxHiddenFrac) {
        maxHiddenFrac = fb;
        maxHiddenFracStroke = names[j];
        maxHiddenFracUnder = names[i];
      }
      if (common > maxHiddenPx) {
        maxHiddenPx = common;
        maxHiddenPxPair = [names[i], names[j]];
        maxHiddenPxFrac = Math.max(fa, fb);
      }
      // A stroke that lies ENTIRELY inside another one: the plugin
      // recovered a shape that the source glyph hides completely.
      if (fa >= 0.999 && areas[i] >= 4) {
        fullyHidden.push({ stroke: names[i], under: names[j], areaPx: areas[i] });
      }
      if (fb >= 0.999 && areas[j] >= 4) {
        fullyHidden.push({ stroke: names[j], under: names[i], areaPx: areas[j] });
      }
    }
  }
  pairs.sort((x, y) => y.overlapPx - x.overlapPx);
  fullyHidden.sort((a, b) => b.areaPx - a.areaPx);

  const areaPx: Record<string, number> = {};
  names.forEach((n, i) => {
    areaPx[n] = areas[i];
  });

  return {
    char: run.char,
    face: run.face,
    comp: run.comp,
    font: run.font,
    strokeCount: run.strokes.length,
    areaPx,
    unionPx: union,
    overlapPx: overlapped,
    overlapRatio: union ? overlapped / union : 0,
    maxHiddenFrac,
    maxHiddenFracStroke,
    maxHiddenFracUnder,
    maxHiddenPx,
    maxHiddenPxPair,
    maxHiddenPxFrac,
    fullyHidden,
    pairs,
  };
}

// ---------------------------------------------------------------------------

function parseArgs(argv: string[]) {
  let input = ".tmp/rec-newmat2";
  let output = "verification/rec-newmat2";
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--in") input = argv[++i];
    else if (argv[i] === "--out") output = argv[++i];
  }
  return { input: resolve(input), output: resolve(output) };
}

function main(): void {
  const { input, output } = parseArgs(process.argv.slice(2));
  if (!existsSync(input)) throw new Error("input dir not found: " + input);
  const files = readdirSync(input)
    .filter((f) => /^strokes-.*\.json$/.test(f))
    .sort();
  if (!files.length) throw new Error("no strokes-*.json in " + input);

  const results: CharResult[] = [];
  for (const f of files) {
    const run = JSON.parse(readFileSync(join(input, f), "utf8")) as Run;
    const r = measure(run);
    results.push(r);
    console.log(
      `${r.char} ${r.face.padEnd(6)} strokes=${String(r.strokeCount).padStart(2)} ` +
        `union=${String(r.unionPx).padStart(6)} overlap=${(r.overlapRatio * 100).toFixed(2)}% ` +
        `maxHiddenPx=${String(r.maxHiddenPx).padStart(5)} ` +
        `(${r.maxHiddenPxPair[0]} ∩ ${r.maxHiddenPxPair[1]}, ` +
        `${(r.maxHiddenPxFrac * 100).toFixed(1)}% of the smaller) ` +
        `fullyHidden=${r.fullyHidden.length}`,
    );
  }

  // A "substantially hidden" stroke needs a large hidden AREA, not just a
  // large fraction of a tiny stroke, so the ranking is by absolute hidden
  // area; the fraction is reported next to it.
  const ranking = [...results].sort((a, b) => b.maxHiddenPx - a.maxHiddenPx);
  console.log("\n-- ranked by the largest hidden area (absolute px) --");
  for (const r of ranking) {
    console.log(
      `${String(r.maxHiddenPx).padStart(6)}px  ${(r.maxHiddenPxFrac * 100).toFixed(1).padStart(5)}%  ` +
        `${r.char} ${r.face.padEnd(6)} ${r.maxHiddenPxPair[0]} ∩ ${r.maxHiddenPxPair[1]}  ` +
        `(overlapRatio ${(r.overlapRatio * 100).toFixed(1)}%)`,
    );
  }

  console.log("\n-- strokes lying entirely inside another stroke --");
  const full = results
    .flatMap((r) => r.fullyHidden.map((f) => ({ ...f, char: r.char, face: r.face })))
    .sort((a, b) => b.areaPx - a.areaPx);
  for (const f of full) {
    console.log(
      `${String(f.areaPx).padStart(6)}px  ${f.char} ${f.face.padEnd(6)} ` +
        `${f.stroke} is entirely inside ${f.under}`,
    );
  }

  mkdirSync(output, { recursive: true });
  const payload = {
    generated: new Date().toISOString(),
    method: {
      raster: `${COMP_W}x${COMP_H}, comp space, 1 px = 1 comp px`,
      curve: `cubic bezier flattened into ${CURVE_SEGMENTS} segments per curve`,
      fill: "non-zero winding (the rule AE uses for fills)",
      overlapPx: "pixels covered by both strokes of the pair",
      hiddenFrac: "overlapPx(i,j) / area(i) — the share of stroke i that lies under stroke j",
      overlapRatio: "pixels covered by >=2 strokes / pixels covered by >=1 stroke",
    },
    results,
  };
  const outPath = join(output, "occlusion.json");
  writeFileSync(outPath, JSON.stringify(payload, null, 2));
  console.log("\nwrote " + outPath);

  // Markdown tables for the acquisition record.
  const md: string[] = [];
  md.push("# 実復元筆画の重なり（occlusion）計測表");
  md.push("");
  md.push("生成: " + payload.generated);
  md.push("");
  md.push("方法: プラグインのベクタ経路（comp 座標, 1 px = 1 comp px）をベジェ曲線");
  md.push(`から ${CURVE_SEGMENTS} 分割で多角形化し、非ゼロ winding でラスタライズした。`);
  md.push("overlap = 2 枚以上の画に覆われる px / 1 枚以上の画に覆われる px。");
  md.push("hiddenFrac(i|j) = pair の共通 px / 画 i の面積 = 画 i が画 j の下に隠れる割合。");
  md.push("");
  md.push("## 全体（hidden 面積の降順）");
  md.push("");
  md.push("| 字 | 面 | 画数 | union px | overlap | 最大の hidden 面積 | そのペア | 隠れる割合 | 完全に隠れる画 |");
  md.push("| --- | --- | ---: | ---: | ---: | ---: | --- | ---: | --- |");
  for (const r of ranking) {
    const full = r.fullyHidden.length
      ? r.fullyHidden.map((f) => `${f.stroke} (${f.areaPx}px)`).join(", ")
      : "—";
    md.push(
      `| ${r.char} | ${r.face} | ${r.strokeCount} | ${r.unionPx} | ` +
        `${(r.overlapRatio * 100).toFixed(2)}% | ${r.maxHiddenPx} | ` +
        `${r.maxHiddenPxPair[0]} ∩ ${r.maxHiddenPxPair[1]} | ` +
        `${(r.maxHiddenPxFrac * 100).toFixed(1)}% | ${full} |`,
    );
  }
  md.push("");
  md.push("## 画が他の画の完全に内側にあるもの（hidden 面積の降順）");
  md.push("");
  md.push("| 面積 px | 字 | 面 | 隠れる画 | 下にある画 |");
  md.push("| ---: | --- | --- | --- | --- |");
  for (const f of full) {
    md.push(`| ${f.areaPx} | ${f.char} | ${f.face} | ${f.stroke} | ${f.under} |`);
  }
  md.push("");
  const mdPath = join(output, "occlusion.md");
  writeFileSync(mdPath, md.join("\n"));
  console.log("wrote " + mdPath);
}

main();
