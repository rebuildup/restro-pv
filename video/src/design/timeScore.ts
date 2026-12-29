export { clamp01, easeInOutCubic, easeOutCubic, seg } from "./easing.ts";

export const FPS = 24;
export const TOTAL_FRAMES = 20 * FPS;

// Eight pulses between the recurring attacks at f102, 192, 282, 372 and 462.
const phrase = 90;
const framesPerBeat = phrase / 8;
export const SEC_PER_BEAT = framesPerBeat / FPS;
export const BPM = 60 / SEC_PER_BEAT;
export const beatToFrame = (beat: number) => Math.round(beat * framesPerBeat);
export const frameToBeat = (frame: number) => frame / framesPerBeat;
export const TOTAL_BEATS = frameToBeat(TOTAL_FRAMES);
const attack = (index: number) => frameToBeat(102) + 8 * index;

// The scroll starts before its first alignment; the closing pose settles
// on the last attack, twenty frames after the purchase line starts to turn.
const reveal = attack(0);
const works = attack(1) - frameToBeat(12);
const demo = attack(2);
const sales = attack(3);
const home = attack(4) - frameToBeat(20);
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
export const SALES_PREVIEW = CUT_FRAMES.E[0] - 7;

export const STORYBOARD_BOARDS = (["A1", "A2", "B", "C", "D", "E"] as const)
  .flatMap((cut, i) => {
    const [start, end] = CUT_FRAMES[cut];
    const frames = [start, [20, 62, 143, 226, 335, 411][i], end - 1];
    if (cut === "A2") frames[2] = 91;
    if (cut === "D") frames[2] = 354;
    return frames.map((f, j) => ({ cut, key: ["IN", "PEAK", "OUT"][j], beat: frameToBeat(f) }));
  });

export const expoOut = (u: number) => u >= 1 ? 1 : 1 - 2 ** (-10 * Math.max(0, u));
