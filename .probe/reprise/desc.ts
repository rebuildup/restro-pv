import { compByName } from "../../video/src/ae/project.ts";
const c = compByName("description")!;
for (const l of c.layers) {
  const d = (l.text?.properties?.find((p:any)=>p.matchName==="ADBE Text Document")?.value as any);
  const txt = (d?.text ?? "").replace(/\r/g," | ").slice(0, 60);
  console.log(String(l.index).padStart(3), "in", String(l.inPoint).padStart(6), "out", String(l.outPoint).padStart(6), "sz", d?.fontSize, JSON.stringify(txt));
}
