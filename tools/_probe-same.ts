// Is the master runs4 hero group the SAME glyph as the "PV glyph" FUDE set
// (and as the character in the D footage's AE viewport)?
import { compStrokes } from "../video/src/scenes/glyph.tsx";
const m = compStrokes("master", { indices: [239, 254], poseT: 0 });
const p = compStrokes("PV glyph", { pattern: /^FUDE S\d+/, poseT: 2 });
// Compare normalized stroke-center clouds, and the aspect of each bbox.
const norm = (s: any[]) => {
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for (const q of s){x0=Math.min(x0,q.bbox[0]);y0=Math.min(y0,q.bbox[1]);x1=Math.max(x1,q.bbox[2]);y1=Math.max(y1,q.bbox[3]);}
  const w=x1-x0,h=y1-y0;
  return s.map(q=>({x:(q.center[0]-x0)/w,y:(q.center[1]-y0)/h,w:(q.bbox[2]-q.bbox[0])/w}));
};
const A=norm(m.strokes), B=norm(p.strokes);
console.log("master runs4:",m.strokes.length,"strokes;  PV glyph FUDE:",p.strokes.length,"strokes");
let sum=0,n=0,worst=0;
for(const a of A){let best=1e9;for(const b of B){const d=Math.hypot(a.x-b.x,a.y-b.y);if(d<best)best=d;}sum+=best;n++;worst=Math.max(worst,best);}
console.log("mean NN distance:",(sum/n).toFixed(4)," worst:",worst.toFixed(4));
// The glyph identity question: compare the actual ink via the rendered still.
