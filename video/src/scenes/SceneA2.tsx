import React from "react";
import { Img, staticFile } from "remotion";
import { aepTravel, seg } from "../design/easing.ts";
import { CUT_FRAMES, FPS } from "../design/timeScore.ts";
import { TOKENS } from "../design/tokens.ts";
import { LEFT_COLUMN_MAX_X } from "../layout/zones.ts";
import { compStrokes, strokeContours } from "./glyph.tsx";

// The authored A2 interlude frees the hidden left end of #13 from
// behind #19 instead of holding the plate flat. Geometry is the real
// kai-zoom comp at rest.
const { comp, strokes } = compStrokes("kai-zoom", { indices: [7, 20], poseT: 1 });
const part = (index: number) => {
  const stroke = strokes.find((s) => s.layer.index === index);
  if (!stroke) throw new Error(`Missing kai-zoom layer ${index}`);
  const paths = strokeContours(comp, stroke, 1);
  return (
    <path
      transform={paths[0].matrix}
      fillRule="evenodd"
      d={paths.map((p) => p.d).join(" ")}
    />
  );
};


const Plate: React.FC<{ frame: number }> = ({ frame }) => {
  if (frame >= 54 && frame < 82) {
    // The hidden left end of #13 emerges from behind #19.
    const u = aepTravel(seg(frame, 57, 68));
    const retire = aepTravel(seg(frame, 75, 82));
    return (
      <svg
        width={1080}
        height={1080}
        style={{
          position: "absolute",
          inset: 0,
          clipPath: `inset(0 0 0 ${LEFT_COLUMN_MAX_X}px)`,
          opacity: 1 - aepTravel(seg(frame, 78, 82)),
        }}
      >
        <defs>
          {/* The region of #13 that #19 covered at rest — the tip that was
              hidden, highlighted once it emerges. */}
          <clipPath id="kai-contact">{part(19)}</clipPath>
        </defs>
        <g transform="translate(474.3336 164.96) scale(1.32276)" fill={TOKENS.raw}>
          <g
            transform={`translate(${-22 * retire} ${50 * retire}) scale(${1 - 0.36 * retire})`}
          >
            <g opacity={0.87 * (1 - u)}>{part(20)}</g>
            <g transform={`translate(${-32 * u} ${136 * u})`}>{part(7)}</g>
            <g transform={`translate(${24 * u} ${-78 * u})`} fill={TOKENS.raw}>
              {part(13)}
              <g clipPath="url(#kai-contact)" fill={TOKENS.accent} opacity={u}>
                {part(13)}
              </g>
            </g>
            <g transform={`translate(${-45 * u} 0)`}>{part(19)}</g>
          </g>
        </g>
      </svg>
    );
  }
  const set = frame < CUT_FRAMES.A1[1] ? "hero" : "opening";
  const sample = Math.min(frame, 98);
  return (
    <Img
      key={sample}
      decoding="sync"
      src={staticFile(`assets/motion/${set}/g${Math.floor(sample / 8)}/f${sample}.png`)}
      style={{ position: "absolute", inset: 0, clipPath: `inset(0 0 0 ${LEFT_COLUMN_MAX_X}px)` }}
    />
  );
};

const fude = compStrokes("STEP3 infer [checkpoint before wipe removal]", {
  pattern: /^FUDE S/,
  poseT: 6,
});
const fudeCenter = [
  (Math.min(...fude.strokes.map((s) => s.bbox[0])) +
    Math.max(...fude.strokes.map((s) => s.bbox[2]))) / 2,
  (Math.min(...fude.strokes.map((s) => s.bbox[1])) +
    Math.max(...fude.strokes.map((s) => s.bbox[3]))) / 2,
];
const fudePaths = fude.strokes.flatMap((stroke) => strokeContours(fude.comp, stroke, 6));

export const SceneA2: React.FC<{ t: number }> = ({ t }) => {
  const frame = Math.round(t * FPS);
  const enter = aepTravel(seg(frame, 32, 46));
  const clear = aepTravel(seg(frame, 48, 62));
  const rise = aepTravel(seg(frame, 90, 101));
  const early = frame >= 32 && frame < 62;
  const bridge = frame >= 90 && frame < 102;
  const transform = early
    ? `translate(${1230 - 425 * enter + 175 * clear} ${390 - 170 * clear}) scale(${0.69 + 0.23 * enter + 0.32 * clear})`
    : `translate(780 ${850 - 455 * rise}) scale(0.70)`;
  return (
    <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 0 0 ${LEFT_COLUMN_MAX_X}px)` }}>
      {frame >= 75 && frame < 82 && (
        <div style={{ position: "absolute", inset: 0, opacity: aepTravel(seg(frame, 75, 82)) }}>
          <Plate frame={82} />
        </div>
      )}
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translateY(${-1120 * aepTravel(seg(frame, 94, 100))}px)`,
          opacity: (early ? 1 - 0.78 * enter * (1 - clear) : 1) * (1 - aepTravel(seg(frame, 96, 100))),
        }}
      >
        <Plate frame={frame} />
      </div>
      {frame >= 36 && frame < 62 && (
        <Img
          decoding="sync"
          src={staticFile("assets/motion/hero/g4/f35.png")}
          style={{ position: "absolute", inset: 0, opacity: 0.26 * enter * (1 - clear) }}
        />
      )}
      {(early || bridge) && (
        <svg width={1080} height={1080} style={{ position: "absolute", inset: 0 }}>
          <g
            fill={TOKENS.raw}
            opacity={early ? enter * (1 - clear) : aepTravel(seg(frame, 95, 101))}
            transform={`${transform} translate(${-fudeCenter[0]} ${-fudeCenter[1]})`}
          >
            {fudePaths.map(({ d, matrix }, i) => <path key={i} d={d} transform={matrix} />)}
          </g>
        </svg>
      )}
    </div>
  );
};
