// Minimal AE probe: how many layers does each comp in the CURRENT AEP
// have, and what are the master comp's layer names? This settles whether
// the port's dump (267 master layers) and AE's live comp are the same
// checkpoint state — the recorded cause of the master pixel-parity FAIL.
//
// ES3 only. Output: verification/easing/ae-layer-counts.json
(function () {
  var AEP = "C:/Users/rebui/Desktop/restro-pv-23/legacy/pv-2dc99e1.aep";
  var OUT = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/ae-layer-counts.json";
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
  function safe(fn, d) { try { return fn(); } catch (e) { return d; } }

  try {
    app.open(new File(AEP));
    var proj = app.project;
    var comps = [];
    var masterLayers = [];
    for (var ci = 1; ci <= proj.numItems; ci++) {
      var it = proj.item(ci);
      if (it.typeName !== "Composition") continue;
      var comp = it;
      comps.push({
        name: comp.name,
        layers: comp.numLayers,
        dur: comp.duration,
        time: comp.time,
        start: comp.startTime,
      });
      if (comp.name === "master") {
        for (var li = 1; li <= comp.numLayers; li++) {
          var lay = safe(function () { return comp.layer(li); }, null);
          if (!lay) continue;
          masterLayers.push({
            index: li,
            name: lay.name,
            enabled: lay.enabled,
            in: lay.inPoint,
            out: lay.outPoint,
          });
        }
      }
    }
    app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);

    out = new File(OUT);
    out.encoding = "UTF-8";
    out.open("w");
    w('{"schema":"restro-pv.ae-layer-counts.v1"');
    w(',"comps":[');
    for (var c = 0; c < comps.length; c++) {
      if (c) w(",");
      w('{"name":' + q(comps[c].name) + ',"layers":' + num(comps[c].layers) +
        ',"dur":' + num(comps[c].dur) + ',"time":' + num(comps[c].time) +
        ',"start":' + num(comps[c].start) + '}');
    }
    w("]");
    w(',"masterLayers":[');
    for (var m = 0; m < masterLayers.length; m++) {
      if (m) w(",");
      w('{"index":' + num(masterLayers[m].index) + ',"name":' + q(masterLayers[m].name) +
        ',"enabled":' + (masterLayers[m].enabled === false ? "false" : "true") +
        ',"in":' + num(masterLayers[m].in) + ',"out":' + num(masterLayers[m].out) + '}');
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
