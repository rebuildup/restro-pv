import React from "react";
import { CompView } from "../ae/layer.tsx";
import { masterComp } from "../ae/project.ts";
import { easeInOutCubic, easeOutCubic, rampQuadratic, seg } from "../design/easing.ts";
import { CUT_FRAMES, FPS, SALES_PREVIEW } from "../design/timeScore.ts";
import { COLOR } from "../design/tokens.ts";
import { chromeBaseCtx } from "../layout/Chrome.tsx";
import { LEFT_COLUMN_MAX_X, STAGE_MIN_X } from "../layout/zones.ts";
import { compStrokes, StrokeField, type StrokeItem, tintedStrokes } from "./glyph.tsx";

const [salesStart, end] = CUT_FRAMES.E;
const returnStart = CUT_FRAMES.E2[0];
const land = returnStart + 20;
const spine = "STROKE_022_runs9";

function bounds(strokes: StrokeItem[]) {
  const left = Math.min(...strokes.map((s) => s.bbox[0]));
  const top = Math.min(...strokes.map((s) => s.bbox[1]));
  const right = Math.max(...strokes.map((s) => s.bbox[2]));
  const bottom = Math.max(...strokes.map((s) => s.bbox[3]));
  return { x: (left + right) / 2, y: (top + bottom) / 2, right, height: bottom - top };
}

// Preserve the extracted spacing within each line. IDs are the actual stroke
// numbers, not indices into AE's reversed layer stack.
function line(name: string, count: number, y: number, height: number) {
  const { comp, strokes } = compStrokes(name, { pattern: /^STROKE_/, poseT: 0.5 });
  const ink = tintedStrokes(strokes, (s) => s.name === spine ? COLOR.brandRGB : COLOR.inkRGB);
  const byId = new Map(ink.map((s) => [Number(s.name.split("_")[1]), s]));
  if (ink.length !== count || byId.size !== count) {
    throw new Error(`Unexpected Restro stroke set: ${name}`);
  }
  const box = bounds(ink);
  const scale = height / box.height;
  return (first: number, last: number) => {
    const members = Array.from({ length: last - first + 1 }, (_, i) => {
      const stroke = byId.get(first + i);
      if (!stroke) throw new Error(`Missing stroke ${first + i} in ${name}`);
      return stroke;
    });
    const pivot = bounds(members);
    return {
      comp,
      members,
      pivot,
      scale,
      x: 767 + (pivot.x - box.x) * scale,
      y: y + (pivot.y - box.y) * scale,
    };
  };
}

function announcement() {
  // Match the cap and baseline of the existing Restro / 筆画復元 lockup.
  const jp = line("NEWMAT 販売中", 25, 624, 142);
  const en = line("NEWMAT BOOTH", 8, 486, 102);
  const lead = jp(20, 24);
  if (!lead.members.some((s) => s.name === spine)) {
    throw new Error(`Missing 中 spine: ${spine}`);
  }
  return {
    lead,
    runs: [
      { group: jp(11, 19), from: 0, to: 15 }, // 売
      { group: jp(0, 10), from: 6, to: 21 }, // 販
      { group: en(3, 7), from: 2, to: 16 }, // TH
      { group: en(1, 2), from: 6, to: 20 }, // OO
      { group: en(0, 0), from: 10, to: 23 }, // B
    ],
  };
}

type Group = ReturnType<typeof announcement>["lead"];
let cached: ReturnType<typeof announcement> | undefined;

// One parent transform per assembled unit. Only the incoming 中 has a
// relative move: seat the vertical through the box, then carry all five
// strokes as one. These are sales shapes, never samples of the filmed 筆.
const Unit: React.FC<{
  group: Group;
  x: number;
  y: number;
  zoom?: number;
  offset?: number;
}> = ({ group, x, y, zoom = 1, offset = 0 }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      transformOrigin: "0 0",
      transform: `scale(${group.scale * zoom}) translate(${-group.pivot.x}px, ${-group.pivot.y}px)`,
    }}
  >
    <StrokeField
      comp={group.comp}
      strokes={group.members}
      poseT={0.5}
      strokeTransform={(s) => offset && s.name === spine ? `translateY(${offset}px)` : undefined}
      zIndex={(s) => s.name === spine ? 1 : 0}
    />
  </div>
);

export const SceneE: React.FC<{ t: number }> = ({ t }) => {
  const frame = Math.round(t * FPS);
  if (frame < SALES_PREVIEW || frame >= end) return null;
  // Reuse the entire base plane at the loop pose. Filtering the master to
  // just the character changes the union of consecutive vector fills.
  const thumbnail = <CompView comp={masterComp()} ctx={chromeBaseCtx} t={0} />;
  if (frame >= land) return thumbnail;

  const { lead, runs } = (cached ??= announcement());
  const local = frame - salesStart;
  const travel = 1 - easeOutCubic(seg(frame, SALES_PREVIEW, salesStart + 10));
  const seat = 1 - easeInOutCubic(seg(frame, SALES_PREVIEW, salesStart - 1));
  const zoom = 1 + 0.42 * (1 - easeInOutCubic(seg(local, -2, 10)));
  // Lift the lockup as a whole. The aperture opens at the seated spine's
  // original position; the thumbnail camera, grid and character never pan.
  const lift = 740 * 2 * rampQuadratic(seg(frame, returnStart - 7, returnStart + 5));
  const radius = 800 * easeOutCubic(seg(frame, returnStart - 1, land));
  return (
    <>
      {lift < 700 && (
        <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 0 0 ${STAGE_MIN_X}px)` }}>
          <Unit
            group={lead}
            x={lead.x - (lead.x - 512) * travel}
            y={lead.y - 32 * travel - lift}
            zoom={zoom}
            offset={122 * seat}
          />
          {runs.map(({ group, from, to }) => {
            if (local < from) return null;
            const right = group.x + (group.pivot.right - group.pivot.x) * group.scale;
            const remaining = 1 - easeOutCubic(seg(local, from, to));
            return (
              <Unit
                key={`${group.comp.name}-${group.members[0].name}`}
                group={group}
                x={group.x - (right - STAGE_MIN_X) * remaining}
                y={group.y - lift}
              />
            );
          })}
        </div>
      )}
      {frame >= returnStart && (
        <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 0 0 ${LEFT_COLUMN_MAX_X}px)` }}>
          <div style={{ position: "absolute", inset: 0, clipPath: `circle(${radius}px at ${lead.x}px ${lead.y}px)` }}>
            {thumbnail}
          </div>
        </div>
      )}
    </>
  );
};
