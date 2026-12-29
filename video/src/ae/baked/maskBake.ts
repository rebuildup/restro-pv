// Baked mask paths for comps whose mask-path expressions the port cannot
// evaluate (Baseline FUDE Q10 masks reference comp("master") Linked Quad
// layer controls). An AE JSX script samples valueAtTime into
// baselineMaskBake.ts; this module interpolates those samples so
// the port renders the same mask AE would at every comp time.
import bakeData from "./baselineMaskBake.ts";
import type { MaskBakeFile } from "./baselineMaskBake.ts";

const bake: MaskBakeFile = bakeData;

interface ParsedMask {
  // Each baked sample is a flat number array of vertex pairs (2n numbers).
  // Vertex count can vary per sample (the mask collapses to a degenerate
  // sliver outside the scatter window), so the count is derived per row.
  closed: boolean;
  samples: number[][];
}

const cache = new Map<string, ParsedMask>();

function parseMask(layer: string, mask: string, entry: { c: number; s: number[][] }): ParsedMask {
  const key = layer + "|" + mask;
  const hit = cache.get(key);
  if (hit) return hit;
  const parsed: ParsedMask = { closed: entry.c === 1, samples: entry.s };
  cache.set(key, parsed);
  return parsed;
}

function rowVerts(row: number[]) {
  const n = Math.floor(row.length / 2);
  const vertices: [number, number][] = [];
  for (let i = 0; i < n; i++) vertices.push([row[i * 2], row[i * 2 + 1]]);
  return { vertices, inTangents: [] as [number, number][], outTangents: [] as [number, number][] };
}

function sampleAt(m: ParsedMask, t: number) {
  const last = m.samples.length - 1;
  const u = Math.min(Math.max(t, 0), last / bake.fps) * bake.fps;
  const k = Math.min(Math.floor(u), Math.max(0, last - 1));
  const f = Math.min(1, u - k);
  const a = m.samples[k];
  const b = m.samples[Math.min(k + 1, last)];
  // Vertex counts can differ between adjacent samples; interpolating
  // mismatched rows would misalign vertices, so hold the earlier sample.
  if (a.length !== b.length || f === 0) return { ...rowVerts(a), closed: m.closed };
  const mixed = Array.from({ length: a.length }, (_, i) => a[i] + (b[i] - a[i]) * f);
  return { ...rowVerts(mixed), closed: m.closed };
}

function shapeToD(v: { vertices: [number, number][]; inTangents: [number, number][]; outTangents: [number, number][]; closed: boolean }): string {
  const n = v.vertices.length;
  if (n < 3) return "";
  const parts: string[] = [`M${v.vertices[0][0]},${v.vertices[0][1]}`];
  const cnt = v.closed ? n : n - 1;
  for (let i = 0; i < cnt; i++) {
    const j = (i + 1) % n;
    const o = v.outTangents[i] ?? [0, 0];
    const it = v.inTangents[j] ?? [0, 0];
    parts.push(
      `C${v.vertices[i][0] + o[0]},${v.vertices[i][1] + o[1]} ${v.vertices[j][0] + it[0]},${v.vertices[j][1] + it[1]} ${v.vertices[j][0]},${v.vertices[j][1]}`,
    );
  }
  if (v.closed) parts.push("Z");
  return parts.join(" ");
}

// Baked mask descriptors for a comp/layer at comp time t, or undefined
// when the bake has no entry for that layer.
export function bakedMaskPaths(
  compName: string,
  layerName: string,
  t: number,
): { d: string; mode: number; opacity: number; invert: boolean }[] | undefined {
  if (bake.comp !== compName) return undefined;
  const layerMasks = bake.masks[layerName];
  if (!layerMasks) return undefined;
  const out: { d: string; mode: number; opacity: number; invert: boolean }[] = [];
  for (const [maskName, entry] of Object.entries(layerMasks)) {
    const d = shapeToD(sampleAt(parseMask(layerName, maskName, entry), t));
    if (d) out.push({ d, mode: 6813, opacity: 1, invert: false });
  }
  return out.length ? out : undefined;
}
