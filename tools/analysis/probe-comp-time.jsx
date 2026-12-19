// Probe: which method returns AE's time-varying expression value?
// ES3 only.
(function () {
  var AEP = "C:/Users/rebui/Desktop/restro-pv-23/legacy/pv-2dc99e1.aep";
  var OUT = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/probe-time.txt";
  function w(s) { var f = new File(OUT); f.encoding = "UTF-8"; f.open("a"); f.write(s + "\n"); f.close(); }
  try {
    app.open(new File(AEP));
    var comp = null;
    for (var i = 1; i <= app.project.numItems; i++) {
      var it = app.project.item(i);
      if (it.typeName === "Composition" && it.name === "BG decomposed strokes") comp = it;
    }
    w("comp=" + (comp ? comp.name : "null"));
    var layer = null;
    for (var li = 1; li <= comp.numLayers; li++) {
      if (comp.layer(li).name === "FUDE S01 (STROKE_000_runs5)") layer = comp.layer(li);
    }
    var tg = layer.property("ADBE Transform Group");
    // method A: comp.time + .value
    comp.time = 7.5;
    var pA = tg.property("ADBE Position").value;
    w("A comp.time=7.5 .value => " + pA);
    comp.time = 7.0;
    var pA2 = tg.property("ADBE Position").value;
    w("A comp.time=7.0 .value => " + pA2);
    // method B: valueAtTime
    try {
      var pB = tg.property("ADBE Position").valueAtTime(7.5);
      w("B valueAtTime(7.5) => " + pB);
    } catch (e) { w("B valueAtTime ERR " + e); }
    // method C: openInViewer + comp.time
    try {
      comp.openInViewer();
      comp.time = 7.5;
      var pC = tg.property("ADBE Position").value;
      w("C openInViewer+time=7.5 .value => " + pC);
    } catch (e) { w("C ERR " + e); }
    // method D: valueAtTime with preExpression flag variants
    try {
      var pD = tg.property("ADBE Position").valueAtTime(7.5, true);
      w("D valueAtTime(7.5,true) => " + pD);
    } catch (e) { w("D ERR " + e); }
    app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
  } catch (e) { w("FATAL " + e); }
  var d = new File(OUT + ".done"); d.open("w"); d.write("done"); d.close();
})();
