// Probe: the pre-expression STATIC value of the FUDE Position props, and
// the value the dump captured, in both comps that host these layers.
(function () {
  var AEP = "C:/Users/rebui/Desktop/restro-pv-23/legacy/pv-2dc99e1.aep";
  var OUT = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/probe-baseline.txt";
  function w(s) { var f = new File(OUT); f.encoding = "UTF-8"; f.open("a"); f.write(s + "\n"); f.close(); }
  try {
    app.open(new File(AEP));
    var proj = app.project;
    function compByName(n) {
      for (var i = 1; i <= proj.numItems; i++) {
        var it = proj.item(i);
        if (it.typeName === "Composition" && it.name === n) return it;
      }
      return null;
    }
    function layerByName(c, n) {
      for (var i = 1; i <= c.numLayers; i++) if (c.layer(i).name === n) return c.layer(i);
      return null;
    }
    var names = ["FUDE S13 (Ae_Restro merged shape)", "FUDE S04 (Ae_Restro part 1)", "FUDE S08 (Ae_Restro part 5)"];
    var comps = ["Baseline", "BG decomposed strokes"];
    for (var ci = 0; ci < comps.length; ci++) {
      var c = compByName(comps[ci]);
      if (!c) { w(comps[ci] + " : MISSING"); continue; }
      w("== comp " + c.name + " dur=" + c.duration + " time=" + c.time);
      for (var ni = 0; ni < names.length; ni++) {
        var ly = layerByName(c, names[ni]);
        if (!ly) { w("  " + names[ni] + " : layer missing"); continue; }
        var tg = ly.property("ADBE Transform Group");
        var p = tg.property("ADBE Position");
        w("  " + names[ni]);
        var ts = [0, 3.0, 3.667, 7.0, 7.5, 8.0];
        for (var ti = 0; ti < ts.length; ti++) {
          c.time = ts[ti];
          var v = p.value;
          w("    t=" + ts[ti] + " value=" + v);
        }
        c.time = 0;
        w("    expr=" + String(p.expression).replace(/\n/g, " "));
      }
    }
    app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
  } catch (e) { w("FATAL " + e); }
  var d = new File(OUT + ".done"); d.open("w"); d.write("done"); d.close();
})();
