import React from "react";
import { Freeze, OffthreadVideo, Sequence, staticFile } from "remotion";
import { easeInOutCubic, easeOutCubic, seg } from "../design/easing.ts";
import { CUT_FRAMES, FPS } from "../design/timeScore.ts";
import { TOKENS } from "../design/tokens.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";

const [start, end] = CUT_FRAMES.D;
const crownHold = start + 34;
const width = 564;

// Both takes are 24 fps, 2560 px wide. Each crop uses the same edit as
// its sibling: the viewer and its timeline are always on one source frame.
// take38 is a single continuous real-device take: four strokes are selected
// individually, merged into `Ae_Restro merged shape`, that one layer is
// reselected and moved while the nine neighbours stay put.
interface Feed {
  src: string;
  height: number;
  keys: readonly (readonly [outputFrame: number, sourceFrame: number])[];
}

const decompose: Feed = {
  src: "assets/rec/decompose-drag.mp4",
  height: 1440,
  keys: [
    [start, 0],
    [start + 6, 110],
    [start + 10, 132],
    [start + 14, 180],
    [start + 23, 293], // crown selected
    [crownHold, 320],
    [crownHold + 1, 321],
  ],
};

const merge: Feed = {
  src: "assets/rec/merge-take38.mp4",
  height: 1468,
  // Source frames are the take38 24 fps reel. Beats: picks ~107-206,
  // merge ~212, merged shape ~256, reselect ~275, move ~297-327, hold 385+.
  keys: [
    [start, 100],
    [start + 9, 168], // strokes being picked one by one
    [start + 15, 206], // four highlighted names
    [start + 19, 250], // merge runs, single layer appears
    [start + 23, 275], // only Ae_Restro merged shape reselected
    [start + 27, 297], // the one shape starts to move
    [start + 54, 327], // move ends at the destination
    [start + 62, 370], // held result, neighbours still (f357 readable point)
    [start + 71, 425], // continued hold for origin/destination comparison
    [start + 79, 455],
  ],
};

const Crop: React.FC<{
  feed: Feed;
  x: number;
  y: number;
  sourceWidth: number;
  height: number;
  filter: string;
}> = ({ feed, x, y, sourceWidth, height, filter }) => {
  const scale = width / sourceWidth;
  return (
    <div style={{ position: "relative", height, overflow: "hidden", filter }}>
      {feed.keys.slice(0, -1).map(([from, source], i) => {
        const [to, next] = feed.keys[i + 1];
        const duration = to - from;
        return (
          <Sequence key={from} from={from} durationInFrames={duration} layout="none">
            <OffthreadVideo
              src={staticFile(feed.src)}
              muted
              trimBefore={source}
              playbackRate={duration === 1 ? 1 : (next - source) / duration}
              style={{
                position: "absolute",
                left: -x * scale,
                top: -y * scale,
                width: 2560 * scale,
                height: feed.height * scale,
              }}
            />
          </Sequence>
        );
      })}
    </div>
  );
};

const Window: React.FC<{
  feed: Feed;
  frame: number;
  focus: number;
}> = ({ feed, frame, focus }) => {
  const upper = feed === decompose;
  const exit = upper
    ? easeInOutCubic(seg(frame, end - 15, end - 6))
    : easeInOutCubic(seg(frame, end - 6, end));
  if (exit === 1) return null;

  // Trade space around a moving gutter. The small windows sit on opposite
  // edges; neither timeline passes behind the other during the exchange.
  const scale = upper ? 0.73 + 0.27 * focus : 0.75 + 0.25 * focus;
  const arrive = upper ? 0 : 1 - easeOutCubic(seg(frame, start + 3, start + 14));
  const left = upper ? 492 - 4 * focus : 634 - 132 * focus + 446 * arrive;
  const top = upper ? 22 - 8 * focus : 589 - 151 * focus;
  // Follow the generated layers down to rows 8–13 as the crown is selected.
  const follow = easeInOutCubic(seg(frame, start + 12, start + 21));
  return (
    <div
      style={{
        position: "absolute",
        left: left + 620 * exit,
        top,
        width,
        transformOrigin: "0 0",
        transform: `scale(${scale})`,
        background: TOKENS.aeLine,
        boxShadow: `0 ${6 + 9 * focus}px ${16 + 16 * focus}px rgba(0,0,0,0.38)`,
        filter: `brightness(${0.7 + 0.3 * focus})`,
      }}
    >
      {/* Below, the full selected glyph with its crown over the
          timeline. take38's comp viewer sits at x576-2013/y177-984 with the
          stroke field spanning x~980-2020, so the lower window crops that
          wider region to keep move origin and destination in frame. */}
      <Crop
        feed={feed}
        x={upper ? 612 : 980}
        y={upper ? 155 : 330}
        sourceWidth={upper ? 1180 : 1040}
        height={upper ? 324 : 325}
        filter={upper ? "contrast(1.05)" : "saturate(3) contrast(1.12)"}
      />
      <div style={{ height: 2 }} />
      <Crop
        feed={feed}
        x={upper ? 12 : 540}
        y={upper ? 966 + 122 * follow : 1068}
        sourceWidth={upper ? 380 : 540}
        height={upper ? 222 : 284}
        filter="contrast(1.16)"
      />
    </div>
  );
};

export const SceneD: React.FC<{ t: number }> = ({ t }) => {
  const frame = Math.round(t * FPS);
  if (frame < start || frame >= end) return null;
  const handoff = easeInOutCubic(seg(frame, crownHold, crownHold + 6));
  const uncover = easeInOutCubic(seg(frame, end - 5, end));
  return (
    <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 0 0 ${STAGE_MIN_X}px)` }}>
      <div
        style={{
          position: "absolute",
          inset: 0,
          left: STAGE_MIN_X + (1080 - STAGE_MIN_X) * uncover,
          background: TOKENS.aeBack,
          opacity: 0.42,
        }}
      />
      {/* Hold both crops before the source loses focus at s322. The
          window's position still follows the composition clock via props. */}
      <Freeze frame={crownHold} active={frame >= crownHold}>
        <Window feed={decompose} frame={frame} focus={1 - handoff} />
      </Freeze>
      <Window feed={merge} frame={frame} focus={handoff} />
    </div>
  );
};
