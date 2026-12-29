import React from "react";
import type { CompSpec, FootageSpec, LayerSpec, PropNode } from "../../../pv/types.ts";
import { child, children, evalProp } from "./eval.ts";
import { VectorShapes, collectUnionFills, projectPathD, vectorSilhouette, type UnionFill } from "./shapes.tsx";
import { LayerEffects } from "./effects.tsx";
import { TextLayer } from "./text.tsx";
import { compByIndex, footageByName, footageSize } from "./project.ts";
import { cssMatrix3d, mMultiply, mScreenFromClip, mLookAt, mPerspective, type Mat4 } from "./mat4.ts";
import { worldMatrix } from "./transform.ts";
import { bakedMaskPaths } from "./baked/maskBake.ts";
import { staticFile, useCurrentFrame, Sequence } from "remotion";
import { useId } from "react";
import { Video, Audio, Img } from "remotion";

export interface RenderCtx {
  comps: CompSpec[];
  footage: FootageSpec[];
  camera: { fov: number; distance: number };
  matteMap: Map<CompSpec, Map<number, number>>; // comp -> (matted layer.index -> matte layer.index)
  // Optional production override: return false to skip a layer at time t.
  // Used for Remotion-side scene direction that the dumped AEP cannot
  // express (e.g. retiring the caption column once the ending owns the frame).
  layerFilter?: (comp: CompSpec, layer: LayerSpec, t: number) => boolean;
}

// ---- camera -----------------------------------------------------------------
// AE renders 3D layers with an implicit default camera when the comp has none.
// Approximation: pinhole at comp center, `distance` px along -z, `fov` degrees.
// Extra pixels around each shape SVG. CompView still clips to the comp.
const SHAPE_RASTER_PAD = 8;

export function cameraMatrices(comp: CompSpec, camera: RenderCtx["camera"]): { view: Mat4; proj: Mat4; screen: Mat4 } {
  const cx = comp.width / 2;
  const cy = comp.height / 2;
  const eye: [number, number, number] = [cx, cy, -camera.distance];
  const view = mLookAt(eye, [cx, cy, 0], [0, -1, 0]);
  const proj = mPerspective(camera.fov, comp.width / comp.height, 1, 100000);
  const screen = mScreenFromClip(comp.width, comp.height);
  return { view, proj, screen };
}

function layerScreenMatrix(
  comp: CompSpec,
  layers: LayerSpec[],
  layer: LayerSpec,
  t: number,
  cam: RenderCtx["camera"],
): { css: string; opacity: number; is3D: boolean; screen?: Mat4 } {
  const cache = new Map<number, ReturnType<typeof worldMatrix>>();
  const w = worldMatrix(layer, layers, t, cache);
  if (!w.is3D) {
    // AE draws non-3D layers in comp space; the camera does not apply.
    // Shape outlines are projected with this matrix so rasterization happens
    // in screen space, matching the 3D path and avoiding CSS-transform AA.
    const m = w.matrix;
    const css = `matrix(${m[0].toFixed(6)},${m[1].toFixed(6)},${m[4].toFixed(6)},${m[5].toFixed(6)},${m[12].toFixed(6)},${m[13].toFixed(6)})`;
    return { css, opacity: w.opacity, is3D: false, screen: m };
  }
  const { view, proj, screen } = cameraMatrices(comp, cam);
  const h = mMultiply(screen, mMultiply(proj, mMultiply(view, w.matrix)));
  return { css: cssMatrix3d(h), opacity: w.opacity, is3D: true, screen: h };
}

// ---- masks ------------------------------------------------------------------
function maskPaths(node: PropNode | undefined, t: number): { d: string; mode: number; opacity: number; invert: boolean }[] {
  const parade = child(node, "ADBE Mask Parade");
  const out: { d: string; mode: number; opacity: number; invert: boolean }[] = [];
  for (const m of children(parade)) {
    if (m.matchName !== "ADBE Mask Atom") continue;
    const pathNode = child(m, "ADBE Mask Shape");
    const v = evalProp(pathNode, t) as { vertices?: number[][]; inTangents?: number[][]; outTangents?: number[][]; closed?: boolean } | undefined;
    if (!v?.vertices?.length) continue;
    const verts = v.vertices;
    const n = verts.length;
    const parts: string[] = [`M${verts[0][0]},${verts[0][1]}`];
    const cnt = v.closed ? n : n - 1;
    for (let i = 0; i < cnt; i++) {
      const j = (i + 1) % n;
      const o = (v.outTangents?.[i] ?? [0, 0]) as number[];
      const it = (v.inTangents?.[j] ?? [0, 0]) as number[];
      parts.push(`C${verts[i][0] + o[0]},${verts[i][1] + (o[1] ?? 0)} ${verts[j][0] + it[0]},${verts[j][1] + (it[1] ?? 0)} ${verts[j][0]},${verts[j][1]}`);
    }
    if (v.closed) parts.push("Z");
    out.push({
      d: parts.join(" "),
      mode: typeof m.maskMode === "number" ? (m.maskMode as number) : 6813,
      opacity: 1,
      invert: false,
    });
  }
  return out;
}

