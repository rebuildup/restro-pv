import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { applyMasterPatches, unpatchedMasterComp } from "../../../video/src/ae/masterPatch.ts";
import { compByName } from "../../../video/src/ae/project.ts";
import { layerTransform } from "../../../video/src/ae/transform.ts";

// Generate an offline job. Only the reference keeps AE's original motion.
const root = resolve(import.meta.dir, "../../..");
const id = process.argv[2];
if (!id || !/^[a-z0-9-]+$/.test(id)) throw new Error("Expected a fresh run ID");
const dir = resolve(root, ".tmp/runs", id);
const source = resolve(root, "legacy/pv-2dc99e1.aep");
const digest = createHash("sha256").update(readFileSync(source)).digest("hex");
if (digest !== "d562a9c85bb4a6558095025f6988cd05b805f9ede30e796151e61a0f9e168c7b") {
  throw new Error("Unexpected source project");
}
applyMasterPatches();
const jobs = ["hero", "position", "ink"].map((name) => {
  const hero = name === "hero";
  const comp = hero ? unpatchedMasterComp() : compByName("Baseline");
  if (!comp) throw new Error(name);
  const frames = Array.from({ length: hero ? 36 : 32 }, (_, i) => (hero ? i : 160 + i));
  const layers = comp.layers
    .filter((l) => (hero ? l.index >= 239 && l.index <= 254 : /^FUDE S\d+/.test(l.name)))
    .map((layer) => ({
      index: layer.index,
      name: layer.name,
      samples: frames.map((f) => {
        const tr = layerTransform(layer, f / 24);
        const sample = [tr.position[0], tr.position[1], tr.rotateZ];
        if (!sample.every(Number.isFinite)) throw new Error(`${layer.name} f${f}`);
        return sample;
      }),
    }));
  if (layers.length !== (hero ? 16 : 13)) throw new Error(`Unexpected layers: ${name}`);
  return { name, comp: comp.name, frames, layers };
});
mkdirSync(dir);
copyFileSync(source, resolve(dir, "source.aep"));
const jsx = `(function () {
  var dir = new File($.fileName).parent.fsName;
  var jobs = ${JSON.stringify(jobs)};
  var source = new File(dir + "/source.aep");
  var report = new File(dir + "/result.txt");
  if (report.exists || !report.open("w")) return;
  function replaceKeys(p, times, values) {
    if (p.expressionEnabled) p.expressionEnabled = false;
    while (p.numKeys) p.removeKey(1);
    p.setValuesAtTimes(times, values);
    if (p.numKeys !== times.length) throw Error("Incomplete track: " + p.name);
  }
  function render(job, port) {
    var orig, i, j;
    for (i = 1; i <= app.project.numItems; i++) {
      var item = app.project.item(i);
      if (item instanceof CompItem && item.name === job.comp) orig = item;
    }
    if (!orig || orig.width !== 1080 || orig.height !== 1080 || orig.frameRate !== 24)
      throw Error("Unexpected comp: " + job.comp);
    var hero = job.name === "hero";
    var c = orig.duplicate();
    c.name = (port ? "port-" : "ae-") + job.name;
    c.resolutionFactor = [1, 1];
    if (!hero) c.duration = 8;
    var times = [];
    for (i = 0; i < job.frames.length; i++) times.push(job.frames[i] / 24);
    for (i = 1; i <= c.numLayers; i++) c.layer(i).enabled = hero && i === 238;
    for (i = 0; i < job.layers.length; i++) {
      var track = job.layers[i], l = c.layer(track.index);
      if (l.name !== track.name || !(l instanceof ShapeLayer)) throw Error(track.name);
      l.enabled = true;
      if (hero) {
        if (!l.parent || l.parent.index !== 238) throw Error("Unexpected parent");
      } else {
        l.outPoint = 8;
        var opacity = l.transform.opacity;
        if (opacity.expressionEnabled) opacity.expressionEnabled = false;
        while (opacity.numKeys) opacity.removeKey(1);
        opacity.setValue(100);
        if (job.name === "position") {
          var masks = l.property("ADBE Mask Parade");
          while (masks.numProperties) masks.property(1).remove();
        }
      }
      if (!port) continue;
      var x = [], y = [], zRotation = [], positions = [];
      for (j = 0; j < times.length; j++) {
        var s = track.samples[j];
        x.push(s[0]); y.push(s[1]); zRotation.push(s[2]);
        positions.push(l.threeDLayer ? [s[0], s[1], 0] : [s[0], s[1]]);
      }
      if (l.transform.position.dimensionsSeparated) {
        replaceKeys(l.transform.position.getSeparationFollower(0), times, x);
        replaceKeys(l.transform.position.getSeparationFollower(1), times, y);
      } else replaceKeys(l.transform.position, times, positions);
      if (hero) replaceKeys(l.transform.property("ADBE Rotate Z"), times, zRotation);
    }
    var out = new Folder(dir + "/" + c.name);
    if (out.exists || !out.create()) throw Error("Output occupied: " + out.fsName);
    for (i = 0; i < times.length; i++) {
      var path = new File(out.fsName + "/f" + job.frames[i] + ".png");
      c.saveFrameToPng(times[i], path);
      for (j = 0; j < 100 && !path.exists; j++) $.sleep(100);
      if (!path.exists) throw Error(path.fsName);
    }
    report.writeln(c.name + " " + times.length);
    report.close();
    if (!report.open("a")) throw Error("Cannot append report");
  }
  try {
    if (app.project && (app.project.file || app.project.numItems || app.project.dirty))
      throw Error("AE is busy");
    app.open(source);
    if (!app.project.file || app.project.file.fsName !== source.fsName) throw Error("Wrong copy");
    for (var k = 0; k < jobs.length; k++) {
      render(jobs[k], false);
      render(jobs[k], true);
    }
    report.writeln("complete");
  } catch (e) {
    report.writeln("ERROR " + e + " line " + e.line);
  } finally {
    report.close();
  }
})();`;
writeFileSync(
  resolve(dir, "plates.jsx"),
  jsx.replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`),
);
