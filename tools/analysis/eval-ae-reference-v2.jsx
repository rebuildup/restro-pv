// AE's own evaluated values, frame by frame — comp.time + .value edition.
//
// valueAtTime() is broken in AE 2027 (returns null / corrupts output), so
// this script sets comp.time = t and reads property .value instead. That
// forces AE to evaluate expressions and keyframe interpolation at exactly
// comp time t — the same authority, without rendering (fast, no crashes).
//
// Targets (docs/design/01-theme-tokens.md §3.2):
//   * master comp: STROKE_\d+_runs[456] hero layers + "Null 3 (runs4)"
//   * "Baseline" comp: FUDE layers (the contract's named target; its
//     easeOut(time,7.142,7.611,0,1) window is unreachable in a 3.667s
//     comp, so values are expected static — recorded, not assumed)
//   * "BG decomposed strokes" comp: FUDE S01..S13 — the LIVE instance of
//     the same release expression (20s comp, window fires at 7.142-7.611s)
//
// Output schema: restro-pv.ae-reference.v2 (same shape as v1 plus
// releaseComp/releaseFrames for the live release instance).
// ES3 ONLY.
(function () {
  var AEP_PATH = "C:/Users/rebui/Desktop/restro-pv-23/legacy/pv-2dc99e1.aep";
  var OUT_PATH = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/ae-reference-v3.json";
  var FPS = 24;
  var HERO_FRAMES = 480; // whole 20s film — hero rest pose must be right for scene E too
  var BASELINE_FRAMES = 88; // Baseline comp is 3.667s -> frames 0..87
  var REL_FROM = 102; // bgdecomp: cover layer window 4.25..7.9167s = f102..190 plus margins
  var REL_TO = 190;

  var f = new File(OUT_PATH);
  f.encoding = "UTF-8";
  if (!f.open("w")) throw new Error("cannot open output");
  var out = f;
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
  function safe(fn, dflt) { try { return fn(); } catch (e) { return dflt; } }
  function propOf(group, name) {
    try { return group.property(name); } catch (e) { return null; }
  }
  // comp.time is set once per (comp,frame): re-setting it for every
  // property would re-evaluate the whole comp's expression tree thousands
  // of times. ExtendScript has no expando-safe cache, so track globally.
  var LAST_COMP = null;
  var LAST_T = -1;
  function ensureTime(comp, t) {
    if (LAST_COMP !== comp || LAST_T !== t) {
      comp.time = t;
      LAST_COMP = comp;
      LAST_T = t;
    }
  }
  function evalVecAt(comp, group, name, t) {
    var p = propOf(group, name);
    if (!p) return null;
    ensureTime(comp, t);
    var v = safe(function () { return p.value; }, null);
    if (!v || typeof v.length === "undefined") return null;
    return v;
  }
  function evalNumAt(comp, group, name, t) {
    var p = propOf(group, name);
    if (!p) return null;
    ensureTime(comp, t);
    var v = safe(function () { return p.value; }, null);
    return typeof v === "number" ? v : null;
  }

  var opened = false;
  try {
    app.open(new File(AEP_PATH));
    opened = true;
    var proj = app.project;
    function compByName(name) {
      for (var i = 1; i <= proj.numItems; i++) {
        var it = proj.item(i);
        if (it && it.name === name && it.typeName === "Composition") return it;
      }
      return null;
    }
    function layerByName(comp, name) {
      for (var i = 1; i <= comp.numLayers; i++) {
        if (comp.layer(i).name === name) return comp.layer(i);
      }
      return null;
    }
    function heroLayers(comp) {
      var r = [];
      for (var i = 1; i <= comp.numLayers; i++) {
        var l = comp.layer(i);
        if (/^STROKE_\d+_runs[456]$/.test(l.name)) r.push(l);
      }
      return r;
    }
    function fudeLayers(comp) {
      var r = [];
      for (var i = 1; i <= comp.numLayers; i++) {
        var l = comp.layer(i);
        if (/^FUDE S\d+/.test(l.name)) r.push(l);
      }
      return r;
    }
    function dumpLayerSet(comp, layers, frames, tag) {
      var names = [];
      for (var i = 0; i < layers.length; i++) names.push(layers[i].name);
      w(',"' + tag + 'Layers":[');
      for (var j = 0; j < names.length; j++) { if (j) w(","); w(q(names[j])); }
      w("]");
      w(',"' + tag + 'Frames":[');
      for (var fi = 0; fi < frames.length; fi++) {
        var fr = frames[fi];
        var t = fr / FPS;
        if (fi) w(",");
        w('{"f":' + num(fr) + ',"t":' + num(t) + ',"layers":{');
        for (var k = 0; k < layers.length; k++) {
          var ly = layers[k];
          var tg = ly.property("ADBE Transform Group");
          if (k) w(",");
          w(q(ly.name) + ":{");
          w('"pos":' + vec(evalVecAt(comp, tg, "ADBE Position", t)));
          var sep = propOf(tg, "ADBE Position_0");
          var sep1 = propOf(tg, "ADBE Position_1");
          if (sep && sep1) {
            w(',"pos0":' + num(evalNumAt(comp, tg, "ADBE Position_0", t)));
            w(',"pos1":' + num(evalNumAt(comp, tg, "ADBE Position_1", t)));
          }
          w(',"scale":' + vec(evalVecAt(comp, tg, "ADBE Scale", t)));
          w(',"rotZ":' + num(evalNumAt(comp, tg, "ADBE Rotate Z", t)));
          w(',"op":' + num(evalNumAt(comp, tg, "ADBE Opacity", t)));
          w(',"in":' + num(ly.inPoint) + ',"out":' + num(ly.outPoint));
          w("}");
        }
        w("}}");
      }
      w("]");
    }

    var master = compByName("master");
    var baseline = compByName("Baseline");
    var bgdecomp = compByName("BG decomposed strokes");

    w('{"schema":"restro-pv.ae-reference.v2"');
    w(',"fps":' + num(FPS));
    w(',"aep":' + q(AEP_PATH));
    w(',"master":' + (master ? q(master.name) : "null"));
    w(',"baseline":' + (baseline ? q(baseline.name + " dur=" + baseline.duration) : "null"));
    w(',"releaseComp":' + (bgdecomp ? q(bgdecomp.name + " dur=" + bgdecomp.duration) : "null"));

    // ---- hero group (contract target 1) ------------------------------------
    var hero = master ? heroLayers(master) : [];
    var null3 = master ? layerByName(master, "Null 3 (runs4)") : null;
    var heroFrames = [];
    for (var i = 0; i < HERO_FRAMES; i++) heroFrames.push(i);
    // hero layers + null go into "frames" with the v1 shape
    w(',"heroLayers":[');
    for (var h = 0; h < hero.length; h++) { if (h) w(","); w(q(hero[h].name)); }
    w("]");
    w(',"nullName":' + (null3 ? q(null3.name) : "null"));
    w(',"frames":[');
    for (var fr = 0; fr < HERO_FRAMES; fr++) {
      var t = fr / FPS;
      if (fr) w(",");
      w('{"f":' + num(fr) + ',"t":' + num(t));
      if (null3) {
        var ng = null3.property("ADBE Transform Group");
        master.time = t;
        w(',"null":{');
        w('"pos":' + vec(evalVecAt(master, ng, "ADBE Position", t)));
        w(',"scale":' + vec(evalVecAt(master, ng, "ADBE Scale", t)));
        w(',"rotX":' + num(evalNumAt(master, ng, "ADBE Rotate X", t)));
        w(',"rotY":' + num(evalNumAt(master, ng, "ADBE Rotate Y", t)));
        w(',"rotZ":' + num(evalNumAt(master, ng, "ADBE Rotate Z", t)));
        w("}");
      }
      w(',"layers":{');
      for (var k = 0; k < hero.length; k++) {
        var ly = hero[k];
        var tg = ly.property("ADBE Transform Group");
        if (k) w(",");
        w(q(ly.name) + ":{");
        w('"pos":' + vec(evalVecAt(master, tg, "ADBE Position", t)));
        var sep = propOf(tg, "ADBE Position_0");
        var sep1 = propOf(tg, "ADBE Position_1");
        if (sep && sep1) {
          w(',"pos0":' + num(evalNumAt(master, tg, "ADBE Position_0", t)));
          w(',"pos1":' + num(evalNumAt(master, tg, "ADBE Position_1", t)));
        }
        w(',"scale":' + vec(evalVecAt(master, tg, "ADBE Scale", t)));
        w(',"rotZ":' + num(evalNumAt(master, tg, "ADBE Rotate Z", t)));
        w(',"op":' + num(evalNumAt(master, tg, "ADBE Opacity", t)));
        w('}');
      }
      w("}}");
    }
    w("]");

    // ---- Baseline comp FUDE (contract-named target; expected static) --------
    var bfude = baseline ? fudeLayers(baseline) : [];
    var bframes = [];
    for (var b = 0; b < BASELINE_FRAMES; b++) bframes.push(b);
    if (baseline) dumpLayerSet(baseline, bfude, bframes, "baseline");

    // ---- BG decomposed strokes FUDE (the live release instance) -------------
    var rfude = bgdecomp ? fudeLayers(bgdecomp) : [];
    var rframes = [];
    for (var r = REL_FROM; r <= REL_TO; r++) rframes.push(r);
    if (bgdecomp) dumpLayerSet(bgdecomp, rfude, rframes, "release");

    w("}");
  } catch (e) {
    try { w(',"__error__":' + q(String(e && e.message ? e.message : e))); } catch (e2) {}
  }
  try { if (opened) app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); } catch (e) {}
  try { out.close(); } catch (e) {}
  var d = new File(OUT_PATH + ".done");
  d.open("w"); d.write("done"); d.close();
})();
