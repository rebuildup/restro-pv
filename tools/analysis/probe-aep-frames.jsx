// Probe 2: (a) saveFrameToPng output resolution per comp, (b) reading a
// property's PRE-EXPRESSION static value.
//
// (a) The earlier captures wrote 540x540 for a 1080x1080 comp and 270x270
//     for another 1080x1080 comp in the SAME session, so the factor is not
//     a global session setting. This probe renders every target comp and
//     reads the PNG header of each result, so the factor is known rather
//     than assumed.
// (b) The dump captured the expression-EVALUATED value as the property's
//     static `value`, which double-counts the stroke-scatter offset. The
//     probe reads the value with `expressionEnabled` turned OFF (the
//     underlying static value) and back ON.
//
// NOTE: this script never assigns `comp.time`. AE 2027 deadlocks on
// `comp.time = t` followed by `prop.value` (see the repo's r52 notes), and
// reading `prop.value` with the expression ENABLED also stalls, so the
// expression-disabled read comes FIRST.
//
// ES3 only (ExtendScript): no let/const/arrow/JSON.
// Marker: writes <OUT>.done when finished.
(function () {
  var AEP = "C:/Users/rebui/Desktop/restro-pv-23/legacy/pv-2dc99e1.aep";
  var OUT = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/probe-aep-frames2.txt";
  var DIR = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/probe-aep-frames2";
  var FPS = 24;

  function w(s) {
    var f = new File(OUT);
    f.encoding = "UTF-8";
    f.open("a");
    f.write(s + "\n");
    f.close();
  }
  function compByName(proj, n) {
    for (var i = 1; i <= proj.numItems; i++) {
      var it = proj.item(i);
      if (it.typeName === "Composition" && it.name === n) return it;
    }
    return null;
  }
  function pngSize(path) {
    var f = new File(path);
    if (!f.exists) return "missing";
    f.encoding = "BINARY";
    f.open("r");
    var head = f.read(24);
    f.close();
    if (!head || head.length < 24) return "short";
    var wpx = (head.charCodeAt(16) << 24) | (head.charCodeAt(17) << 16) | (head.charCodeAt(18) << 8) | head.charCodeAt(19);
    var hpx = (head.charCodeAt(20) << 24) | (head.charCodeAt(21) << 16) | (head.charCodeAt(22) << 8) | head.charCodeAt(23);
    return wpx + "x" + hpx;
  }
  function layerByName(c, n) {
    for (var i = 1; i <= c.numLayers; i++) if (c.layer(i).name === n) return c.layer(i);
    return null;
  }

  try {
    w("start " + (new Date()).toString());
    var proj = app.project;
    w("project items=" + proj.numItems + " file=" + (proj.file ? String(proj.file.fsName) : "(none)"));

    // ---- (b) FIRST: pre-expression static value --------------------------
    var targets = [["Baseline", "FUDE S13 (Ae_Restro merged shape)"],
                   ["BG decomposed strokes", "FUDE S13 (Ae_Restro merged shape)"]];
    for (var ti = 0; ti < targets.length; ti++) {
      var tc = compByName(proj, targets[ti][0]);
      if (!tc) { w("comp " + targets[ti][0] + " MISSING"); continue; }
      var layer = layerByName(tc, targets[ti][1]);
      if (!layer) { w("  layer MISSING in " + targets[ti][0]); continue; }
      var pos = layer.property("ADBE Transform Group").property("ADBE Position");
      w("== " + targets[ti][0] + " / " + targets[ti][1] + " numKeys=" + pos.numKeys);
      var wasEnabled = pos.expressionEnabled;
      try {
        pos.expressionEnabled = false;
        w("   expressionEnabled=false OK -> value=" + pos.value);
      } catch (e1) {
        w("   expressionEnabled=false ERR " + e1);
      }
      try {
        pos.expressionEnabled = wasEnabled;
        w("   restored expressionEnabled=" + pos.expressionEnabled);
      } catch (e2) {
        w("   restore ERR " + e2);
      }
    }

    // ---- (a) saveFrameToPng resolution per comp --------------------------
    var nf = new Folder(DIR);
    if (!nf.exists) nf.create();
    var probeComps = ["master", "Baseline", "bunkai", "BG decomposed strokes", "PV glyph A2"];
    for (var pi = 0; pi < probeComps.length; pi++) {
      var pc = compByName(proj, probeComps[pi]);
      if (!pc) { w("comp " + probeComps[pi] + " MISSING"); continue; }
      var path = DIR + "/res-" + probeComps[pi].replace(/[^A-Za-z0-9]/g, "_") + ".png";
      var file = new File(path);
      if (file.exists) file.remove();
      try {
        pc.saveFrameToPng(0, file);
      } catch (e3) {
        w("saveFrameToPng " + pc.name + " ERR " + e3);
        continue;
      }
      var waited = 0;
      while (!file.exists && waited < 30000) { $.sleep(250); waited += 250; }
      w("saveFrameToPng " + pc.name + " comp=" + pc.width + "x" + pc.height +
        " png=" + pngSize(path) + " bytes=" + (file.exists ? file.length : -1));
    }

    w("done " + (new Date()).toString());
  } catch (e) {
    w("FATAL " + e + " @ " + e.line);
  }
  var d = new File(OUT + ".done");
  d.open("w");
  d.write("done");
  d.close();
})();
