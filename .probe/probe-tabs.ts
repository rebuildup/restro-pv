import { GridRef, MASTER_GRID, buildSceneBAccordionRig } from "../video/src/design/rig.ts";
const grid = new GridRef(MASTER_GRID);
for (const step of [0, 1, 2]) {
  const rig = buildSceneBAccordionRig(grid, { activeStep: step });
  for (let k = 0; k < 4; k++) {
    const r = rig.nodes.get(`bTabCard_${k}`)?.worldRect;
    if (r) console.log(`active=${step} bTabCard_${k}: y ${r.y.toFixed(1)}..${(r.y + r.h).toFixed(1)}`);
  }
}
