import { masterComp } from "../../video/src/ae/project.ts";
const m = masterComp();
for (const idx of [3, 12, 13, 14]) {
  const l = m.layers.find((x) => x.index === idx);
  if (!l) { console.log(idx, "missing"); continue; }
  console.log(idx, JSON.stringify(l.name), "kind", l.kind, "in", l.inPoint, "out", l.outPoint, "enabled", l.enabled, "src", (l as any).sourceCompIndex);
}
