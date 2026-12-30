export { clamp01, easeInOutCubic, easeOutCubic, seg } from "./easing.ts";

export const FPS = 24;
export const TOTAL_FRAMES = 20 * FPS;

// BPM is kept only as the unit conversion between beats and frames.
const framesPerBeat = (FPS * 60) / 128;
export const SEC_PER_BEAT = framesPerBeat / FPS;
export const BPM = 60 / SEC_PER_BEAT;
export const beatToFrame = (beat: number) => Math.round(beat * framesPerBeat);
export const frameToBeat = (frame: number) => frame / framesPerBeat;
export const TOTAL_BEATS = frameToBeat(TOTAL_FRAMES);

// Cut points in beats, converted from the authored frame numbers.
const reveal = frameToBeat(102);
const works = frameToBeat(186);
const demo = frameToBeat(295);
const sales = frameToBeat(374);
const home = frameToBeat(445);
const zoom = frameToBeat(36);
export const CUT_BEATS = {
  A1: [0, zoom],
  A2: [zoom, reveal],
  B: [reveal, works],
  C: [works, demo],
  D: [demo, sales],
  E: [sales, TOTAL_BEATS],
  E1: [sales, home],
  E2: [home, TOTAL_BEATS],
} as const;

export type CutId = keyof typeof CUT_BEATS;
function interval(id: CutId): readonly [number, number] {
  const [from, to] = CUT_BEATS[id];
  return [beatToFrame(from), beatToFrame(to)];
}
export const CUT_FRAMES = {
  A1: interval("A1"), A2: interval("A2"), B: interval("B"), C: interval("C"),
  D: interval("D"), E: interval("E"), E1: interval("E1"), E2: interval("E2"),
};

export const STORYBOARD_BOARDS = (["A1", "A2", "B", "C", "D", "E"] as const)
  .flatMap((cut, i) => {
    const [start, end] = CUT_FRAMES[cut];
    const frames = [start, [16, 67, 143, 255, 350, 416][i], end - 1];
    return frames.map((f, j) => ({ cut, key: ["IN", "PEAK", "OUT"][j], beat: frameToBeat(f) }));
  });

export const expoOut = (u: number) => u >= 1 ? 1 : 1 - 2 ** (-10 * Math.max(0, u));
