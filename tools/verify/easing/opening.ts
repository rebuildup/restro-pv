import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { compByName, masterComp } from "../../../video/src/ae/project.ts";
import { layerTransform } from "../../../video/src/ae/transform.ts";

const root = resolve(import.meta.dir, "../../..");
const id = process.argv[2];
if (!id || !/^[a-z0-9-]+$/.test(id)) throw Error("Expected a fresh run ID");
const dir = resolve(root, ".tmp/runs", id);
const source = resolve(root, "legacy/pv-2dc99e1.aep");
if (
  createHash("sha256").update(readFileSync(source)).digest("hex") !==
  "d562a9c85bb4a6558095025f6988cd05b805f9ede30e796151e61a0f9e168c7b"
) {
  throw Error("Unexpected source project");
}
const master = masterComp();
const strokes = compByName("bunkai")!.layers.slice(20, 36);
const frames = Array.from({ length: 17 }, (_, i) => {
  const f = 82 + i;
  const parent = layerTransform(master.layers[231], f / 24);
  const children = strokes.map((l) => {
    const p = layerTransform(l, (f - 81) / 24);
    return [p.position[0], p.position[1], p.rotateZ];
  });
  return { f, scale: parent.scale.map((v) => v * 100), children };
});
mkdirSync(dir);
copyFileSync(source, resolve(dir, "source.aep"));
const jsx = `(function(){
  var d = new File($.fileName).parent.fsName, input = new File(d+"/source.aep");
  var samples = ${JSON.stringify(frames)};
  function log(s) {
    var file = new File(d+"/result.txt");
    if (!file.open("a")) throw Error("log");
    file.writeln(s); file.close();
  }
  function sample(p,t,v,f,key) {
    var a=p.valueAtTime(t,false);
    log([f,key,a,v].join(","));
  }
  function setTrack(p,times,values) {
    if(p.expressionEnabled) p.expressionEnabled=false;
    while(p.numKeys) p.removeKey(1);
    p.setValuesAtTimes(times,values);
  }
  function render(c,folder,first,end) {
    var out=new Folder(d+"/"+folder);
    if(out.exists || !out.create()) throw Error(folder);
    c.resolutionFactor=[1,1];
    for(var i=first;i<end;i++){
      var file=new File(out.fsName+"/f"+i+".png");
      c.saveFrameToPng(i/24,file);
      for(var w=0;w<100&&!file.exists;w++) $.sleep(100);
      if(!file.exists) throw Error(file.fsName);
    }
    log(folder+" complete");
  }
  try {
    if(app.project && (app.project.file || app.project.dirty || app.project.numItems)) throw Error("AE busy");
    app.open(input);
    if(app.project.file.fsName!==input.fsName) throw Error("Unexpected copy");
    var m,i,j;
    for(i=1;i<=app.project.numItems;i++){
      var item=app.project.item(i);
      if(item instanceof CompItem && item.name==="master") m=item;
    }
    if(!m || m.width!==1080 || m.height!==1080 || m.frameRate!==24 ||
        m.layer(232).name!=="bunkai" || m.layer(236).name!=="kai-zoom") throw Error("Unexpected master");
    log("master "+m.numLayers+" "+m.layer(232).source.name+" "+m.layer(232).startTime);
    var ref=m.duplicate();
    for(i=1;i<=ref.numLayers;i++){
      var layer=ref.layer(i);
      if(i===232 || i===235 || i===236) log([i,layer.name,layer.enabled,layer.hasTrackMatte?layer.trackMatteLayer.index:0].join(","));
      if(i!==232 && i!==235 && i!==236 && !layer.nullLayer && !(layer instanceof CameraLayer)) layer.enabled=false;
    }
    render(ref,"original",36,99);
    // End the zoom at the entry of the second character. Preserve the
    // original overlap separately so the two edits can be compared.
    ref.layer(235).outPoint=82/24;
    ref.layer(236).outPoint=82/24;
    render(ref,"reference",36,99);
    var port=ref.duplicate(), b=port.layer(232), children=b.source.duplicate();
    b.replaceSource(children,false);
    var times=[], local=[], scales=[];
    for(i=0;i<samples.length;i++){
      var s=samples[i], t=s.f/24;
      times.push(t);local.push(t-b.startTime);scales.push(s.scale);
      sample(b.transform.scale,t,s.scale,s.f,"scale");
    }
    setTrack(b.transform.scale,times,scales);
    for(j=0;j<16;j++){
      var child=children.layer(j+21),pos=child.transform.position;
      if(!child.parent || child.parent.index!==19) throw Error("Unexpected stroke parent");
      var xs=[],ys=[],ps=[],rs=[];
      for(i=0;i<samples.length;i++){
        var v=samples[i].children[j];
        xs.push(v[0]);ys.push(v[1]);ps.push([v[0],v[1]]);rs.push(v[2]);
        sample(pos,local[i],ps[i],samples[i].f,"pos"+(j+21));
        sample(child.transform.rotation,local[i],v[2],samples[i].f,"rot"+(j+21));
      }
      if(pos.dimensionsSeparated){
        setTrack(pos.getSeparationFollower(0),local,xs);
        setTrack(pos.getSeparationFollower(1),local,ys);
      }else setTrack(pos,local,ps);
      setTrack(child.transform.rotation,local,rs);
    }
    render(port,"production",36,99);
    var saved=new File(d+"/evaluated.aep");
    if(saved.exists) throw Error("Occupied output");
    app.project.save(saved);
    if(app.project.file.fsName!==saved.fsName || app.project.dirty) throw Error("Save failed");
    app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
    log("complete");
  } catch(e){log("ERROR "+e+" line "+e.line);}
})();`;
writeFileSync(resolve(dir, "opening.jsx"), jsx);
