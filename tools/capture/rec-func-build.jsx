// Prepare the After Effects state for one "function" recording take AND
// run the function's own command while the camera is rolling.
//
// SPEC §5 D needs one take per plugin function, each independently
// verifiable. The driver (verification/rec-func/run_func_take.py) starts
// the recorder, then creates the gate file .tmp/rec-func/go; this script
// is waiting for that gate, so the plugin command runs ON CAMERA, with
// the real Restro panel, the composition viewer and the layer list in
// frame.
//
// The mode is read from .tmp/rec-func/mode.txt:
//
//   decompose  one SOURCE text layer; the operation runs the real
//              "Restro: Decompose" on it
//   merge      the strokes are already decomposed and selected; the
//              operation runs the real "Restro: Merge" (the layer list
//              collapses to one layer)
//   refine     the strokes are already decomposed and selected AND the
//              source text layer is kept (Refine needs its source); the
//              operation runs the real "Restro: Refine"
//   animate    the strokes are already decomposed and one of them carries
//              Position keyframes; the operation moves that keyframe, so
//              the glyph separates on camera
//   panel      no operation; the take is the Restro panel with its real
//              button captions
//
// Markers: .tmp/rec-func/op-ready, .tmp/rec-func/op-done (+ .done)
(function () {
  var ROOT = "C:/Users/rebui/Desktop/restro-pv-23";
  var DIR = ROOT + "/.tmp/rec-func";
  var MODE_FILE = DIR + "/mode.txt";
  var GO_FILE = DIR + "/go";
  var READY_FILE = DIR + "/op-ready";
  var DONE_FILE = DIR + "/op-done";
  var OUT = DIR + "/prep.json";
  var LOG = DIR + "/prep.log";
  var AEP = ROOT + "/verification/rec-func/REC-FUNC.aep";
  var W = 1280, H = 720, FPS = 24, DUR = 20.0;
  var CH = "筆";
  var COMP_NAME = "REC-FUNC";
  var FONTS = ["NotoSansJP-Medium", "Noto Sans JP", "MS Gothic", "MS ゴシック",
               "Yu Gothic", "Meiryo", "メイリオ"];

  var lines = [];
  function log(s) { lines.push(String(s)); flush(); }
  function serr(e) { try { return String(e && e.message ? e.message : e); } catch (x) { return "?"; } }
  function flush() {
    try {
      var f = new File(LOG); f.encoding = "UTF-8"; f.open("w");
      f.write(lines.join("\n")); f.close();
    } catch (e) {}
  }
  function jstr(s) {
    s = String(s); var out = '"';
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i), code = s.charCodeAt(i);
      if (c === '"') out += '\\"';
      else if (c === "\\") out += "\\\\";
      else if (code < 32) out += "\\u" + ("000" + code.toString(16)).slice(-4);
      else out += c;
    }
    return out + '"';
  }
  function writeFile(path, content) {
    var f = new File(path); f.encoding = "UTF-8";
    f.open("w"); f.write(content); f.close();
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

  var info = { mode: mode, ok: false };

  try {
    log("START " + new Date().toString() + " mode=" + mode);
    var folder = new Folder(DIR);
    if (!folder.exists) folder.create();
    var vfolder = new Folder(ROOT + "/verification/rec-func");
    if (!vfolder.exists) vfolder.create();
    removeFile(GO_FILE);
    removeFile(READY_FILE);
    removeFile(DONE_FILE);

    // Rebuild only this take's comp. Emptying the whole project made After
    // Effects raise its Home screen over the workspace, which hid the
    // composition canvas and the Restro panel from the recorder; the take
    // only needs REC-FUNC itself gone before it is rebuilt.
    for (var ri = app.project.numItems; ri >= 1; ri--) {
      try {
        var it = app.project.item(ri);
        if (it instanceof CompItem && it.name === COMP_NAME) it.remove();
      } catch (e) {}
    }
    log("CLEARED items=" + app.project.numItems);

    var comp = app.project.items.addComp(COMP_NAME, W, H, 1.0, DUR, FPS);
    var bg = comp.layers.addSolid([0.968627, 0.968627, 0.968627], "BG", W, H, 1.0, DUR);
    bg.moveToEnd();

    var tl = comp.layers.addText(CH);
    tl.name = "SOURCE " + CH;
    var std = tl.property("ADBE Text Properties").property("ADBE Text Document");
    var doc = std.value;
    doc.text = CH;
    doc.fontSize = 480;
    doc.fillColor = [0.066667, 0.066667, 0.066667];
    doc.justification = ParagraphJustification.CENTER_JUSTIFY;
    doc.applyFill = true;
    var applied = "", tried = [];
    for (var fi = 0; fi < FONTS.length; fi++) {
      try {
        doc.font = FONTS[fi]; std.setValue(doc);
        if (String(std.value.font) === FONTS[fi]) { applied = FONTS[fi]; break; }
        tried.push(FONTS[fi] + "(no)");
      } catch (e) { tried.push(FONTS[fi] + "(err)"); }
    }
    try { doc.font = applied; std.setValue(doc); } catch (e) {}
    var font = "";
    try { font = String(std.value.font); } catch (e) {}
    log("FONT tried=[" + tried.join(" ") + "] applied=" + font);
    tl.property("ADBE Transform Group").property("ADBE Position").setValue([W / 2, H / 2 + 200, 0]);

    var env = $;
    var decomposeId = app.findMenuCommandId("Restro: Decompose");
    var mergeId = app.findMenuCommandId("Restro: Merge");
    var refineId = app.findMenuCommandId("Restro: Refine");
    var panelId = app.findMenuCommandId("Restro");
    log("CMDS decompose=" + decomposeId + " merge=" + mergeId +
        " refine=" + refineId + " panel=" + panelId);

    // Refine needs the source text layer to still exist, so the source
    // action is switched to "keep" for that take only.
    if (mode === "refine" && panelId) {
      env.setenv("RESTRO_REPLY", "");
      env.setenv("RESTRO_CALL", '{"op":"set_settings","settings":{"decompose_source_action":"keep"}}');
      app.executeCommand(panelId);
      log("SET_SETTINGS " + String(env.getenv("RESTRO_REPLY") || ""));
    }

    var strokes = [];
    if (mode === "merge" || mode === "refine" || mode === "animate") {
      try { comp.openInViewer(); } catch (e) {}
      try { app.project.activeItem = comp; } catch (e) {}
      $.sleep(500);
      for (var s = 1; s <= comp.numLayers; s++) comp.layer(s).selected = false;
      tl.selected = true;
      try { app.updateUI(); } catch (e) {}
      env.setenv("RESTRO_REPLY", "");
      env.setenv("RESTRO_CALL", "");
      app.executeCommand(decomposeId);
      var reply = String(env.getenv("RESTRO_REPLY") || "");
      log("DECOMPOSE " + reply);
      info.decomposeReply = reply;

      for (var j = 1; j <= comp.numLayers; j++) {
        var L = comp.layer(j);
        try { if (L instanceof ShapeLayer && /^STROKE_/.test(L.name)) strokes.push(L); } catch (e) {}
      }
      log("STROKES n=" + strokes.length);

      if (mode === "merge" || mode === "refine") {
        for (var k = 1; k <= comp.numLayers; k++) comp.layer(k).selected = false;
        for (var k2 = 0; k2 < strokes.length; k2++) strokes[k2].selected = true;
        try { app.updateUI(); } catch (e) {}
      }
      if (mode === "animate") {
        // One stroke carries Position keyframes: the operation moves the
        // keyframe, so the glyph separates on camera.
        var pick = strokes[Math.floor(strokes.length / 2)];
        if (pick) {
          var pos = pick.property("ADBE Transform Group").property("ADBE Position");
          var v = pos.value;
          // r72: the rest keyframes sit ON the base position so the glyph
          // reads assembled for the whole take until the op moves them —
          // the earlier (70,-50) drift meant a parked CTI already showed
          // a separated stroke before the operation.
          pos.setValueAtTime(0, [v[0], v[1], v[2] || 0]);
          pos.setValueAtTime(1.0, [v[0], v[1], v[2] || 0]);
          pos.setValueAtTime(2.0, [v[0], v[1], v[2] || 0]);
          log("KEYFRAMES on " + pick.name + " base=" + v[0] + "," + v[1]);
          info.animatedStroke = pick.name;
          info.animatedBase = [v[0], v[1]];
          info.animatedLayerIndex = pick.index;
        }
        for (var k3 = 1; k3 <= comp.numLayers; k3++) comp.layer(k3).selected = false;
        if (pick) pick.selected = true;
        try { app.updateUI(); } catch (e) {}
      }
    }

    // The Restro panel has to be on screen for the take, but the plugin's
    // "Restro" command TOGGLES it, so calling it here could hide a panel
    // that is already open. The driver measures a still and toggles the
    // panel only when the buttons are missing.
    log("PANEL left as it is (the driver toggles it only if it is hidden)");

    try { comp.openInViewer(); } catch (e) {}
    try { app.project.activeItem = comp; } catch (e) {}
    try { app.updateUI(); } catch (e) {}

    var names = [];
    for (var n = 1; n <= comp.numLayers; n++) names.push(n + ":" + comp.layer(n).name);
    info.ok = true;
    info.font = font;
    info.comp = COMP_NAME;
    info.layerCount = comp.numLayers;
    info.strokeCount = strokes.length;
    info.layerNames = names.join(" , ");
    info.animatedStroke = info.animatedStroke || "";
    info.animatedBase = info.animatedBase || null;
    info.animatedLayerIndex = info.animatedLayerIndex || 0;
    writeFile(OUT, '{"mode":' + jstr(mode) + ',"ok":true,"font":' + jstr(font) +
      ',"comp":' + jstr(COMP_NAME) + ',"layerCount":' + comp.numLayers +
      ',"strokeCount":' + strokes.length +
      ',"decomposeReply":' + jstr(info.decomposeReply || "") +
      ',"animatedStroke":' + jstr(info.animatedStroke) +
      ',"animatedBase":' + (info.animatedBase ?
        "[" + info.animatedBase[0] + "," + info.animatedBase[1] + "]" : "null") +
      ',"animatedLayerIndex":' + info.animatedLayerIndex +
      ',"layerNames":' + jstr(names.join(" , ")) + "}");
    log("READY for the operation");

    // The state is built and saved. The operation itself runs in a second
    // script (rec-func-op.jsx) while the camera rolls, and the workspace
    // has to be brought up by opening the saved project in between: after
    // the project was emptied After Effects showed its Home screen over
    // the workspace.
    touch(READY_FILE, "built");
    try { app.project.save(new File(AEP)); log("SAVED " + AEP); } catch (e) { log("SAVE fail " + serr(e)); }
    log("DONE");
  } catch (e) {
    log("ERROR " + serr(e));
    try {
      writeFile(OUT, '{"mode":' + jstr(mode) + ',"ok":false,"error":' + jstr(serr(e)) + "}");
    } catch (e2) {}
  }
  flush();
  var d = new File(OUT + ".done");
  d.open("w"); d.write("done"); d.close();
})();
