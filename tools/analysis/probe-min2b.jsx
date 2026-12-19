(function () {
  var OUT = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/probe-min2b.txt";
  function w(s) { var f = new File(OUT); f.encoding = "UTF-8"; f.open("a"); f.write(s + "\n"); f.close(); }
  try {
    var comp = app.project.items.addComp("probe-ease", 16, 16, 1, 12, 24);
    var solid = comp.layers.addSolid([1, 1, 1], "probe-solid", 16, 16, 1, 12);
    var op = solid.property("ADBE Transform Group").property("ADBE Opacity");
    op.expression = "easeOut(time,7.142,7.611,0,100)";
    w("setup ok");
    comp.time = 7.0;
    w("time set ok");
    var v = op.value;
    w("value=" + v);
    comp.time = 7.5;
    w("time2 set ok value=" + op.value);
    w("vat=" + op.valueAtTime(7.5));
    app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
    w("DONE");
  } catch (e) { w("FATAL " + e); }
  var d = new File(OUT + ".done"); d.open("w"); d.write("done"); d.close();
})();
