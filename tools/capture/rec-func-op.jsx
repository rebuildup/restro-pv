// Perform one plugin function's own command while the camera rolls.
//
// The state for the take is built by rec-func-build.jsx and the project
// is opened by the driver; this script then parks on the gate file
// .tmp/rec-func/go and runs the real Restro command when the driver
// creates it.
//
// The mode is read from .tmp/rec-func/mode.txt:
//
//   decompose  run "Restro: Decompose" on the selected source layer
//   merge      run "Restro: Merge" on the selected strokes
//   refine     run "Restro: Refine" on the selected strokes
//   animate    move the keyframe of a keyframed stroke, so the glyph
//              separates on camera
//   panel      nothing to run
//
// Markers: .tmp/rec-func/op-ready (parked), .tmp/rec-func/op-done (done)
(function () {
  var ROOT = "C:/Users/rebui/Desktop/restro-pv-23";
  var DIR = ROOT + "/.tmp/rec-func";
  var MODE_FILE = DIR + "/mode.txt";
  var GO_FILE = DIR + "/go";
  var READY_FILE = DIR + "/op-ready";
  var DONE_FILE = DIR + "/op-done";
  var LOG = DIR + "/op.log";

  var lines = [];
  function log(s) { lines.push(String(s)); flush(); }
  function serr(e) { try { return String(e && e.message ? e.message : e); } catch (x) { return "?"; } }
  function flush() {
    try {
      var f = new File(LOG); f.encoding = "UTF-8"; f.open("w");
      f.write(lines.join("\n")); f.close();
    } catch (e) {}
  }
  function touch(path, content) {
    var f = new File(path); f.encoding = "UTF-8";
    f.open("w"); f.write(content); f.close();
  }
  function removeFile(path) {
    try { var f = new File(path); if (f.exists) f.remove(); } catch (e) {}
  }

  var mode = "decompose";
  try {
    var mf = new File(MODE_FILE);
    if (mf.exists) {
      mf.encoding = "UTF-8"; mf.open("r");
      mode = String(mf.read()).replace(/[\r\n\s]/g, "");
      mf.close();
    }
  } catch (e) {}

  try {
    log("START " + new Date().toString() + " mode=" + mode);
    removeFile(READY_FILE);
    removeFile(DONE_FILE);

    var comp = null;
    for (var i = 1; i <= app.project.numItems; i++) {
      var it = app.project.item(i);
      try { if (it instanceof CompItem && it.name === "REC-FUNC") comp = it; } catch (e) {}
    }
    if (!comp) throw new Error("comp REC-FUNC not found");

    var env = $;
    var decomposeId = app.findMenuCommandId("Restro: Decompose");
    var mergeId = app.findMenuCommandId("Restro: Merge");
    var refineId = app.findMenuCommandId("Restro: Refine");
    log("CMDS decompose=" + decomposeId + " merge=" + mergeId + " refine=" + refineId);

    // park until the driver opens the gate
    touch(READY_FILE, "parked");
    var waited = 0;
    while (!new File(GO_FILE).exists && waited < 90000) { $.sleep(200); waited += 200; }
    log("GO waitedMs=" + waited);

    var reply = "";
    if (mode === "decompose") {
      var tl = null;
      for (var j = 1; j <= comp.numLayers; j++) {
        var L = comp.layer(j);
        try { if (L instanceof TextLayer && /^SOURCE/.test(L.name)) tl = L; } catch (e) {}
      }
      for (var d = 1; d <= comp.numLayers; d++) comp.layer(d).selected = false;
      if (tl) tl.selected = true;
      try { app.updateUI(); } catch (e) {}
      env.setenv("RESTRO_REPLY", "");
      env.setenv("RESTRO_CALL", "");
      app.executeCommand(decomposeId);
      reply = String(env.getenv("RESTRO_REPLY") || "");
      log("OP decompose " + reply);
    } else if (mode === "merge" || mode === "refine") {
      // The build script's selection does NOT survive the save + reopen
      // the driver performs between prep and op, so the strokes have to
      // be re-selected here or the command runs on nothing.
      var strokes = [];
      for (var s = 1; s <= comp.numLayers; s++) {
        var SL = comp.layer(s);
        try {
          if (SL instanceof ShapeLayer && /^STROKE_/.test(SL.name)) strokes.push(SL);
        } catch (e) {}
      }
      for (var d2 = 1; d2 <= comp.numLayers; d2++) comp.layer(d2).selected = false;
      for (var s2 = 0; s2 < strokes.length; s2++) strokes[s2].selected = true;
      try { app.updateUI(); } catch (e) {}
      log("OP " + mode + " selected=" + strokes.length);
      env.setenv("RESTRO_REPLY", "");
      env.setenv("RESTRO_CALL", "");
      app.executeCommand(mode === "merge" ? mergeId : refineId);
      reply = String(env.getenv("RESTRO_REPLY") || "");
      log("OP " + mode + " " + reply);
    } else if (mode === "animate") {
      // The build step put a Position keyframe on one stroke; moving it
      // separates the glyph on camera. r72: the first take recorded no
      // visible change — the keyframe write can fail silently, so every
      // step is verified and the comp's CTI is parked where the offset
      // holds before DONE is written.
      var pick = null;
      for (var m = 1; m <= comp.numLayers; m++) {
        var TL2 = comp.layer(m);
        try { if (TL2 instanceof ShapeLayer && /^STROKE_/.test(TL2.name) && !pick) pick = TL2; } catch (e) {}
      }
      if (pick) {
        var grp = pick.property("ADBE Transform Group");
        var p2 = grp ? grp.property("ADBE Position") : null;
        if (!p2) {
          log("OP animate FAILED: no Position on " + pick.name);
        } else {
          var v = p2.value;
          log("OP animate " + pick.name + " before=" + v[0] + "," + v[1] + "," + v[2]);
          p2.setValueAtTime(0, [v[0] + 120, v[1] - 90, v[2] || 0]);
          p2.setValueAtTime(1.0, [v[0] + 190, v[1] - 140, v[2] || 0]);
          p2.setValueAtTime(2.0, [v[0] + 190, v[1] - 140, v[2] || 0]);
          var v2 = p2.valueAtTime(1.5, false);
          log("OP animate after t1.5=" + v2[0] + "," + v2[1] + "," + v2[2]);
          try { comp.time = 1.5; } catch (e) { log("CTI fail " + serr(e)); }
          try { app.updateUI(); } catch (e) {}
          $.sleep(800);
          reply = "animate " + pick.name + " -> " + v2[0] + "," + v2[1];
        }
      } else {
        log("OP animate FAILED: no stroke found");
      }
    }
    try { app.updateUI(); } catch (e) {}
    $.sleep(1500);
    touch(DONE_FILE, reply);
    log("DONE");
  } catch (e) {
    log("ERROR " + serr(e));
  }
  flush();
  var d = new File(DIR + "/op.json.done");
  d.open("w"); d.write("done"); d.close();
})();
