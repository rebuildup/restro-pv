// Minimal-comp probe: does comp.time + .value (or valueAtTime) return
// AE's easeOut evaluation? Runs WITHOUT loading the 85MB AEP — a fresh
// 1x1 comp with a solid whose Opacity carries the same expression
// family as the FUDE release.
// ES3 only.
(function () {
  var OUT = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/probe-min2.txt";
  function w(s) { var f = new File(OUT); f.encoding = "UTF-8"; f.open("a"); f.write(s + "\n"); f.close(); }
  try {
    var comp = app.project.items.addComp("probe-ease", 16, 16, 1, 12, 24);
    var solid = comp.layers.addSolid([1, 1, 1], "probe-solid", 16, 16, 1, 12);
    var op = solid.property("ADBE Transform Group").property("ADBE Opacity");
    op.expression = "easeOut(time,7.142,7.611,0,100)";
    // also a position-driven variant like the FUDE expression
    var pos = solid.property("ADBE Transform Group").property("ADBE Position");
    pos.expression = "value+[26*easeOut(time,7.142,7.611,0,1),10*easeOut(time,7.142,7.611,0,1),0].slice(0,value.length)";
    w("setup ok");
    for (var k = 0; k <= 20; k++) {
      var t = 7.0 + k * 0.04;
      comp.time = t;
      var ov = op.value;
      var pv = pos.value;
      w("t=" + t.toFixed(3) + " op=" + ov + " pos=" + pv);
    }
    // valueAtTime cross-check at one time
    try { w("vat(7.5) op=" + op.valueAtTime(7.5)); } catch (e) { w("vat ERR " + e); }
    try { w("vat(7.5) pos=" + pos.valueAtTime(7.5)); } catch (e) { w("vatP ERR " + e); }
    app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
    w("DONE");
  } catch (e) { w("FATAL " + e); }
  var d = new File(OUT + ".done"); d.open("w"); d.write("done"); d.close();
})();
