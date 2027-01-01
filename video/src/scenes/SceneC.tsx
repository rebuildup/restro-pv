import React from "react";
import {
  aepRelease,
  aepSettle,
  aepTravel,
  easeInOutCubic,
  seg,
} from "../design/easing.ts";
import {
  type Artwork,
  loadArtwork,
  placement,
  ROW_PITCH,
  type Work,
  WORK_SOURCES,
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

const byId = (pieces: Piece[], id: number) =>
  pieces.find((p) => p.id === id)!;

// The four lower marks first exist as holes in the lattice. As each
// punches through the last rule, the negative becomes a positive drop.
// The first drop shoots out of the lattice's own crossing — the same
// release Scene B gives its reconstructed stroke — before it lands.
function Rain({ pieces, age }: Action) {
  const lattice = pieces.filter((p) => p.id < 8);
  const crossX = lattice.reduce((s, p) => s + p.cx, 0) / lattice.length;
  const crossY = lattice.reduce((s, p) => s + p.cy, 0) / lattice.length;
  const drops = pieces
    .filter((p) => p.id >= 8)
    .sort((a, b) => a.id - b.id)
    .map((p) => {
    // Left to right in this dump: 008, 011, 009, 010.
    const lag = [0, 4, 6, 2][p.id - 8];
    const fall = aepSettle(seg(age, lag, lag + 12), { pullback: 0.03, overshoot: 0.09 });
    let dx = [97, -34, -93, 38][p.id - 8];
    let dy = [178, 246, 182, 267][p.id - 8];
    if (p.id === 8) {
      // First drop starts at the crossing and fires out of it like B's S05.
      dx = crossX - p.cx;
      dy = p.cy - crossY;
    }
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
        <clipPath id="c-overhead"><rect x={360} y={140} width={570} height={336} /></clipPath>
      </defs>
      <g mask="url(#c-perforation)">
        {lattice.map((p) => ink(p))}
      </g>
      {/* B's arriving S05 meets this drop: the first drop stays red and
          readable while it crosses the lattice, before the spill region. */}
      <g clipPath="url(#c-overhead)" fill={TOKENS.accent}>{drops[0]}</g>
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
  const cx = (Math.min(...pieces.map((p) => p.bbox[0])) +
    Math.max(...pieces.map((p) => p.bbox[2]))) / 2;
  const cy = (Math.min(...pieces.map((p) => p.bbox[1])) +
    Math.max(...pieces.map((p) => p.bbox[3]))) / 2;
  const radius =
    1.04 *
    Math.max(
      ...pieces.flatMap((p) => [
        cx - p.bbox[0],
        p.bbox[2] - cx,
        cy - p.bbox[1],
        p.bbox[3] - cy,
      ]),
    );
  return (
    <>
      {/* Deep blue field gives 風 its own silhouette; frame stays raw so
          its corners still read on paper, rotor alternating paper/accent. */}
      <circle cx={cx} cy={cy} r={radius} fill={TOKENS.secondary} />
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
        return ink(p, motion, p.id % 2 === 0 ? TOKENS.paper : TOKENS.accent);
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
    const p = pieces.find((q) => q.id === id)!;
    // Threads stretch horizontally inside their own footprint only.
    return ink(
      p,
      `translate(${side * 165 * (1 - u)} 0) ` +
        pivot(p.cx, p.cy, `scale(${1 + 0.15 * u} 1)`),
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

// The two legs of 舛 are opposing fans: each opens around its own foot,
// the left first, and they lock into the glyph's rest pose together.
function Dance({ pieces, age }: Action) {
  const footL: [number, number] = [byId(pieces, 14).bbox[2] - 34, byId(pieces, 14).bbox[3]];
  const footR: [number, number] = [byId(pieces, 13).bbox[0] + 19, byId(pieces, 13).bbox[3]];
  const leftIds = [8, 9, 11, 14];
  const rightIds = [10, 12, 13, 15];
  const uL = aepSettle(seg(age, 0, 12), { pullback: 0.03, overshoot: 0.08 });
  const uR = aepSettle(seg(age, 4, 16), { pullback: 0.03, overshoot: 0.08 });
  return (
    <>
      {pieces
        .filter((p) => !leftIds.includes(p.id) && !rightIds.includes(p.id))
        .map((p) => ink(p))}
      {leftIds.map((id) =>
        ink(
          byId(pieces, id),
          pivot(footL[0], footL[1], `rotate(${-34 * (1 - uL) - 12 * uL})`),
          TOKENS.accent,
        ))}
      {rightIds.map((id) =>
        ink(byId(pieces, id), pivot(footR[0], footR[1], `rotate(${30 * (1 - uR) + 12 * uR})`)))}
    </>
  );
}

// The spine of 東 drops in red while the lateral bars snap in from
// alternating sides; the boxed 日 is already standing.
function East({ pieces, age }: Action) {
  const spine = byId(pieces, 4);
  const drop = aepSettle(seg(age, 0, 14), { overshoot: 0.05 });
  const fall = (spine.bbox[3] - spine.bbox[1] + 40) * 0.68 * (1 - drop);
  const side = (id: number, dir: 1 | -1, lag: number, tone: string) => {
    const u = aepSettle(seg(age, lag, lag + 8), { overshoot: 0.12 });
    const p = byId(pieces, id);
    // Bars unfold inward from a narrow slice around their own centre,
    // with only a short slide so neighbours are never reached.
    return ink(
      p,
      `translate(${dir * 24 * (1 - u)} 0) ` +
        pivot(p.cx, p.cy, `scale(${0.25 + 0.75 * u} 1)`),
      tone,
    );
  };
  return (
    <>
      {side(0, -1, 2, TOKENS.raw)}
      {side(3, 1, 4, TOKENS.muted)}
      {ink(byId(pieces, 1), undefined, TOKENS.raw)}
      {ink(byId(pieces, 2), undefined, TOKENS.muted)}
      {side(5, -1, 6, TOKENS.secondary)}
      {side(6, 1, 8, TOKENS.secondary)}
      {ink(spine, `translate(0 ${-fall - 60 * drop})`, TOKENS.accent)}
    </>
  );
}

// Three depth planes open out of one flattened, foreshortened stack:
// the rear crown first in blueprint blue, then the 冖 canopy, then the
// front mass of 夕.
function Dream({ pieces, age }: Action) {
  const baseY = Math.max(...pieces.map((p) => p.bbox[3]));
  const planes = [
    { ids: [0, 1, 2], lag: 0, tone: TOKENS.secondary },
    { ids: [3, 4, 5, 6, 7, 8, 9], lag: 3, tone: TOKENS.muted },
    { ids: [10, 11, 12, 13], lag: 6, tone: TOKENS.raw },
  ];
  return (
    <>
      {planes.map(({ ids, lag, tone }, i) => {
        const u = aepSettle(seg(age, lag, lag + 12), { pullback: 0.02, overshoot: 0.06 });
        // Overscale past rest to 1.15 so the opened planes read deeper.
        const squash = 0.22 + 0.93 * u;
        const stackY = baseY - (planes.length - 1 - i) * 36;
        return ids.map((id) => {
          const p = byId(pieces, id);
          const dy = (stackY - p.bbox[3]) * (1 - u);
          return ink(
            p,
            `translate(0 ${dy}) ` + pivot(p.cx, p.bbox[3], `scale(1 ${squash})`),
            tone,
          );
        });
      })}
    </>
  );
}

// The drops inside 雨 fall toward the lower half of 路, which rises to
// meet them; the eaves and the carrier stay put.
function Dew({ pieces, age }: Action) {
  const dripIds = [5, 6, 7, 8];
  const clusterIds = pieces.filter((p) => p.id >= 10).map((p) => p.id);
  return (
    <>
      {pieces
        .filter((p) => !dripIds.includes(p.id) && p.id < 10)
        .map((p) => ink(p))}
      {dripIds.map((id, i) => {
        const u = aepSettle(seg(age, i * 2, i * 2 + 10), { overshoot: 0.06 });
        return ink(byId(pieces, id), `translate(0 ${-150 * (1 - u)})`, TOKENS.secondary);
      })}
      {clusterIds.map((id, i) => {
        const u = aepSettle(seg(age, 2 + (i % 4), 12 + (i % 4)), { overshoot: 0.04 });
        // The black cluster settles 55px below rest for a broken silhouette.
        return ink(byId(pieces, id), `translate(0 ${170 * (1 - u) + 55 * u})`);
      })}
    </>
  );
}

// The horizontal strokes of 書 stretch out around a spine that never
// moves — alternating ends, like the brush pulling each stroke from a
// standing post.
function Write({ pieces, age }: Action) {
  const horizontals = [0, 1, 4, 5, 6, 7, 9, 11];
  return (
    <>
      {[2, 3, 8, 10].map((id) =>
        ink(byId(pieces, id), undefined, id === 3 ? TOKENS.accent : TOKENS.raw))}
      {horizontals.map((id, k) => {
        const p = byId(pieces, id);
        const fromLeft = k % 2 === 0;
        const anchor = fromLeft ? p.bbox[0] : p.bbox[2];
        const u = aepSettle(seg(age, k * 1.5, k * 1.5 + 10), { overshoot: 0.06 });
        // Traveling tuck-and-release: each stroke dips and lets go rather
        // than stretching in from a waiting fragment.
        const sx = 1 - 0.88 * Math.sin(Math.PI * Math.max(0, Math.min(1, u)));
        return ink(
          p,
          `translate(${anchor} 0) scale(${sx} 1) translate(${-anchor} 0)`,
          k % 3 === 2 ? TOKENS.muted : TOKENS.raw,
        );
      })}
    </>
  );
}

// The four bottom strokes of 筆 — the three low bars and the long
// upright — are the take38 selection: they gather from their own
// directions, lock, and then travel right-down together as one merged
// shape while the nine neighbours stay behind.
function Fude({ pieces, age }: Action) {
  const FOUR = [9, 10, 11, 12];
  const u1 = aepSettle(seg(age, 0, 10), { overshoot: 0.05 });
  const u2 = aepTravel(seg(age, 12, 22));
  const starts: Record<number, [number, number]> = {
    9: [-45, -120],
    10: [42, -80],
    11: [-30, 140],
    12: [70, 140],
  };
  return (
    <>
      {pieces
        .filter((p) => !FOUR.includes(p.id))
        .map((p) => ink(p, undefined, TOKENS.raw))}
      {FOUR.map((id) => {
        const [sx, sy] = starts[id];
        const x = sx * (1 - u1) + 120 * u2;
        const y = sy * (1 - u1) + 195 * u2;
        return ink(byId(pieces, id), `translate(${x} ${y})`, TOKENS.accent);
      })}
    </>
  );
}

const actions = {
  rain: Rain, canopy: Canopy, gust: Gust, loom: Loom, dance: Dance,
  east: East, dream: Dream, dew: Dew, write: Write, fude: Fude,
};

// Internal action span per work — the normalized clock runs this many
// units across the work's act window, so each action actually finishes.
const lengths = {
  rain: 18, canopy: 24, gust: 23, loom: 16, dance: 16,
  east: 16, dream: 18, dew: 16, write: 20.5, fude: 22,
} as const;

const works = WORK_SOURCES;
const cache = new Map<Work, Artwork>();

// Scene C enters on the same push that carries Scene B off: mounted ten
// frames early at +600 and eased to rest by the cut's first frame.
const PUSH_FROM = CUT_FRAMES.C[0] - 10;
const PUSH_TO = CUT_FRAMES.C[0];

export const SceneC: React.FC<{ t: number }> = ({ t }) => {
  const frame = Math.round(t * FPS);
  const local = frame - CUT_FRAMES.C[0];
  if (frame < PUSH_FROM || frame >= CUT_FRAMES.C[1]) return null;
  const push = 600 * (1 - easeInOutCubic(seg(frame, PUSH_FROM, PUSH_TO)));
  return (
    <svg
      width={1080}
      height={1080}
      style={{
        position: "absolute",
        inset: 0,
        clipPath: `inset(0 0 0 ${480 + push}px)`,
      }}
      fill={TOKENS.raw}
    >
      <g transform={`translate(${push.toFixed(2)} 0)`}>
        {works.map((work) => {
          const { x, y, size } = placement(work, frame);
          const art = cache.get(work) ?? loadArtwork(work);
          cache.set(work, art);
          const Action = actions[work.id as keyof typeof actions];
          const age = lengths[work.id] * seg(local, work.act[0], work.act[1]);
          // The row's next cycle (its first column) fills the right edge
          // at the end, holding the landed form; the left edge is filled
          // by the artwork silhouettes, not by repeated copies.
          return [0, 5].map((offset) => {
            const ox = x + offset * ROW_PITCH[work.row];
            const screenX = ox + push;
            if (screenX - size / 2 > 1080 || screenX + size / 2 < 480) {
              return null;
            }
            return (
              <g
                key={`${work.id}:${offset}`}
                transform={`translate(${ox} ${y}) scale(${art.scale}) translate(${-art.cx} ${-art.cy})`}
              >
                <Action pieces={art.pieces} age={offset === 0 ? age : lengths[work.id]} />
              </g>
            );
          });
        })}
      </g>
    </svg>
  );
};
