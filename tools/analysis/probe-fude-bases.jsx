// Narrow AE probe: for the FUDE stroke-scatter family ONLY, read the
// PRE-EXPRESSION static value of the Position property.
//
// The AEP dump recorded prop.value at each comp's saved playhead. For
// this family the expression is
//     value + [d[0]*p, d[1]*p, 0],  p = easeOut(time, 7.142, 7.611, 0, 1)
// so the recorded "static" value already contains the scatter offset for
// the dump-time playhead. Reading the base with the AE idiom
// `expression = "value"` gives the value the expression adds to.
//
// ES3 only. Output: verification/easing/fude-bases.json
(function () {
  var AEP = "C:/Users/rebui/Desktop/restro-pv-23/legacy/pv-2dc99e1.aep";
  var OUT = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/fude-bases.json";
  var TARGETS = ["Baseline", "PV glyph", "BG decomposed strokes"];
  var out = null;
  function w(s) { out.write(s); }
  function esc(s) {
    return String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"')
      .replace(/[\x00-\x1f]/g, function (c) {
        var h = c.charCodeAt(0).toString(16);
        return "\\u" + ("0000" + h).slice(-4);
      });
  }
  function q(s) { return '"' + esc(s) + '"'; }
  function num(n) { return typeof n === "number" && isFinite(n) ? String(n) : "null"; }
  function vec(v) {
    if (!v || typeof v.length === "undefined") return "null";
    var p = [];
    for (var i = 0; i < v.length; i++) p.push(num(v[i]));
    return "[" + p.join(",") + "]";
  }
  function safe(fn, d) { try { return fn(); } catch (e) { return d; } }

  try {
    app.open(new File(AEP));
    var proj = app.project;
    var results = [];
    for (var ci = 1; ci <= proj.numItems; ci++) {
      var it = proj.item(ci);
      if (it.typeName !== "Composition") continue;
      var comp = it;
      if (TARGETS.join("|").indexOf(comp.name) < 0) continue;
      var compTime = comp.time;
      for (var li = 1; li <= comp.numLayers; li++) {
        var lay = safe(function () { return comp.layer(li); }, null);
        if (!lay) continue;
        var tg = safe(function () { return lay.property("ADBE Transform Group"); }, null);
        if (!tg) continue;
        var p = safe(function () { return tg.property("ADBE Position"); }, null);
        if (!p) continue;
        var ex = safe(function () { return p.expression; }, "");
        if (!ex || ex.indexOf("easeOut(time,7.142,7.611,0,1)") < 0) continue;
        var orig = ex;
        var base = null;
        var dumped = null;
        try {
          // the dump's value: the evaluated result at the dump-time playhead
          comp.time = compTime;
          dumped = safe(function () { return p.value; }, null);
          p.expression = "value";
          base = safe(function () { return p.value; }, null);
        } catch (e) {
          base = null;
        }
        try { p.expression = orig; } catch (e) {}
        results.push({
          comp: comp.name,
          layer: lay.name,
          compTime: compTime,
          dumped: dumped,
          base: base,
        });
      }
    }
    app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
    out = new File(OUT);
    out.encoding = "UTF-8";
    out.open("w");
    w('{"schema":"restro-pv.fude-bases.v1","props":[');
    for (var r = 0; r < results.length; r++) {
      if (r) w(",");
      w('{"comp":' + q(results[r].comp) + ',"layer":' + q(results[r].layer) +
        ',"compTime":' + num(results[r].compTime) +
        ',"dumped":' + vec(results[r].dumped) +
        ',"base":' + vec(results[r].base) + '}');
    }
    w("]}");
    out.close();
  } catch (e) {
    if (out) { try { out.close(); } catch (e2) {} }
  }
  var d = new File(OUT + ".done");
  d.open("w");
  d.write("done");
  d.close();
})();
