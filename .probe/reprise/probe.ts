import { compStrokes } from "../../video/src/scenes/glyph.tsx";
const { comp, strokes } = compStrokes("PV glyph", { pattern: /^FUDE S\d+/, poseT: 2 });
console.log("comp", comp.width, comp.height, "n", strokes.length);
let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
for (const s of strokes) {
  console.log(s.name, "bbox", s.bbox.map(v=>v.toFixed(1)).join(","), "center", s.center.map(v=>v.toFixed(1)).join(","));
  x0=Math.min(x0,s.bbox[0]); y0=Math.min(y0,s.bbox[1]); x1=Math.max(x1,s.bbox[2]); y1=Math.max(y1,s.bbox[3]);
}
console.log("core", ((x0+x1)/2).toFixed(1), ((y0+y1)/2).toFixed(1), "bbox", x0.toFixed(1), y0.toFixed(1), x1.toFixed(1), y1.toFixed(1));
