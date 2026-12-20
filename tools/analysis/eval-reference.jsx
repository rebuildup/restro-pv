// AE's own evaluated values, frame by frame, for the motion the film
// claims to reproduce.
//
// Template: __AEP_PATH__ and __OUT_PATH__ are substituted by
// tools/eval-ae-reference.ts. ExtendScript (ES3) only.
//
// WHY. SPEC §4 (and the owner's instruction) require that the recovery
// of the original project's interpolation be checked against the REAL
// machine's evaluation, over the whole consecutive run — not at a few
// keyframes, endpoints or an average. The only authority for "what AE
// computes" is AE itself, so this script asks AE.
//
// WHAT IT WRITES. For every frame of the film's frame rate, for every
// layer of the reproduction targets, the evaluated value of the
// properties that determine the drawing:
//   * the master comp's `runs4` hero group (the giant 「解」) — the
//     motion scene A1 and scene A2 inherit;
//   * its parent null — the 3D rotation and the depth that the film's
//     projection has to reproduce;
//   * the `Baseline` comp's FUDE layers — the step-4 release that the
//     AEP drives with an `easeOut(time, 7.142, 7.611, 0, 1)` expression.
//
// Output schema: restro-pv.ae-reference.v1
//
// ES3 ONLY. After Effects' ExtendScript engine is ES3: arrow functions and
// `$.global` are not available there. The first run of this script failed
// with "does not have a value" at the IIFE line because of exactly that,
// so the body is a plain function expression and the application object is
// reached through `app`.
(function () {
  var AEP_PATH = "__AEP_PATH__";
  var OUT_PATH = "__OUT_PATH__";
  var FPS = 24;
  var HERO_FRAMES = 72; // 3 s at 24 fps — covers the whole take-apart
  var BASELINE_FRAMES = 264; // 11 s — covers the 7.142..7.611 release

  var f = new File(OUT_PATH);
  f.encoding = "UTF-8";
  if (!f.open("w")) throw new Error("cannot open output");
  var out = f;

  function w(s) {
    out.write(s);
  }
  function esc(s) {
    return String(s)
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/[\x00-\x1f]/g, function (c) {
        var h = c.charCodeAt(0).toString(16);
        return "\\u" + ("0000" + h).slice(-4);
      });
  }
  function q(s) {
    return '"' + esc(s) + '"';
  }
  function num(n) {
    return typeof n === "number" && isFinite(n) ? String(n) : "null";
  }
  function vec(v) {
    if (!v || typeof v.length === "undefined") return "null";
    var parts = [];
    for (var i = 0; i < v.length; i++) parts.push(num(v[i]));
    return "[" + parts.join(",") + "]";
  }
  function safe(fn, dflt) {
    try {
      return fn();
    } catch (e) {
      return dflt;
    }
  }
  function propOf(group, name) {
    try {
      return group.property(name);
    } catch (e) {
      return null;
    }
  }
  function evalVecAt(group, name, t) {
    var p = propOf(group, name);
    if (!p) return null;
    var v = safe(function () {
      return p.valueAtTime(t);
    }, null);
    if (!v || typeof v.length === "undefined") return null;
    return v;
  }
  function evalNumAt(group, name, t) {
    var p = propOf(group, name);
    if (!p) return null;
    var v = safe(function () {
      return p.valueAtTime(t);
    }, null);
    return typeof v === "number" ? v : null;
  }

  var opened = false;
  try {
    var appRef = null;
    try {
      appRef = app;
    } catch (e) {}
    if (appRef) {
      appRef.open(new File(AEP_PATH));
      opened = true;
    }
    var proj = appRef.project;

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
      var out2 = [];
      for (var i = 1; i <= comp.numLayers; i++) {
        var l = comp.layer(i);
        if (/^STROKE_\d+_runs[456]$/.test(l.name)) out2.push(l);
      }
      return out2;
    }

    var master = compByName("master");
    var baseline = compByName("Baseline");

    w('{"schema":"restro-pv.ae-reference.v1"');
    w(',"fps":' + num(FPS));
    w(',"aep":' + q(AEP_PATH));
    w(',"master":' + (master ? q(master.name) : "null"));
    w(',"baseline":' + (baseline ? q(baseline.name) : "null"));

    // ---- the hero group, frame by frame ------------------------------------
    var hero = master ? heroLayers(master) : [];
    var heroNames = [];
    for (var h = 0; h < hero.length; h++) heroNames.push(hero[h].name);
    w(',"heroLayers":[');
    for (var h2 = 0; h2 < heroNames.length; h2++) {
      if (h2) w(",");
      w(q(heroNames[h2]));
    }
    w("]");

    var null3 = master ? layerByName(master, "Null 3 (runs4)") : null;
    w(',"nullName":' + (null3 ? q(null3.name) : "null"));

    w(',"frames":[');
    for (var fr = 0; fr < HERO_FRAMES; fr++) {
      var t = fr / FPS;
      if (fr) w(",");
      w('{"f":' + num(fr) + ',"t":' + num(t));
      if (null3) {
        var ng = null3.property("ADBE Transform Group");
        w(',"null":{');
        w('"pos":' + vec(evalVecAt(ng, "ADBE Position", t)));
        w(',"scale":' + vec(evalVecAt(ng, "ADBE Scale", t)));
        w(',"rotX":' + num(evalNumAt(ng, "ADBE Rotate X", t)));
        w(',"rotY":' + num(evalNumAt(ng, "ADBE Rotate Y", t)));
        w(',"rotZ":' + num(evalNumAt(ng, "ADBE Rotate Z", t)));
        w("}");
      }
      w(',"layers":{');
      for (var k = 0; k < hero.length; k++) {
        var ly = hero[k];
        var tg = ly.property("ADBE Transform Group");
        if (k) w(",");
        w(q(ly.name) + ":{");
        w('"pos":' + vec(evalVecAt(tg, "ADBE Position", t)));
        var sep = safe(function () {
          return tg.property("ADBE Position_0");
        }, null);
        var sep1 = safe(function () {
          return tg.property("ADBE Position_1");
        }, null);
        if (sep && sep1) {
          w(',"pos0":' + num(evalNumAt(tg, "ADBE Position_0", t)));
          w(',"pos1":' + num(evalNumAt(tg, "ADBE Position_1", t)));
        }
        w(',"scale":' + vec(evalVecAt(tg, "ADBE Scale", t)));
        w(',"rotZ":' + num(evalNumAt(tg, "ADBE Rotate Z", t)));
        w(',"op":' + num(evalNumAt(tg, "ADBE Opacity", t)));
        w(',"in":' + num(ly.inPoint) + ',"out":' + num(ly.outPoint));
        w("}");
      }
      w("}}");
    }
    w("]");

    // ---- the Baseline comp's release, frame by frame ------------------------
    var fude = [];
    if (baseline) {
      for (var b = 1; b <= baseline.numLayers; b++) {
        var bl = baseline.layer(b);
        if (/^FUDE S\d+/.test(bl.name)) fude.push(bl);
      }
    }
    var fudeNames = [];
    for (var g = 0; g < fude.length; g++) fudeNames.push(fude[g].name);
    w(',"fudeLayers":[');
    for (var g2 = 0; g2 < fudeNames.length; g2++) {
      if (g2) w(",");
      w(q(fudeNames[g2]));
    }
    w("]");
    w(',"baselineFrames":[');
    for (var bf = 0; bf < BASELINE_FRAMES; bf++) {
      var bt = bf / FPS;
      if (bf) w(",");
      w('{"f":' + num(bf) + ',"t":' + num(bt) + ',"layers":{');
      for (var m = 0; m < fude.length; m++) {
        var fl = fude[m];
        var ftg = fl.property("ADBE Transform Group");
        if (m) w(",");
        w(q(fl.name) + ":{");
        w('"pos":' + vec(evalVecAt(ftg, "ADBE Position", bt)));
        w(',"scale":' + vec(evalVecAt(ftg, "ADBE Scale", bt)));
        w(',"op":' + num(evalNumAt(ftg, "ADBE Opacity", bt)));
        w("}");
      }
      w("}}");
    }
    w("]");
    w("}");
  } catch (e) {
    try {
      w(',"__error__":' + q(String(e && e.message ? e.message : e)));
    } catch (e2) {}
  }
  try {
    if (opened) app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
  } catch (e) {}
  try {
    out.close();
  } catch (e) {}
  var d = new File(OUT_PATH + ".done");
  d.open("w");
  d.write("done");
  d.close();
})();
