import { masterComp } from "../../video/src/ae/project.ts";
const m = masterComp();
const l = m.layers.find((x) => x.index === 11)!;
console.log("transform props:");
for (const p of (l.transform?.properties ?? [])) {
  const anyp = p as any;
  console.log(" ", p.matchName, anyp.keys ? JSON.stringify(anyp.keys.map((k:any)=>({t:k.t,v:k.v}))) : anyp.value);
}