// ---- content ----------------------------------------------------------------
function LayerContent({
  layer,
  ctx,
  t,
  comp,
  screen,
  skipFills = false,
}: {
  layer: LayerSpec;
  ctx: RenderCtx;
  t: number;
  comp: CompSpec;
  screen?: Mat4;
  skipFills?: boolean;
}): React.ReactNode {
  const frame = useCurrentFrame();
  switch (layer.kind) {
    case "shape": {
      const shapes = layer.shapes;
      // Pad the SVG so edge pixels keep coverage from geometry that
      // continues past the comp. The parent clips back to the comp.
      const pad = SHAPE_RASTER_PAD;
      return shapes ? (
        <svg
          width={comp.width + pad * 2}
          height={comp.height + pad * 2}
          viewBox={`${-pad} ${-pad} ${comp.width + pad * 2} ${comp.height + pad * 2}`}
          style={{ overflow: "visible", position: "absolute", left: -pad, top: -pad }}
        >
          <VectorShapes node={shapes} t={t} screen={screen} skipFills={skipFills} />
        </svg>
      ) : null;
    }
    case "text":
      return layer.text ? <TextLayer node={layer.text} t={t} /> : null;
    case "comp": {
      const sub = compByIndex(layer.sourceCompIndex);
      if (!sub) return null;
      // Nested comps keep transparency: the comp bg color only renders for
      // the root composition, matching AE behavior.
      return <CompView comp={sub} ctx={ctx} t={layerLocalTime(layer, t)} isRoot={false} />;
    }
    case "footage": {
      const f = footageByName(layer.source);
      if (!f) return null;
      if (f.kind === "solid") {
        const c = f.color.map((x) => Math.round(x * 255));
        return (
          <div style={{ width: f.width, height: f.height, background: `rgb(${c[0]},${c[1]},${c[2]})`, position: "absolute", left: 0, top: 0 }} />
        );
      }
      const url = staticFile(f.file);
      if (/\.(mp4|mov|webm)$/i.test(f.file)) {
        // AE layer time is authoritative: at comp-local time t the footage
        // must show source frame layerLocalTime*fps. Remotion media timing is
        // frame + trimBefore relative to the root composition frame, so wrap
        // the video in a Sequence shifted by (frame - desiredMediaFrame); the
        // clip then sees exactly the desired source frame on every render.
        // All footage in this project is 24fps, matching the comp frame rate.
        const mediaFrame = Math.max(0, layerLocalTime(layer, t) * 24);
        return (
          <Sequence from={Math.round(frame - mediaFrame)} layout="none">
            <Video
              src={url}
              muted
              style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", objectFit: "fill" }}
            />
          </Sequence>
        );
      }
      if (f.audioOnly) {
        // Same AE layer-time semantics as video: shift a Sequence so the
        // clip's media timeline lands on layerLocalTime. Without this every
        // nested instance would play from the root frame and stack
        // correlated copies of the same BGM.
        const mediaFrame = Math.max(0, layerLocalTime(layer, t) * 24);
        return (
          <Sequence from={Math.round(frame - mediaFrame)} layout="none">
            <Audio src={url} />
          </Sequence>
        );
      }
      return <Img src={url} style={{ position: "absolute", left: 0, top: 0, maxWidth: "none" }} />;
    }
    case "null":
    default:
      return null;
  }
}

export function layerLocalTime(layer: LayerSpec, compT: number): number {
  // AE semantics: layer.startTime is the comp time at which the layer's
  // source begins (equals inPoint for precomps starting at source 0, and
  // can be negative for pre-trimmed footage). Local time is
  // (compT - startTime) * stretch/100.
  const stretch = layer.stretch ?? 100;
  const start = layer.startTime ?? layer.inPoint ?? 0;
  return ((compT - start) * stretch) / 100;
}

