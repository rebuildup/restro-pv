// Dense-sample AE's easeOut curve: evaluate FUDE S01 position in
// "BG decomposed strokes" at fine time steps across the expression
// window, so the port can reproduce the REAL curve (not a guess).
// pos.x = X0 - 26*p  =>  p = (X0 - x)/26
// ES3 only.
(function () {
  var AEP_PATH = "C:/Users/rebui/Desktop/restro-pv-23/legacy/pv-2dc99e1.aep";
  var OUT_PATH = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/ae-easeout-samples.json";
  var T1 = 7.142, T2 = 7.611;
  var X0 = 699.243;

  var f = new File(OUT_PATH);
  f.encoding = "UTF-8";
  f.open("w");
  var out = f;
  function w(s) { out.write(s); }
  try {
    app.open(new File(AEP_PATH));
    var comp = null, layer = null;
    for (var i = 1; i <= app.project.numItems; i++) {
      var it = app.project.item(i);
      if (it.typeName === "Composition" && it.name === "BG decomposed strokes") comp = it;
    }
    for (var li = 1; li <= comp.numLayers; li++) {
      if (comp.layer(li).name === "FUDE S01 (STROKE_000_runs5)") layer = comp.layer(li);
    }
    if (!comp || !layer) throw new Error("comp or layer not found");
    var tg = layer.property("ADBE Transform Group");
    w('{"t1":' + T1 + ',"t2":' + T2 + ',"samples":[');
    var first = true;
    for (var k = 0; k <= 240; k++) {
      var t = T1 - 0.05 + (T2 - T1 + 0.10) * (k / 240);
      comp.time = t;
      var pos = tg.property("ADBE Position");
      var v = pos.value;
      var p = (X0 - v[0]) / 26;
      if (!first) w(",");
      first = false;
      w("[" + t.toFixed(6) + "," + p.toFixed(8) + "]");
    }
    w("]}");
  } catch (e) {
    w(',"__error__":"' + String(e).replace(/"/g, "'") + '"');
  }
  try { out.close(); } catch (e) {}
  try { app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); } catch (e) {}
  var d = new File(OUT_PATH + ".done");
  d.open("w"); d.write("done"); d.close();
})();
