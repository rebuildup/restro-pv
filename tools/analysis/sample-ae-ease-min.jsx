// Dense-sample AE's easeOut/easeIn/ease on a minimal comp.
// Opacity expression: easeX(time,T1,T2,0,100) -> value/100 = p(u).
// ES3 only.
(function () {
  var OUT = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/ae-ease-samples.json";
  var T1 = 7.142, T2 = 7.611;
  function w(s) { var f = new File(OUT); f.encoding = "UTF-8"; f.open("a"); f.write(s + "\n"); f.close(); }
  try {
    var comp = app.project.items.addComp("probe-ease", 16, 16, 1, 12, 24);
    var solid = comp.layers.addSolid([1, 1, 1], "s", 16, 16, 1, 12);
    var op = solid.property("ADBE Transform Group").property("ADBE Opacity");
    var fns = ["easeOut", "easeIn", "ease"];
    w("{\"t1\":" + T1 + ",\"t2\":" + T2 + ",\"fns\":{");
    for (var fi = 0; fi < fns.length; fi++) {
      var fn = fns[fi];
      op.expression = fn + "(time," + T1 + "," + T2 + ",0,100)";
      if (fi) w(",");
      w("\"" + fn + "\":[");
      for (var k = 0; k <= 200; k++) {
        var t = T1 - 0.06 + (T2 - T1 + 0.12) * (k / 200);
        comp.time = t;
        var p = op.value / 100;
        if (k) w(",");
        w("[" + t.toFixed(5) + "," + p.toFixed(8) + "]");
      }
      w("]");
    }
    w("}}");
    w("DONE");
  } catch (e) { w("FATAL " + e); }
  var d = new File(OUT + ".done"); d.open("w"); d.write("done"); d.close();
})();
