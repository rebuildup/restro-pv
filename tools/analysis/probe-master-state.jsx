// One AE run that answers three questions about the master comp and the
// FUDE stroke-scatter family:
//   1. How many layers does the AEP's master comp actually have, and
//      what are their names? (The dump claims 267; the recorded note
//      says the real AEP has 251. The difference is why the pixel
//      comparison of the master comp can never be same-condition.)
//   2. What is the PRE-EXPRESSION static value of the FUDE Position
//      properties? (`expression = "value"` is the AE idiom for the base
//      the real expression adds its scatter term to. The dump captured
//      the EVALUATED value at the comp's saved playhead, which is
//      inside the easeOut window, so the dumped base is contaminated.)
//   3. What playhead time does each comp carry?
//
// ES3 only. Output: verification/easing/ae-master-state.json
(function () {
  var AEP = "C:/Users/rebui/Desktop/restro-pv-23/legacy/pv-2dc99e1.aep";
  var OUT = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/ae-master-state.json";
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

  // The FUDE Position property of a layer, with its pre-expression base.
  function fudeBase(comp, lay) {
    var tg = safe(function () { return lay.property("ADBE Transform Group"); }, null);
    if (!tg) return null;
    var p = safe(function () { return tg.property("ADBE Position"); }, null);
    if (!p) return null;
    var ex = safe(function () { return p.expression; }, "");
    if (!ex || ex.indexOf("easeOut(time,7.142,7.611,0,1)") < 0) return null;
    var orig = ex;
    var base = null;
    try {
      p.expression = "value";
      base = safe(function () { return p.value; }, null);
    } catch (e) { base = null; }
    try { p.expression = orig; } catch (e) {}
    return base;
  }

  try {
    app.open(new File(AEP));
    var proj = app.project;
    var masterNames = [];
    var masterCount = -1;
    var comps = [];
    var fude = [];
    for (var ci = 1; ci <= proj.numItems; ci++) {
      var it = proj.item(ci);
      if (it.typeName !== "Composition") continue;
      var comp = it;
      var nm = comp.name;
      comps.push({ name: nm, layers: comp.numLayers, dur: comp.duration, time: comp.time, start: comp.startTime });
      if (nm === "master") {
        masterCount = comp.numLayers;
        for (var li = 1; li <= comp.numLayers; li++) {
          var lay = safe(function () { return comp.layer(li); }, null);
          if (lay) masterNames.push({ index: li, name: lay.name, enabled: lay.enabled, in: lay.inPoint, out: lay.outPoint });
        }
      }
      // FUDE bases for the comps that carry the scatter family
      if (nm === "Baseline" || nm === "BG decomposed strokes" || nm === "PV glyph") {
        for (var lj = 1; lj <= comp.numLayers; lj++) {
          var l2 = safe(function () { return comp.layer(lj); }, null);
          if (!l2) continue;
          var b = fudeBase(comp, l2);
          if (b) fude.push({ comp: nm, layer: l2.name, base: b });
        }
      }
    }
    app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
    out = new File(OUT);
    out.encoding = "UTF-8";
    out.open("w");
    w('{"schema":"restro-pv.ae-master-state.v1"');
    w(',"masterCount":' + num(masterCount));
    w(',"masterLayers":[');
    for (var m = 0; m < masterNames.length; m++) {
      if (m) w(",");
      w('{"index":' + num(masterNames[m].index) + ',"name":' + q(masterNames[m].name) +
        ',"enabled":' + (masterNames[m].enabled === false ? "false" : "true") +
        ',"in":' + num(masterNames[m].in) + ',"out":' + num(masterNames[m].out) + '}');
    }
    w("]");
    w(',"comps":[');
    for (var c2 = 0; c2 < comps.length; c2++) {
      if (c2) w(",");
      w('{"name":' + q(comps[c2].name) + ',"layers":' + num(comps[c2].layers) +
        ',"dur":' + num(comps[c2].dur) + ',"time":' + num(comps[c2].time) + '}');
    }
    w("]");
    w(',"fude":[');
    for (var f2 = 0; f2 < fude.length; f2++) {
      if (f2) w(",");
      w('{"comp":' + q(fude[f2].comp) + ',"layer":' + q(fude[f2].layer) + ',"base":' + vec(fude[f2].base) + '}');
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
