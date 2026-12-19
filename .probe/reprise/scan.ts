import { compStrokes } from "../../video/src/scenes/glyph.tsx";
const res = compStrokes("STEP1 outline [checkpoint before wipe removal]", { pattern: /^FUDE scanline/, poseT: 6.0 });
const s = res.strokes[0];
if (!s) { console.log("not found"); process.exit(0); }
console.log("layer", s.layer.name, "index", s.layer.index, "bbox", s.bbox.map(v=>v.toFixed(1)).join(","));
for (const p of (s.layer.transform?.properties ?? [])) {
  const keys = (p as any).keys;
  if (!Array.isArray(keys)) continue;
  console.log(" prop", p.matchName, "keys", JSON.stringify(keys.map((k:any)=>({t:k.t, v:k.v}))));
}
