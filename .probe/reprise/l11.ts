import { masterComp } from "../../video/src/ae/project.ts";
const m = masterComp();
for (const idx of [11, 232, 235, 236]) {
  const l = m.layers.find((x) => x.index === idx);
  if (!l) { console.log(idx, "missing"); continue; }
  console.log(idx, l.name, "in", l.inPoint, "out", l.outPoint, "start", l.startTime, "stretch", l.stretch);
  const op = (l.transform?.properties ?? []).find((p:any)=>p.matchName==="ADBE Opacity");
  if (op) console.log("   opacity keys", JSON.stringify((op as any).keys?.map((k:any)=>({t:k.t,v:k.v}))));
}
