// Read the PRE-EXPRESSION static value of every expression-bearing
// property, using the AE idiom `expression = "value"`: inside an
// expression, `value` refers to the property's static value, so
// evaluating that one-word expression returns the base the real
// expression adds its time-dependent term to.
//
// The dump captured prop.value at the comp's saved playhead, which for
// the FUDE stroke-scatter family is inside the easeOut window — so the
// dumped "static" value already contains the scatter offset. Reading
// the base directly removes that contamination.
//
// ES3 only. Output: verification/easing/static-bases.json
(function () {
  var AEP = "C:/Users/rebui/Desktop/restro-pv-23/legacy/pv-2dc99e1.aep";
  var OUT = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/static-bases.json";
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
    var parts = [];
    for (var i = 0; i < v.length; i++) parts.push(num(v[i]));
    return "[" + parts.join(",") + "]";
  }
  function safe(fn, d) { try { return fn(); } catch (e) { return d; } }

  function walkProps(group, comp, layerName, found) {
    var n = safe(function () { return group.numProperties; }, 0);
    for (var i = 1; i <= n; i++) {
      var p = safe(function () { return group.property(i); }, null);
      if (!p) continue;
      var isGroup = safe(function () { return p.numProperties; }, 0) > 0;
      if (isGroup) { walkProps(p, comp, layerName, found); continue; }
      var ex = safe(function () { return p.expression; }, "");
      if (!ex) continue;
      var mn = safe(function () { return p.matchName; }, "");
      var base = null;
      var orig = ex;
      try {
        p.expression = "value";
        base = safe(function () { return p.value; }, null);
      } catch (e) {
        base = null;
      }
      try { p.expression = orig; } catch (e) {}
      found.push({ comp: comp.name, layer: layerName, matchName: mn, base: base });
    }
  }

  try {
    app.open(new File(AEP));
    var proj = app.project;
    var results = [];
    for (var ci = 1; ci <= proj.numItems; ci++) {
      var it = proj.item(ci);
      if (it.typeName !== "Composition") continue;
      var comp = it;
      for (var li = 1; li <= comp.numLayers; li++) {
        var lay = safe(function () { return comp.layer(li); }, null);
        if (!lay) continue;
        var tg = safe(function () { return lay.property("ADBE Transform Group"); }, null);
        if (!tg) continue;
        var found = [];
        walkProps(tg, comp, lay.name, found);
        for (var f = 0; f < found.length; f++) results.push(found[f]);
      }
    }
    app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
    out = new File(OUT);
    out.encoding = "UTF-8";
    out.open("w");
    w('{"schema":"restro-pv.static-bases.v1","props":[');
    for (var r = 0; r < results.length; r++) {
      if (r) w(",");
      w('{"comp":' + q(results[r].comp) + ',"layer":' + q(results[r].layer) +
        ',"matchName":' + q(results[r].matchName) + ',"base":' +
        vec(results[r].base) + '}');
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
