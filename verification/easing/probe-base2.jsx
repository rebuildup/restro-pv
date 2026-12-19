// What is the FUDE Position property's PRE-EXPRESSION static value?
// Read the property at comp.time = 0 (where the easeOut window has not
// opened yet, so the expression contributes 0) and compare with the
// value the existing dump recorded.
(function () {
  var AEP = "C:/Users/rebui/Desktop/restro-pv-23/legacy/pv-2dc99e1.aep";
  var OUT = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/probe-base2.txt";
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
    var c = compByName("Baseline");
    if (!c) { w("NO Baseline"); }
    else {
      w("Baseline dur=" + c.duration + " startTime=" + c.time);
      for (var i = 1; i <= c.numLayers; i++) {
        var ly = c.layer(i);
        var tg = ly.property("ADBE Transform Group");
        var p = tg.property("ADBE Position");
        if (!p) continue;
        var ex = String(p.expression || "");
        if (ex.indexOf("easeOut") < 0) continue;
        c.time = 0;
        var v0 = p.value;
        c.time = 7.41666666666667;
        var v1 = p.value;
        c.time = 0;
        w(ly.name + " | t0=" + v0 + " | t7.4167=" + v1);
      }
    }
    app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
  } catch (e) { w("FATAL " + e); }
  var d = new File(OUT + ".done"); d.open("w"); d.write("done"); d.close();
})();