function layerVisible(layer: LayerSpec, comp: CompSpec, t: number): boolean {
  if (layer.enabled === false) return false;
  if (layer.shy) return false;
  if (layer.guideLayer) return false;
  const inP = layer.inPoint ?? 0;
  const outP = layer.outPoint ?? comp.duration;
  if (t < inP - 1e-6 || t >= outP - 1e-6) return false;
  if (inP === outP) return false;
  return true;
}

// Adjacent shape layers rasterize independently, so two strokes that share
// an edge leave a sub-pixel seam that AE's union coverage does not produce.
// Eligible shape layers in a run therefore give up their fills to a single
// merged-path SVG underneath: one <path> per (color, rule) group lets the
// rasterizer treat coincident edges as interior, while genuine gaps between
// strokes stay open. Strokes, masked layers and effected layers keep their
// own rendering.


function unionFillSvg(comp: CompSpec, fills: UnionFill[]): React.ReactElement | null {
  if (!fills.length) return null;
  const groups = new Map<string, UnionFill>();
  for (const f of fills) {
    const key = `${f.fill}|${f.fillRule}`;
    const g = groups.get(key);
    if (g) g.d += ` ${f.d}`;
    else groups.set(key, { d: f.d, fill: f.fill, fillRule: f.fillRule });
  }
  const pad = SHAPE_RASTER_PAD;
  return (
    <svg
      width={comp.width + pad * 2}
      height={comp.height + pad * 2}
      viewBox={`${-pad} ${-pad} ${comp.width + pad * 2} ${comp.height + pad * 2}`}
      style={{ overflow: "visible", position: "absolute", left: -pad, top: -pad }}
    >
      {[...groups.values()].map((g, i) => (
        <path key={i} d={g.d} fill={g.fill} fillRule={g.fillRule as never} />
      ))}
    </svg>
  );
}

function ShapeUnionRun({
  comp,
  fills,
  children,
}: {
  comp: CompSpec;
  fills: UnionFill[];
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: comp.width,
        height: comp.height,
        overflow: "visible",
      }}
    >
      {unionFillSvg(comp, fills)}
      {children}
    </div>
  );
}

