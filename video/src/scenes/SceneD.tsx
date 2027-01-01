import React from "react";
import { Freeze, OffthreadVideo, Sequence, staticFile } from "remotion";
import { easeInOutCubic, seg } from "../design/easing.ts";
import { CUT_FRAMES, FPS } from "../design/timeScore.ts";
import { TOKENS, TYPE } from "../design/tokens.ts";
import { STAGE_MIN_X } from "../layout/zones.ts";

const [start, end] = CUT_FRAMES.D;
const crownHold = start + 52;
const width = 564;

// Two independent real-device windows overlap out of step: the upper one
// runs the Decompose command on the crown, the lower one runs take38's
// merge — four strokes selected individually, merged into
// `Ae_Restro merged shape`, that one layer reselected and moved while the
// nine neighbours stay put. Both takes are 24 fps, 2560 px wide; every
// crop of a window shares its source clock.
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
    [start + 8, 110],
    [start + 16, 132],
    [start + 22, 180],
    [start + 34, 293], // crown selected
    [crownHold, 320],
    [crownHold + 1, 321],
  ],
};

const merge: Feed = {
  src: "assets/rec/merge-take38.mp4",
  height: 1468,
  // Source frames are the take38 24 fps reel: the four picks, the merge
  // command, the merged-shape reselect, then the move and the held result.
  keys: [
    [start, 105],
    [start + 12, 112],
    [start + 17, 122], // first stroke picked
    [start + 22, 137], // second stroke picked
    [start + 27, 152], // third stroke picked
    [start + 32, 168], // fourth picked, all four names lit
    [start + 37, 200], // merge command runs
    [start + 42, 235], // merge lands as a single layer
    [start + 47, 278], // only Ae_Restro merged shape selected
    [start + 49, 300], // settled at the origin
    [start + 51, 304], // origin hold, move begins next
    [start + 66, 335], // arrives at the destination
    [start + 79, 380], // held result, neighbours still
  ],
};

const Crop: React.FC<{
  feed: Feed;
  x: number;
  y: number;
  sourceWidth: number;
  height: number;
  filter: string;
  outWidth?: number;
}> = ({ feed, x, y, sourceWidth, height, filter, outWidth = width }) => {
  const scale = outWidth / sourceWidth;
  return (
    <div
      style={{
        position: "relative",
        width: outWidth,
        height,
        overflow: "hidden",
        filter,
      }}
    >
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
  // Both windows stay to the end; focus moves from the upper Decompose to
  // the lower merge over f319..f337 (handoff +24..+42), so the operations
  // overlap out of step but never split attention at the same instant.
  const scale = upper ? 0.73 + 0.27 * focus : 0.74 + 0.26 * focus;
  const left = upper ? 492 - 4 * focus : 600 - 98 * focus;
  const top = upper ? 10 : 580 - 158 * focus;
  // Zoom the upper viewer onto the decompose detail (final x789..1491,
  // y187..588): the four moving diagonal strokes plus both fixed bars.
  const detail = easeInOutCubic(seg(frame, start + 23, start + 33));
  // Follow the generated layers down to rows 8–13 as the crown is selected,
  // late enough that the upper expansion reads before the scroll begins.
  const follow = easeInOutCubic(seg(frame, start + 17, start + 30));
  const event =
    frame < start + 31
      ? ""
      : frame < start + 37
        ? "selected 4"
        : frame < start + 49
          ? "Restro: Merge"
          : "";
  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        width,
        transformOrigin: "0 0",
        transform: `scale(${scale})`,
        background: TOKENS.aeLine,
        boxShadow: `0 ${6 + 9 * focus}px ${16 + 16 * focus}px rgba(0,0,0,0.38)`,
        filter: `brightness(${0.86 + 0.14 * focus})`,
      }}
    >
      {/* Below, the full selected glyph with its crown over the
          timeline. take38's comp viewer sits at x576-2013/y177-984 with the
          stroke field spanning x~980-2020; the moved ink reaches y~910, so
          the crop keeps margin below the destination instead of touching
          the viewer edge. */}
      <Crop
        feed={feed}
        x={upper ? 612 + 177 * detail : 980}
        y={upper ? 155 + 32 * detail : 320}
        sourceWidth={upper ? 1180 - 478 * detail : 1020}
        height={upper ? 322 : 338}
        filter={upper ? "contrast(1.05)" : "saturate(3) contrast(1.12)"}
      />
      {upper && frame < start + 24 && (
        /* The real Decompose command on the same clock, at the right of
           the viewer over a white margin — the command itself, not the
           glyph. */
        <div
          style={{
            position: "absolute",
            right: 6,
            top: 6,
            width: 146,
            height: 130,
            background: TOKENS.paper,
            padding: 4,
          }}
        >
          <Crop
            feed={feed}
            x={2398}
            y={486}
            sourceWidth={116}
            outWidth={138}
            height={122}
            filter="contrast(1.1)"
          />
        </div>
      )}
      {/* take38 was executed via app.findMenuCommandId('Restro: Merge') +
          app.executeCommand, so no UI click exists to show. Selection is
          quoted from the take38 log (docs/verification/goal/take38.txt); the
          command name comes from the capture script — shown as editorial
          typography on the empty margin right of the glyph, not as UI. */}
      {!upper && event && (
        <div
          style={{
            position: "absolute",
            right: 12,
            top: 24,
            width: 225,
            textAlign: "right",
            fontFamily: TYPE.uiFont,
            fontWeight: TYPE.uiBold,
            fontSize: 27,
            lineHeight: 1.15,
            color: TOKENS.raw,
          }}
        >
          {event}
        </div>
      )}
      <div style={{ height: 2 }} />
      {/* take38's timeline name column is trimmed to source x~94-358 (the
          dropdown columns Track Matte / Parent & Link start ~x445), so the
          lower crop frames only the layer names and their selection rows.
          The merged row is the one result this window exists to show, so it
          gets the taller share. y1062-1348 keeps the four picked rows and
          the merged row inside with margin above and below. */}
      <Crop
        feed={feed}
        x={upper ? 12 : 94}
        y={upper ? 966 + 122 * follow : 1062}
        sourceWidth={upper ? 380 : 264}
        height={upper ? 222 : 286}
        filter="contrast(1.16)"
      />
    </div>
  );
};

export const SceneD: React.FC<{ t: number }> = ({ t }) => {
  const frame = Math.round(t * FPS);
  if (frame < start || frame >= end) return null;
  const handoff = easeInOutCubic(seg(frame, start + 24, start + 42));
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
      {/* Hold the upper crops once the source loses focus at s320; the
          window itself stays until the cut. */}
      <Freeze frame={crownHold} active={frame >= crownHold}>
        <Window feed={decompose} frame={frame} focus={1 - handoff} />
      </Freeze>
      <Window feed={merge} frame={frame} focus={handoff} />
    </div>
  );
};
