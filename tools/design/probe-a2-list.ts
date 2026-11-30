import { glyphData } from "../../video/src/scenes/SceneA2.tsx";
const g = glyphData();
console.log(g.strokes.map(s=>s.name).join("\n"));
