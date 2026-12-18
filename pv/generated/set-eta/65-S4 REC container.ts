// Generated from AEP dump 65-S4 REC container.json — do not edit by hand.
// Regenerate: bun tools/analysis/dump-tree.ts <aep> <dir> && bun tools/analysis/convert-dump.ts <dir>
import type { CompSpec } from "../../types.ts";

export const comp_65: CompSpec = {
  uid: 7238,
  name: "S4 REC container",
  width: 1016,
  height: 815,
  pixelAspect: 1,
  duration: 20,
  frameRate: 24,
  bgColor: [0, 0, 0],
  layers: [
    {
      index: 1,
      name: "slot 1",
      kind: "footage",
      sourceUid: 7250,
      source: "slot 1",
      inPoint: 0,
      outPoint: 20,
      startTime: 0,
      stretch: 100,
      trackMatteType: 5012,
      transform: {
        name: "Transform",
        matchName: "ADBE Transform Group",
        type: 6213,
        active: true,
        enabled: true,
        propertyIndex: 6,
        numProperties: 5,
        properties: [
          {
            name: "Anchor Point",
            matchName: "ADBE Anchor Point",
            type: 6212,
            numKeys: 0,
            value: [248, 197, 0],
          },
          {
            name: "Position",
            matchName: "ADBE Position",
            type: 6212,
            numKeys: 0,
            value: [508, 407.5, 0],
          },
          {
            name: "Scale",
            matchName: "ADBE Scale",
            type: 6212,
            numKeys: 0,
            value: [100, 100, 100],
          },
          { name: "Rotation", matchName: "ADBE Rotate Z", type: 6212, numKeys: 0, value: 0 },
          { name: "Opacity", matchName: "ADBE Opacity", type: 6212, numKeys: 0, value: 100 },
        ],
      },
      masks: {
        name: "Masks",
        matchName: "ADBE Mask Parade",
        type: 6214,
        numKeys: null,
        value: null,
      },
      effects: {
        name: "Effects",
        matchName: "ADBE Effect Parade",
        type: 6214,
        numKeys: null,
        value: null,
      },
    },
  ],
} as CompSpec;
export default comp_65;
