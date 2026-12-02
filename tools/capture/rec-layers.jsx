// Write the layer inventory of the comp "REC-FUNC" (or every comp when
// no name is given) to .tmp/rec-func/layers.txt.
//
// Used to check, from outside After Effects, whether a command actually
// ran: the STROKE_* rows in the timeline are the evidence.
//
//   REC-FUNC-NAME=REC-FUNC  ->  which comp to inspect
(function () {
  var ROOT = "C:/Users/rebui/Desktop/restro-pv-23";
  var OUT = ROOT + "/.tmp/rec-func/layers.txt";
  var lines = [];
  function log(s) { lines.push(String(s)); flush(); }
  function flush() {
    try {
      var f = new File(OUT); f.encoding = "UTF-8"; f.open("w");
      f.write(lines.join("\n")); f.close();
    } catch (e) {}
  }
  try {
    var want = "";
    try {
      var e = new File(ROOT + "/.tmp/rec-func/layers-name.txt");
      if (e.exists) { e.encoding = "UTF-8"; e.open("r"); want = String(e.read()).replace(/[\r\n]/g, ""); e.close(); }
    } catch (e2) {}
    for (var i = 1; i <= app.project.numItems; i++) {
      var it = app.project.item(i);
      var isComp = false;
      try { isComp = (it instanceof CompItem); } catch (e3) {}
      if (!isComp) continue;
      if (want && it.name !== want) continue;
      log("COMP " + it.name + " layers=" + it.numLayers);
      for (var j = 1; j <= it.numLayers; j++) {
        var L = it.layer(j);
        log("  " + j + ": " + L.name + (L.enabled ? "" : " (disabled)"));
      }
    }
    log("DONE");
  } catch (e) {
    log("ERROR " + String(e && e.message ? e.message : e));
  }
  flush();
  var d = new File(OUT + ".done");
  d.open("w"); d.write("done"); d.close();
})();
