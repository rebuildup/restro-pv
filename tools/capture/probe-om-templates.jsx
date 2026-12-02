// List the output-module templates the running After Effects offers, so
// the capture scripts can pick a real PNG template name (they changed in
// AE 2027: "PNG Sequence" is no longer accepted).
(function () {
  var ROOT = "C:/Users/rebui/Desktop/restro-pv-23";
  var OUT = ROOT + "/.tmp/rec-newmat2/templates.txt";
  var lines = [];
  function log(s) { lines.push(String(s)); flush(); }
  function flush() {
    try {
      var f = new File(OUT); f.encoding = "UTF-8"; f.open("w");
      f.write(lines.join("\n")); f.close();
    } catch (e) {}
  }
  try {
    var comp = app.project.items.addComp("__TMPL__", 1280, 720, 1.0, 1.0, 24);
    var item = app.project.renderQueue.items.add(comp);
    var om = item.outputModule(1);
    var tpls = [];
    try { tpls = om.availableTemplates; } catch (e) { log("availableTemplates fail " + e); }
    log("COUNT " + (tpls ? tpls.length : 0));
    for (var i = 0; i < tpls.length; i++) log("TPL " + tpls[i]);
    try { app.project.renderQueue.item(1).remove(); } catch (e) {}
    comp.remove();
    log("DONE");
  } catch (e) {
    log("ERROR " + String(e && e.message ? e.message : e));
  }
  flush();
  var d = new File(OUT + ".done");
  d.open("w"); d.write("done"); d.close();
})();
