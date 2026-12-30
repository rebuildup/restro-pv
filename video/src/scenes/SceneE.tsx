import React from "react";
import { CompView } from "../ae/layer.tsx";
import { masterComp } from "../ae/project.ts";
import { aepRelease, aepSettle, easeInOutCubic, easeOutCubic, seg } from "../design/easing.ts";
import { CUT_FRAMES, FPS } from "../design/timeScore.ts";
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
      { group: jp(11, 19), from: 13 }, // 売
      { group: jp(0, 10), from: 16 }, // 販
      { group: en(3, 7), from: 18 }, // TH
      { group: en(1, 2), from: 20 }, // OO
      { group: en(0, 0), from: 22 }, // B
    ],
  };
}

type Group = ReturnType<typeof announcement>["lead"];
let cached: ReturnType<typeof announcement> | undefined;

// One parent transform per assembled unit. The lead 中 keeps its single
// spine seat; every other unit animates stroke-by-stroke with age, each
// stroke dropping in vertically (alternating sides) and un-squashing on
// the stroke's own center. These are sales shapes, never samples of the
// filmed 筆.
const Unit: React.FC<{
  group: Group;
  x: number;
  y: number;
  zoom?: number;
  offset?: number;
  age?: number;
  frame: number;
}> = ({ group, x, y, zoom = 1, offset = 0, age, frame }) => (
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
      strokeTransform={(s, i) => {
        const center = (s.bbox[1] + s.bbox[3]) / 2;
        const delay =
          s.name === spine ? 7 : age === undefined ? 5 : (i % 3) + (group.y > 550 ? 2 : 0);
        const out = aepRelease(frame, [
          returnStart - 7 + delay,
          returnStart + 3 + delay,
        ]);
        const lift = (850 * out) / (group.scale * zoom);
        if (age === undefined) {
          return `translateY(${(s.name === spine ? offset : 0) - lift}px)`;
        }
        const q =
          1 -
          aepSettle(seg(age, (i % 4) * 2, (i % 4) * 2 + 11), {
            pullback: 0,
            overshoot: 0.04,
          });
        const dy = (i % 2 ? -1 : 1) * 105 * q - lift;
        return `translateY(${center + dy}px) scaleY(${Math.max(0, 1 - q)}) translateY(${-center}px)`;
      }}
      // The red spine threads BEHIND top bar #20 but in front of #24.
      zIndex={(s) => {
        const id = Number(s.name.split("_")[1]);
        if (id === 24) return 0;
        if (s.name === spine) return 1;
        return 2;
      }}
    />
  </div>
);

export const SceneE: React.FC<{ t: number }> = ({ t }) => {
  const frame = Math.round(t * FPS);
  if (frame < salesStart || frame >= end) return null;
  // Reuse the entire base plane at the loop pose. Filtering the master to
  // just the character changes the union of consecutive vector fills.
  const thumbnail = <CompView comp={masterComp()} ctx={chromeBaseCtx} t={0} />;
  if (frame >= land) return thumbnail;

  const { lead, runs } = (cached ??= announcement());
  const local = frame - salesStart;
  const seat = 1 - easeInOutCubic(seg(local, 2, 14));
  const travel = 1 - easeInOutCubic(seg(local, 12, 25));
  const zoom = 1 + 1.05 * travel;
  const radius = 800 * easeOutCubic(seg(frame, returnStart - 1, land));
  return (
    <>
      {frame >= returnStart && (
        <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 0 0 ${LEFT_COLUMN_MAX_X}px)` }}>
          <div style={{ position: "absolute", inset: 0, clipPath: `circle(${radius}px at ${lead.x}px ${lead.y}px)` }}>
            {thumbnail}
          </div>
        </div>
      )}
      {frame < returnStart + 10 && (
        <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 0 0 ${STAGE_MIN_X}px)` }}>
          <Unit
            group={lead}
            x={lead.x + (780 - lead.x) * travel}
            y={lead.y + (524 - lead.y) * travel}
            zoom={zoom}
            offset={-242 * seat}
            frame={frame}
          />
          {runs.map(({ group, from }) => {
            if (local < from) return null;
            return (
              <Unit
                key={`${group.comp.name}-${group.members[0].name}`}
                group={group}
                x={group.x}
                y={group.y}
                age={local - from}
                frame={frame}
              />
            );
          })}
        </div>
      )}
    </>
  );
};
