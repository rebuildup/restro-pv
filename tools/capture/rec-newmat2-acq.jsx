// REC-NEWMAT2 acquisition: run the real Restro "Decompose" command over a
// spread of new characters, in two typefaces, and record everything the
// plugin returned plus the geometry of every generated STROKE_* layer.
//
// This is the acquisition step for SPEC §5 C (the gallery needs new works
// whose glyph shape and technique genuinely differ) and §5 A2 (the subject
// must contain a stroke that is substantially HIDDEN UNDER another stroke,
// which is measured offline from the geometry dumped here).
//
// For every (character, face) pair it builds a fresh comp
//   NEWMAT <char> <face>      1280 x 720, 24 fps, 8 s
//   BG            solid #f7f7f7 (247,247,247), at the back
//   SOURCE <char> one text layer, ink #111111, centred
// runs the real menu command "Restro: Decompose" on it, and dumps the
// plugin's reply verbatim together with each STROKE_* layer's path
// geometry (comp space, 1 px = 1 comp px).
//
// Outputs
//   .tmp/rec-newmat2/strokes-<face>-<index>.json   per-character geometry
//   .tmp/rec-newmat2/acq.json                      the run index + replies
//   .tmp/rec-newmat2/rec-newmat2-acq.log           a human-readable log
//   verification/rec-newmat2/NEWMAT2.aep            the saved project
(function () {
  var ROOT = "C:/Users/rebui/Desktop/restro-pv-23";
  var OUTDIR = ROOT + "/.tmp/rec-newmat2";
  var AEP = ROOT + "/verification/rec-newmat2/NEWMAT2.aep";
  var LOG = OUTDIR + "/rec-newmat2-acq.log";
  var W = 1280, H = 720, FPS = 24, DUR = 8.0;

  // The characters to acquire. Chosen for structural variety (crown, box,
  // horizontals+spine, left-right asymmetry, many short strokes, dense
  // overlays) so the gallery can show real differences; the offline
  // occlusion measurement then decides which of them actually carries a
  // hidden stroke.
  var CHARS = ["無", "龍", "書", "風", "夢", "森", "織", "濃",
               "霸", "露", "壽", "磨", "舞", "東", "龜", "響"];
  // face -> PostScript font name candidates, best first
  var FACES = [
    { key: "mincho", fonts: ["MSMincho", "BIZUDMincho", "IPAexMincho", "MS-Mincho"] },
    { key: "gothic", fonts: ["NotoSansJP-Medium", "NotoSansJP-Regular", "NotoSansJP-Light"] }
  ];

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
  function jnum(v) { return (typeof v === "number" && isFinite(v)) ? (Math.round(v * 1000) / 1000) : "null"; }
  function jarr(a) {
    if (!a) return "null";
    var p = [];
    for (var i = 0; i < a.length; i++) p.push(jnum(a[i]));
    return "[" + p.join(",") + "]";
  }
  function jpts(a) {
    var p = [];
    for (var i = 0; i < a.length; i++) p.push("[" + jnum(a[i][0]) + "," + jnum(a[i][1]) + "]");
    return "[" + p.join(",") + "]";
  }

  // ---- geometry -----------------------------------------------------------
  // Each collected path keeps the full bezier data (vertices + in/out
  // tangents) so the offline occlusion measurement can flatten the real
  // curves instead of approximating them with the control polygon.
  function collectPaths(container, out) {
    if (!container) return out;
    var n = 0; try { n = container.numProperties; } catch (e) { return out; }
    for (var i = 1; i <= n; i++) {
      var p = container.property(i);
      if (!p) continue;
      var mn = ""; try { mn = p.matchName || ""; } catch (e) {}
      if (mn === "ADBE Vector Shape") {
        try {
          var sh = p.value;
          if (sh && sh.vertices && sh.vertices.length) {
            out.push({
              vertices: sh.vertices,
              inTangents: sh.inTangents,
              outTangents: sh.outTangents,
              closed: sh.closed
            });
          }
        } catch (e) {}
      }
      try { if (p.numProperties > 0) collectPaths(p, out); } catch (e) {}
    }
    return out;
  }
  function hasFill(layer) {
    var found = false;
    (function walk(c) {
      if (!c || found) return;
      var n = 0; try { n = c.numProperties; } catch (e) { return; }
      for (var i = 1; i <= n; i++) {
        var p = c.property(i);
        if (!p) continue;
        var mn = ""; try { mn = p.matchName || ""; } catch (e) {}
        if (mn.indexOf("Vector Fill") >= 0) { try { if (p.enabled) { found = true; return; } } catch (e) {} }
        try { if (p.numProperties > 0) walk(p); } catch (e) {}
      }
    })(layer);
    return found;
  }
  function propValue(layer, match) {
    try {
      var tg = layer.property("ADBE Transform Group");
      for (var i = 1; i <= tg.numProperties; i++) {
        var p = tg.property(i); var mn = ""; try { mn = p.matchName || ""; } catch (e) {}
        if (mn === match) { try { return p.value; } catch (e) { return null; } }
      }
    } catch (e) {}
    return null;
  }
  function polyArea(v) {
    var n = v.length; if (n < 3) return 0;
    var a = 0;
    for (var i = 0; i < n; i++) {
      var j = (i + 1) % n;
      a += v[i][0] * v[j][1] - v[j][0] * v[i][1];
    }
    return Math.abs(a / 2);
  }

  function strokeJson(L) {
    var paths = collectPaths(L, []);
    var pos = propValue(L, "ADBE Position");
    var anc = propValue(L, "ADBE Anchor Point");
    var scl = propValue(L, "ADBE Scale");
    var rot = propValue(L, "ADBE Rotate Z");
    var fill = hasFill(L);
    var verts = 0, area = 0;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    var pj = [];
    for (var q = 0; q < paths.length; q++) {
      var pp = paths[q];
      var vv = pp.vertices;
      verts += vv.length;
      area += polyArea(vv);
      for (var k = 0; k < vv.length; k++) {
        if (vv[k][0] < minX) minX = vv[k][0];
        if (vv[k][0] > maxX) maxX = vv[k][0];
        if (vv[k][1] < minY) minY = vv[k][1];
        if (vv[k][1] > maxY) maxY = vv[k][1];
      }
      pj.push('{"vertices":' + jpts(vv) +
        ',"inTangents":' + jpts(pp.inTangents || []) +
        ',"outTangents":' + jpts(pp.outTangents || []) +
        ',"closed":' + (pp.closed ? "true" : "false") + '}');
    }
    var bbox = isFinite(minX) ? [minX, minY, maxX, maxY] : null;
    var bboxComp = null;
    if (bbox && pos && anc) {
      bboxComp = [bbox[0] + pos[0] - anc[0], bbox[1] + pos[1] - anc[1],
                  bbox[2] + pos[0] - anc[0], bbox[3] + pos[1] - anc[1]];
    }
    return {
      index: L.index, name: L.name, enabled: L.enabled,
      pos: pos ? [pos[0], pos[1]] : null,
      anchor: anc ? [anc[0], anc[1]] : null,
      scale: scl ? [scl[0], scl[1]] : null,
      rotation: rot,
      pathCount: paths.length, vertexCount: verts, fill: fill,
      areaLayerSpacePx2: area,
      bboxLayerSpace: bbox, bboxCompSpace: bboxComp,
      paths: pj
    };
  }
  function strokeJsonStr(s) {
    return '{"index":' + s.index + ',"name":' + jstr(s.name) +
      ',"enabled":' + s.enabled +
      ',"pos":' + jarr(s.pos) + ',"anchor":' + jarr(s.anchor) +
      ',"scale":' + jarr(s.scale) + ',"rotation":' + jnum(s.rotation) +
      ',"pathCount":' + s.pathCount + ',"vertexCount":' + s.vertexCount +
      ',"fill":' + s.fill +
      ',"areaControlPolygonPx2":' + jnum(s.areaLayerSpacePx2) +
      ',"bboxLayerSpace":' + jarr(s.bboxLayerSpace) +
      ',"bboxCompSpace":' + jarr(s.bboxCompSpace) +
      ',"paths":[' + s.paths.join(",") + "]}";
  }

  function writeFile(path, content) {
    var f = new File(path);
    f.encoding = "UTF-8";
    f.open("w"); f.write(content); f.close();
  }

  var index = [];

  try {
    log("START " + new Date().toString());
    log("AE " + app.version);

    var folder = new Folder(OUTDIR);
    if (!folder.exists) folder.create();
    var vfolder = new Folder(ROOT + "/verification/rec-newmat2");
    if (!vfolder.exists) vfolder.create();

    // A fresh project: no legacy comps, no expressions, no stray panels.
    try { app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); } catch (e) {}
    try { app.newProject(); log("NEW_PROJECT items=" + app.project.numItems); }
    catch (e) { log("NEW_PROJECT fail " + serr(e)); }

    // The plugin's own settings, read once through the Restro panel command.
    var env = $;
    var settingsReply = "";
    var decomposeId = 0, mergeId = 0, refineId = 0;
    try { decomposeId = app.findMenuCommandId("Restro: Decompose"); } catch (e) {}
    try { mergeId = app.findMenuCommandId("Restro: Merge"); } catch (e) {}
    try { refineId = app.findMenuCommandId("Restro: Refine"); } catch (e) {}
    var panelId = 0;
    try { panelId = app.findMenuCommandId("Restro"); } catch (e) {}
    log("CMDS decompose=" + decomposeId + " merge=" + mergeId +
        " refine=" + refineId + " panel=" + panelId);
    if (panelId) {
      env.setenv("RESTRO_REPLY", "");
      env.setenv("RESTRO_CALL", '{"op":"get_settings"}');
      try { app.executeCommand(panelId); } catch (e) { log("settings fail " + serr(e)); }
      settingsReply = String(env.getenv("RESTRO_REPLY") || "");
      log("SETTINGS " + settingsReply);
    }
    if (!decomposeId) throw new Error("Restro: Decompose menu command not found");

    for (var fi = 0; fi < FACES.length; fi++) {
      var face = FACES[fi];
      for (var ci = 0; ci < CHARS.length; ci++) {
        var ch = CHARS[ci];
        var compName = "NEWMAT " + ch + " " + face.key;
        var rec = { glyph: ch, face: face.key, comp: compName, ok: false };
        try {
          var comp = app.project.items.addComp(compName, W, H, 1.0, DUR, FPS);
          var bg = comp.layers.addSolid([0.968627, 0.968627, 0.968627], "BG", W, H, 1.0, DUR);
          bg.moveToEnd();
          var tl = comp.layers.addText(ch);
          tl.name = "SOURCE " + ch;
          var std = tl.property("ADBE Text Properties").property("ADBE Text Document");
          var doc = std.value;
          doc.text = ch;
          doc.fontSize = 460;
          doc.fillColor = [0.066667, 0.066667, 0.066667];
          doc.justification = ParagraphJustification.CENTER_JUSTIFY;
          doc.applyFill = true;
          var applied = "", tried = [];
          for (var fk = 0; fk < face.fonts.length; fk++) {
            try {
              doc.font = face.fonts[fk]; std.setValue(doc);
              if (String(std.value.font) === face.fonts[fk]) { applied = face.fonts[fk]; break; }
              tried.push(face.fonts[fk] + "(no)");
            } catch (e) { tried.push(face.fonts[fk] + "(err)"); }
          }
          try { doc.font = applied; std.setValue(doc); } catch (e) {}
          var resolved = "";
          try { resolved = String(std.value.font); } catch (e) {}
          rec.font = resolved;
          rec.fontTried = tried.join(" ");
          tl.property("ADBE Transform Group").property("ADBE Position").setValue([W / 2, H / 2 + 200, 0]);

          // Run the real plugin command on this comp.
          try { comp.openInViewer(); } catch (e) {}
          try { app.project.activeItem = comp; } catch (e) {}
          $.sleep(400);
          for (var s = 1; s <= comp.numLayers; s++) comp.layer(s).selected = false;
          tl.selected = true;
          try { app.updateUI(); } catch (e) {}
          env.setenv("RESTRO_REPLY", "");
          env.setenv("RESTRO_CALL", "");
          app.executeCommand(decomposeId);
          var reply = String(env.getenv("RESTRO_REPLY") || "");
          rec.reply = reply;

          var strokes = [], names = [];
          for (var j = 1; j <= comp.numLayers; j++) {
            var L = comp.layer(j);
            names.push(j + ":" + L.name);
            try { if (L instanceof ShapeLayer && /^STROKE_/.test(L.name)) strokes.push(strokeJson(L)); } catch (e) {}
          }
          rec.layerCount = comp.numLayers;
          rec.strokeCount = strokes.length;
          rec.layerNames = names;
          rec.ok = true;

          var strokeJsons = [];
          for (var sj = 0; sj < strokes.length; sj++) strokeJsons.push(strokeJsonStr(strokes[sj]));
          var payload = '{"char":' + jstr(ch) + ',"face":' + jstr(face.key) +
            ',"comp":' + jstr(compName) + ',"font":' + jstr(resolved) +
            ',"fontTried":' + jstr(rec.fontTried) +
            ',"compSize":[' + W + "," + H + '],"frameRate":' + FPS +
            ',"reply":' + jstr(reply) +
            ',"layerCount":' + comp.numLayers + ',"strokeCount":' + strokes.length +
            ',"strokes":[' + strokeJsons.join(",") + "]}";
          writeFile(OUTDIR + "/strokes-" + face.key + "-" + ci + ".json", payload);
          rec.file = "strokes-" + face.key + "-" + ci + ".json";
          log("OK " + compName + " strokes=" + strokes.length + " font=" + resolved +
              " reply=" + reply.substring(0, 160));
        } catch (e) {
          rec.error = serr(e);
          log("FAIL " + compName + " :: " + rec.error);
        }
        index.push(rec);
      }
    }

    // The project with every acquired comp.
    try {
      app.project.save(new File(AEP));
      log("SAVED " + AEP);
    } catch (e) { log("SAVE fail " + serr(e)); }

    var ij = [];
    for (var q = 0; q < index.length; q++) {
      var r = index[q];
      ij.push('{"char":' + jstr(r.glyph) + ',"face":' + jstr(r.face) +
        ',"comp":' + jstr(r.comp) + ',"font":' + jstr(r.font || "") +
        ',"strokeCount":' + (r.strokeCount || 0) +
        ',"layerCount":' + (r.layerCount || 0) +
        ',"ok":' + (r.ok ? "true" : "false") +
        ',"error":' + jstr(r.error || "") +
        ',"reply":' + jstr(r.reply || "") +
        ',"file":' + jstr(r.file || "") +
        ',"layerNames":' + jstr((r.layerNames || []).join(" , ")) + "}");
    }
    writeFile(OUTDIR + "/acq.json",
      '{"generated":' + jstr(new Date().toString()) +
      ',"aeVersion":' + jstr(app.version) +
      ',"settingsReply":' + jstr(settingsReply) +
      ',"commandIds":' + jarr([decomposeId, mergeId, refineId, panelId]) +
      ',"characters":' + jstr(CHARS.join("")) +
      ',"runs":[' + ij.join(",") + "]}");
    log("WROTE acq.json");
    log("DONE");
  } catch (e) {
    log("ERROR " + serr(e));
  }
  flush();
  var d = new File(OUTDIR + "/acq.json.done");
  d.open("w"); d.write("done"); d.close();
})();
