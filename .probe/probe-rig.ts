import { GridRef, MASTER_GRID, buildSceneBAccordionRig } from "../video/src/design/rig.ts";
const grid = new GridRef(MASTER_GRID);
for (const step of [0, 1, 2, 3]) {
  const rig = buildSceneBAccordionRig(grid, { activeStep: step });
  for (const id of ["bStepCard_0", "bStepCard_1", "bStepCard_2", "bStepCard_3", "bTabCard_0"]) {
    const r = rig.nodes.get(id)?.worldRect;
    if (r) console.log(`step${step} ${id}: x ${r.x.toFixed(1)}..${(r.x + r.w).toFixed(1)}  y ${r.y.toFixed(1)}..${(r.y + r.h).toFixed(1)}`);
  }
}
