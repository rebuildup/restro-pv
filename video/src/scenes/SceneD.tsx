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
  // Source frames are the take38 24 fps reel. Beats: picks at src 113/128/143/158,
  // merge ~200-220, merged shape reselected ~264-275, move ~304-335, held from ~337.
  // The lower window stays on the pre-op state until the upper crown drag has
  // frozen at crownHold, so the two operations never move at the same time.
  // The move plays src304-335 across f355-367 and the result then holds
  // src335-380 until the cut, so the merged shape and its nine neighbours
  // can be compared calmly before the announcement.
  keys: [
    [start, 105],
    [start + 34, 112], // f329: still the idle four-stroke state
    [start + 37, 122], // f332: first stroke picked
    [start + 40, 137], // f335: second stroke picked
    [start + 43, 152], // f338: third stroke picked
    [start + 46, 168], // f341: fourth picked, all four names lit
    [start + 49, 200], // f344: merge command runs
    [start + 52, 235], // f347: merge lands as a single layer
    [start + 56, 278], // f351: only Ae_Restro merged shape selected
    [start + 58, 300], // f353: settled at the origin
    [start + 60, 304], // f355: origin hold, move begins next
    [start + 72, 335], // f367: arrives at the destination
    [end, 380], // f374: held result, neighbours still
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
  // The upper window clears while the lower picks and merge run, so its exit
  // never overlaps the merged shape's move or the held comparison. The lower
  // window holds the result until the cut to the announcement.
  const exit = upper ? easeInOutCubic(seg(frame, start + 40, start + 52)) : 0;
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
          stroke field spanning x~980-2020; the moved ink reaches y~910, so
          the crop keeps margin below the destination instead of touching
          the viewer edge. */}
      <Crop
        feed={feed}
        x={upper ? 612 : 980}
        y={upper ? 155 : 320}
        sourceWidth={upper ? 1180 : 1020}
        height={upper ? 324 : 354}
        filter={upper ? "contrast(1.05)" : "saturate(3) contrast(1.12)"}
      />
      <div style={{ height: 2 }} />
      {/* take38's timeline name column sits at source x~50-370 (the dropdown
          columns Track Matte / Parent & Link start ~x445), so the lower crop
          frames the layer names and their selection rows, not the switches.
          y1050-1203 keeps the four picked rows and the merged row inside
          with margin above and below. */}
      <Crop
        feed={feed}
        x={upper ? 12 : 50}
        y={upper ? 966 + 122 * follow : 1050}
        sourceWidth={upper ? 380 : 320}
        height={upper ? 222 : 270}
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