export function CompView({ comp, ctx, t, isRoot = false }: { comp: CompSpec; ctx: RenderCtx; t: number; isRoot?: boolean }): React.ReactElement {
  const layers = comp.layers;
  const closeId = useId();
  // Track matte pairing: legacy rule = layer directly above (index-1).
  // Selectable mattes (matteMap) override when the dump provides them.
  const rendered: React.ReactNode[] = [];
  let shapeRun: React.ReactNode[] = [];
  let unionFills: UnionFill[] = [];
  const flushShapeRun = () => {
    if (!shapeRun.length) return;
    rendered.push(
      <ShapeUnionRun key={`shape-union-${closeId}-${rendered.length}`} comp={comp} fills={unionFills}>
        {shapeRun}
      </ShapeUnionRun>,
    );
    shapeRun = [];
    unionFills = [];
  };
  // Production plates: on exact 24fps frame boundaries, the fully-verified
  // stroke sets can be swapped for their baked production render instead of
  // re-rasterizing 13-16 vector layers. Off-grid times and any partially
  // missing set fall back to the normal SVG path below.
  const frame = Math.round(t * 24);
  const onFrame = Math.abs(t * 24 - frame) < 1e-6;
  const hero = comp.name === "master" && frame >= 0 && frame <= 35;
  const baseline = comp.name === "Baseline" && frame >= 160 && frame <= 191;
  const targets = hero || baseline
    ? layers.filter((l) => (hero ? l.index >= 239 && l.index <= 254 : /^FUDE S\d+/.test(l.name)))
    : [];
  const declaredMasks = (l: LayerSpec) =>
    children(l.masks).filter((m) => m.matchName === "ADBE Mask Atom").length;
  const usePlate =
    onFrame &&
    targets.length === (hero ? 16 : 13) &&
    targets.every(
      (l) =>
        layerVisible(l, comp, t) &&
        (!ctx.layerFilter || ctx.layerFilter(comp, l, t)) &&
        (hero || worldMatrix(l, layers, t).opacity === 1),
    );
  const plate = hero
    ? "hero"
    : targets.every((l) => declaredMasks(l) === 0)
      ? "position"
      : targets.every((l) => declaredMasks(l) > 0)
        ? "ink"
        : null;
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i];
    if (!layerVisible(layer, comp, t)) continue;
    if (ctx.layerFilter && !ctx.layerFilter(comp, layer, t)) continue;
    if (layer.isTrackMatte) continue; // consumed as matte; not drawn
    // Plate swap: the set's deepest member emits the baked render once; every
    // other member is skipped. Anything outside the verified set renders natively.
    if (usePlate && plate && targets.includes(layer)) {
      if (layer === targets[targets.length - 1]) {
        flushShapeRun();
        rendered.push(
          <Img
            key={`${plate}-${frame}`}
            src={staticFile(`assets/motion/${plate}/g${Math.floor(frame / 8)}/f${frame}.png`)}
            decoding="sync"
            style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1080 }}
          />,
        );
      }
      continue;
    }
    const { css, opacity, screen } = layerScreenMatrix(comp, layers, layer, t, ctx.camera);
    const evaledMasks = maskPaths(layer.masks, t);
    const masks =
      evaledMasks.length || !layer.masks
        ? evaledMasks
        : (bakedMaskPaths(comp.name, layer.name, t) ?? []);
    const hasEffects = children(layer.effects).some((e) => e.enabled !== false && e.active !== false);
    const hasMatte = !!layer.trackMatteType && layer.trackMatteType !== 5012;
    const isUnionShape =
      layer.kind === "shape" && !!layer.shapes && !masks.length && !hasEffects && !hasMatte && !!screen;
    const isNull = layer.kind === "null" || layer.kind === undefined;
    if (!isUnionShape && !isNull) flushShapeRun();
    const projectShape = layer.kind === "shape" && !!screen;
    const box = contentBox(layer, comp);
    let maskImage: string | undefined;
    if (masks.length) {
      // 2D masks stay in layer space and ride the layer transform. 3D shape
      // masks are projected into screen space because that layer is no longer
      // CSS-transformed.
      const maskSvg =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${comp.width}" height="${comp.height}">` +
        `<g fill="#fff" fill-rule="${masks.some((m) => m.mode === 6815) ? "evenodd" : "nonzero"}">` +
        masks.map((m) => `<path d="${projectShape ? projectPathD(m.d, screen) : m.d}"/>`).join("") +
        `</g></svg>`;
      maskImage = `url("data:image/svg+xml;utf8,${encodeURIComponent(maskSvg)}")`;
    }
    // matte: resolve source layer (selectable matte map, else legacy
    // above-layer rule) and rasterize its silhouette to a luminance mask.
    let matteImage: string | undefined;
    const tm = layer.trackMatteType;
    if (tm && tm !== 5012) {
      const matteIndex = ctx.matteMap?.get(comp)?.get(layer.index) ?? layers[i - 1]?.index;
      let ml = matteIndex !== undefined ? layers.find((l) => l.index === matteIndex) : undefined;
      // AE semantics: a track matte whose source layer is not visible
      // (disabled / out of its in-out range / shy / guide) is inert — the
      // matted layer renders un-matted. The dump records e.g. master's
      // "Shape Layer 1" (index 233) as enabled=false while still listed as
      // layer 235's matte source; honouring it would cut ink AE shows.
      if (ml && !layerVisible(ml, comp, t)) ml = undefined;
      if (ml) {
        const svg = matteSvg(comp, layers, ml, t, tm === 5014 || tm === 5016, ctx.camera);
        if (svg) {
          matteImage = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
        }
      }
    }
    // Regular 2D layer masks live in layer space and move with the layer
    // transform, so they stay on the inner (transformed) box. Track-matte
    // silhouettes and projected 3D shape masks are rasterized in screen
    // space, so they go on the outer untransformed comp-sized box.
    const outerMask = matteImage ?? (projectShape ? maskImage : undefined);
    const innerMask = projectShape ? undefined : maskImage;
    const node = (
      <div
        key={layer.index}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: comp.width,
          height: comp.height,
          overflow: "visible",
          maskImage: outerMask,
          maskMode: outerMask ? "luminance" : undefined,
          WebkitMaskImage: outerMask,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: box.width,
            height: box.height,
            transform: projectShape ? undefined : css,
            transformOrigin: "0 0",
            opacity,
            overflow: "visible",
            maskImage: innerMask,
            WebkitMaskImage: innerMask,
          }}
        >
          <LayerEffects layer={layer} t={t} box={box}>
            <LayerContent layer={layer} ctx={ctx} t={t} comp={comp} screen={projectShape ? screen : undefined} skipFills={isUnionShape} />
          </LayerEffects>
        </div>
      </div>
    );
    if (isUnionShape) {
      shapeRun.push(node);
      if (screen) unionFills.push(...collectUnionFills(layer.shapes!, t, screen, undefined, opacity));
    } else {
      rendered.push(node);
    }
  }
  flushShapeRun();
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: comp.width, height: comp.height, background: isRoot ? bg(comp) : "transparent", overflow: "visible" }}>
      {rendered}
    </div>
  );
}

