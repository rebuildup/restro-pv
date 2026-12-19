import { masterComp } from "../../video/src/ae/project.ts";
const m = masterComp();
const props = ["ADBE Position","ADBE Position_0","ADBE Position_1","ADBE Position_2","ADBE Rotate X","ADBE Rotate Y","ADBE Rotate Z","ADBE Orientation","ADBE Scale"];
for (const l of m.layers) {
  for (const p of (l.transform?.properties ?? [])) {
    const keys = (p as any).keys;
    if (!Array.isArray(keys) || keys.length < 2) continue;
    const frozen: string[] = [];
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i].v, b = keys[i+1].v;
      if (!Array.isArray(a) || !Array.isArray(b)) continue;
      const d0 = Math.abs((b[0] as number) - (a[0] as number));
      const dOther = [1,2].reduce((s,j)=> s + Math.abs((b[j] as number) - (a[j] as number)), 0);
      if (d0 < 1e-9 && dOther > 1e-9) frozen.push(`${keys[i].t}->${keys[i+1].t} Xconst Y/Z moves ${dOther.toFixed(1)}`);
    }
    if (frozen.length) console.log(`layer ${l.index} "${l.name}" ${p.matchName}: ${frozen.join(" | ")}`);
  }
}
