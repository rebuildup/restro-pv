import React from "react";
import { aepRelease, aepSettle, aepTravel, seg } from "../design/easing.ts";
import {
  type Artwork,
  loadArtwork,
  placement,
  sceneCWorkSources,
  type Work,
} from "../design/sceneCworks.ts";
import { CUT_FRAMES, FPS } from "../design/timeScore.ts";
import { TOKENS } from "../design/tokens.ts";

type Piece = Artwork["pieces"][number];
type Action = { pieces: Piece[]; age: number };

function ink(piece: Piece, transform?: string, fill?: string) {
  return (
    <g key={piece.id} transform={transform} fill={fill}>
      {piece.paths.map(({ d, matrix }, i) => <path key={i} d={d} transform={matrix} />)}
    </g>
  );
}

const pivot = (x: number, y: number, motion: string) =>
  `translate(${x} ${y}) ${motion} translate(${-x} ${-y})`;

// The four lower marks first exist as holes in the lattice. As each
// punches through the last rule, the negative becomes a positive drop.
// Use the very same transformed contours for both sides of the edge.
function Rain({ pieces, age }: Action) {
  const drops = pieces.filter((p) => p.id >= 8).map((p) => {
    // Left to right in this dump: 008, 011, 009, 010.
    const lag = [0, 4, 6, 2][p.id - 8];
    const fall = aepSettle(seg(age, lag, lag + 12), { pullback: 0.03, overshoot: 0.09 });
    const dx = [97, -34, -93, 38][p.id - 8];
    const dy = [178, 246, 182, 267][p.id - 8];
    return ink(p, `translate(${dx * (1 - fall)} ${-dy * (1 - fall)})`);
  });
  return (
    <>
      <defs>
        <mask id="c-perforation" maskUnits="userSpaceOnUse" x={400} y={140} width={500} height={360}>
          <rect x={400} y={140} width={500} height={360} fill="white" />
          <g fill="black">{drops}</g>
        </mask>
        <clipPath id="c-spill"><rect x={360} y={476} width={570} height={210} /></clipPath>
      </defs>
      <g mask="url(#c-perforation)">
        {pieces.filter((p) => p.id < 8).map((p) => ink(p))}
      </g>
      <g clipPath="url(#c-spill)" fill={TOKENS.accent}>{drops}</g>
    </>
  );
}

// Three real forks. Project the two arms of each tree from nearly
// edge-on, rooted at the trunk rather than at the stroke's bounding box.
// The back crown opens first and the two front boughs overtake it.
const forks = [
  { x: 638, y: 241, bar: 0, trunk: 1, left: 2, right: 3, lag: 0, tone: TOKENS.secondary },
  { x: 535, y: 432, bar: 4, trunk: 6, left: 7, right: 8, lag: 4, tone: TOKENS.muted },
  { x: 734, y: 432, bar: 5, trunk: 9, left: 10, right: 11, lag: 8, tone: TOKENS.raw },
];

function Canopy({ pieces, age }: Action) {
  return forks.map(({ x, y, bar, trunk, left, right, lag, tone }) => (
    <g key={trunk} fill={tone}>
      {[trunk, bar, left, right].map((id) => {
        const piece = pieces.find((p) => p.id === id)!;
        if (id === trunk) return ink(piece);
        const start = lag + (id === bar ? 0 : id === left ? 2 : 4);
        const folded = 1 - aepSettle(seg(age, start, start + 12), { pullback: 0.04 });
        const width = Math.cos(folded * 1.24);
        const tilt = id === bar ? 0 : (id === left ? -17 : 17) * folded;
        return ink(piece, pivot(x, y, `rotate(${tilt}) scale(${width} 1)`));
      })}
    </g>
  ));
}

// An outer frame of 風 (ids 0, 1, 8) stays fixed in black while the inner
// rotor (ids 2..7) unwinds around (638, 400); the per-stroke angle resolves
// the blob into the insect-like rest pose.
function Gust({ pieces, age }: Action) {
  return (
    <>
      {pieces.map((p) => {
        if (p.id === 0 || p.id === 1 || p.id === 8) {
          return ink(p, undefined, TOKENS.raw);
        }
        const spin = 1 - aepRelease(age, [0, 23]);
        const motion = pivot(
          638,
          400,
          `rotate(${-(90 + p.id * 11) * spin}) scale(${1 - 0.32 * spin})`,
        );
        return ink(p, motion, TOKENS.secondary);
      })}
    </>
  );
}

// The shuttles pass under one upright of 日 and over the other.
// Cut the moving weft in *loom space*, not local stroke space, so the
// occlusion switches precisely at the warp even during the throw.
function Loom({ pieces, age }: Action) {
  const rows = [15, 16, 20].map((id, i) => {
    const u = aepTravel(seg(age, i * 2, i * 2 + 12));
    const side = i === 1 ? -1 : 1;
    return ink(
      pieces.find((p) => p.id === id)!,
      `translate(${side * 165 * (1 - u)} 0)`,
      i === 1 ? TOKENS.accent : TOKENS.secondary,
    );
  });
  const thread = (front: boolean) => rows.map((row, i) => (
    <g key={i} clipPath={(i === 1) === front ? "url(#c-left)" : "url(#c-right)"}>{row}</g>
  ));
  return (
    <>
      <defs>
        <clipPath id="c-left"><rect x={380} y={140} width={272} height={500} /></clipPath>
        <clipPath id="c-right"><rect x={652} y={140} width={310} height={500} /></clipPath>
      </defs>
      {pieces.filter((p) => ![15, 16, 17, 18, 20].includes(p.id)).map((p) => {
        if (p.id !== 14) return ink(p);
        // The long curved slash tightens the final pick from above.
        const loose = 1 - aepRelease(age, [6, 16]);
        return ink(p, `rotate(${-16 * loose} 752 178)`, TOKENS.muted);
      })}
      {thread(false)}
      {pieces
        .filter((p) => p.id === 17 || p.id === 18)
        .map((p) => ink(p, undefined, TOKENS.raw))}
      {thread(true)}
    </>
  );
}

const actions = { rain: Rain, canopy: Canopy, gust: Gust, loom: Loom };
const works = sceneCWorkSources();
const cache = new Map<Work, Artwork>();

export const SceneC: React.FC<{ t: number }> = ({ t }) => {
  const frame = Math.round(t * FPS);
  const local = frame - CUT_FRAMES.C[0];
  if (local < 0 || frame >= CUT_FRAMES.C[1]) return null;
  return (
    <svg width={1080} height={1080} style={{ position: "absolute", inset: 0 }} fill={TOKENS.raw}>
      {works.map((work) => {
        const { x, y, size } = placement(work, frame);
        if (y - size > 1080 || y + size < 0) return null;
        const art = cache.get(work) ?? loadArtwork(work);
        cache.set(work, art);
        const Action = actions[work.id as keyof typeof actions];
        return (
          <g key={work.id} transform={`translate(${x} ${y}) scale(${art.scale}) translate(${-art.cx} ${-art.cy})`}>
            <Action pieces={art.pieces} age={local - work.act[0]} />
          </g>
        );
      })}
    </svg>
  );
};
