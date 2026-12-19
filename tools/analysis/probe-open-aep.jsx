// Minimal AE probe: can the legacy AEP be opened at all, and what does
// the live project contain?
//
// The full dump-aep.jsx enumerates every property of every layer, which
// is what killed AE in this environment (the property-evaluation API
// hangs). This probe only counts comps and layers — no property reads.
//
// ES3 only. Writes verification/easing/ae-open-probe.json + .done
(function () {
  var AEP = "C:/Users/rebui/Desktop/restro-pv-23/legacy/pv-2dc99e1.aep";
  var OUT = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/ae-open-probe.json";
  function w(s) { out.write(s); }
  function q(s) { return '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"'; }
  function num(n) { return typeof n === "number" && isFinite(n) ? String(n) : "null"; }
  function safe(fn, d) { try { return fn(); } catch (e) { return d; } }
  var out = null;
  try {
    out = new File(OUT);
    out.encoding = "UTF-8";
    out.open("w");
    w('{"schema":"restro-pv.ae-open-probe.v1","aep":' + q(AEP));
    var t0 = (new Date()).getTime();
    app.open(new File(AEP));
    w(',"openMs":' + num((new Date()).getTime() - t0));
    w(',"numItems":' + num(app.project.numItems));
    w(',"comps":[');
    var first = true;
    for (var i = 1; i <= app.project.numItems; i++) {
      var it = app.project.item(i);
      if (it.typeName !== "Composition") continue;
      if (!first) w(",");
      first = false;
      w('{"name":' + q(it.name) + ',"layers":' + num(it.numLayers) +
        ',"dur":' + num(it.duration) + ',"time":' + num(it.time) +
        ',"w":' + num(it.width) + ',"h":' + num(it.height) + '}');
    }
    w("]}");
    try { app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); } catch (e2) {}
  } catch (e) {
    if (out) { try { out.close(); } catch (e2) {} }
    out = null;
  }
  if (out) out.close();
  var d = new File(OUT + ".done");
  d.open("w"); d.write("done"); d.close();
})();