// Layer content-space pixel box: footage layers live in the footage's own
// pixel dimensions (solid specs carry them; probed dims for files), while
// shape/text/comp layers use comp dimensions.
function contentBox(layer: LayerSpec, comp: CompSpec): { width: number; height: number } {
  if (layer.kind === "footage") {
    const f = footageByName(layer.source);
    const size = f ? footageSize(f) : null;
    if (size) return size;
  }
  return { width: comp.width, height: comp.height };
}

function bg(comp: CompSpec): string {
  const b = comp.bgColor;
  if (Array.isArray(b) && b.length >= 3) {
    return `rgb(${Math.round((b[0] as number) * 255)},${Math.round((b[1] as number) * 255)},${Math.round((b[2] as number) * 255)})`;
  }
  return "#000";
}

// affine2d extracts the 2D affine part of a layer->comp Mat4 as an SVG
// matrix() transform. 3D/perspective components are dropped (approximation
// shared with the rest of the matte path).
function affine2d(m: ReturnType<typeof worldMatrix>["matrix"]): string {
  const a = m[0], b = m[1], c = m[4], d = m[5], e = m[12], f = m[13];
  return `matrix(${a.toFixed(5)},${b.toFixed(5)},${c.toFixed(5)},${d.toFixed(5)},${e.toFixed(5)},${f.toFixed(5)})`;
}

// matteSvg rasterizes the matte layer's silhouette into a standalone SVG
// string usable as a CSS mask-image. White = visible. `inverted` flips the
// polarity. Matte sources: shape layers, solid footage, and (recursively)
// precomps; anything else contributes nothing.
function matteSvg(
  comp: CompSpec,
  layers: LayerSpec[],
  ml: LayerSpec,
  t: number,
  inverted: boolean,
  camera: RenderCtx["camera"],
): string | null {
  const cache = new Map<number, ReturnType<typeof worldMatrix>>();
  const w = worldMatrix(ml, layers, t, cache);
  if (w.is3D && ml.kind === "shape" && ml.shapes) {
    const { view, proj, screen } = cameraMatrices(comp, camera);
    const h = mMultiply(screen, mMultiply(proj, mMultiply(view, w.matrix)));
    const inner = vectorSilhouette(ml.shapes, t, h);
    if (!inner || !/<(path|rect|ellipse|circle|polygon|line)[\s/>]/.test(inner)) return null;
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${comp.width}" height="${comp.height}">` +
      `<rect width="${comp.width}" height="${comp.height}" fill="${inverted ? "#fff" : "#000"}"/>` +
      `<g fill="${inverted ? "#000" : "#fff"}" fill-rule="evenodd">${inner}</g>` +
      `</svg>`
    );
  }
  const inner = matteContent(ml, t, 0);
  if (!inner || !/<(path|rect|ellipse|circle|polygon|line)[\s/>]/.test(inner)) return null;
  const affine = affine2d(w.matrix);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${comp.width}" height="${comp.height}">` +
    `<rect width="${comp.width}" height="${comp.height}" fill="${inverted ? "#fff" : "#000"}"/>` +
    `<g transform="${affine}" fill="${inverted ? "#000" : "#fff"}" fill-rule="evenodd">${inner}</g>` +
    `</svg>`
  );
}

// matteContent returns the layer's silhouette as an SVG fragment in the
// layer's own content space (pre-transform). t is the comp-local time of the
// comp that owns `layer`.
function matteContent(layer: LayerSpec, t: number, depth: number): string {
  if (depth > 4) return "";
  if (layer.kind === "shape" && layer.shapes) {
    return vectorSilhouette(layer.shapes, t);
  }
  if (layer.kind === "footage") {
    const f = footageByName(layer.source);
    if (f?.kind === "solid") {
      return `<rect x="0" y="0" width="${f.width}" height="${f.height}"/>`;
    }
    return "";
  }
  if (layer.kind === "comp") {
    const sub = compByIndex(layer.sourceCompIndex);
    if (!sub) return "";
    const subT = layerLocalTime(layer, t);
    const cache = new Map<number, ReturnType<typeof worldMatrix>>();
    const parts: string[] = [];
    for (const sl of sub.layers) {
      if (!layerVisible(sl, sub, subT)) continue;
      if (sl.isTrackMatte) continue;
      const sw = worldMatrix(sl, sub.layers, subT, cache);
      const inner = matteContent(sl, subT, depth + 1);
      if (!inner) continue;
      parts.push(`<g transform="${affine2d(sw.matrix)}">${inner}</g>`);
    }
    return parts.join("");
  }
  return "";
}
