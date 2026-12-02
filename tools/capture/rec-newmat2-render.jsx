// Render the acquired characters to PNG so the occlusion numbers can be
// checked against pixels, and so the film has drawable stills.
//
// For every comp named in .tmp/rec-newmat2/render-list.txt it writes
//
//   <char>-<face>/00-source.png       the original glyph, rendered alone
//   <char>-<face>/01-decomposed.png   the STROKE_* layers together
//   <char>-<face>/piece-NN-<name>.png one PNG per generated stroke
//
// The source layer was deleted by the plugin's "decompose_source_action =
// delete", so the source is re-rendered in a scratch comp with the same
// text, font, size and position.
//
// Output dir: verification/rec-newmat2/png
(function () {
  var ROOT = "C:/Users/rebui/Desktop/restro-pv-23";
  var AEP = ROOT + "/verification/rec-newmat2/NEWMAT2.aep";
  var OUTDIR = ROOT + "/verification/rec-newmat2/png";
  var LIST = ROOT + "/.tmp/rec-newmat2/render-list.txt";
  var LOG = ROOT + "/.tmp/rec-newmat2/render.log";
  var W = 1280, H = 720, FPS = 24, DUR = 8.0;
  var FONTS = ["MSMincho", "BIZUDMincho", "IPAexMincho", "MS-Mincho",
               "NotoSansJP-Medium", "NotoSansJP-Regular"];

  var lines = [];
  function log(s) { lines.push(String(s)); flush(); }
  function serr(e) { try { return String(e && e.message ? e.message : e); } catch (x) { return "?"; } }
  function flush() {
    try {
      var f = new File(LOG); f.encoding = "UTF-8"; f.open("w");
      f.write(lines.join("\n")); f.close();
    } catch (e) {}
  }

  function renderOne(comp, path) {
    var ok = false;
    try {
      var rq = app.project.renderQueue;
      var item = rq.items.add(comp);
      item.timeSpanStart = 0;
      item.timeSpanDuration = 1 / FPS;
      var om = item.outputModule(1);
      var tpls = ["PNG Sequence", "PNG Sequence 8 bpc", "PNG Sequence 16 bpc", "PNG"];
      var applied = "";
      for (var t = 0; t < tpls.length; t++) {
        try { om.applyTemplate(tpls[t]); applied = tpls[t]; break; }
        catch (e) { log("  template NO " + tpls[t] + " :: " + serr(e)); }
      }
      if (!applied) { log("  NO TEMPLATE for " + path); }
      om.file = new File(path);
      rq.render();
      $.sleep(400);
      ok = true;
    } catch (e) {
      log("  render FAIL " + serr(e));
    }
    try {
      for (var q = app.project.renderQueue.numItems; q >= 1; q--) app.project.renderQueue.item(q).remove();
    } catch (e) {}
    return ok;
  }

  try {
    log("START " + new Date().toString());
    var wanted = [];
    try {
      var lf = new File(LIST);
      if (lf.exists) {
        lf.encoding = "UTF-8"; lf.open("r");
        var raw = String(lf.read());
        lf.close();
        var parts = raw.split(/[\r\n]+/);
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i].replace(/^\s+|\s+$/g, "");
          if (p) wanted.push(p);
        }
      }
    } catch (e) { log("LIST fail " + serr(e)); }
    log("WANTED " + wanted.join(" | "));

    // The acquisition leaves NEWMAT2.aep open in AE. Re-opening it would
    // make After Effects ask "Save changes ... before closing?", so the
    // file is only opened when the current project does not have the
    // comps yet.
    var haveComp = false;
    for (var q0 = 1; q0 <= app.project.numItems; q0++) {
      try {
        if (app.project.item(q0) instanceof CompItem && app.project.item(q0).name === wanted[0]) haveComp = true;
      } catch (e) {}
    }
    if (!haveComp) {
      app.open(new File(AEP));
      log("OPEN items=" + app.project.numItems);
    } else {
      log("ALREADY OPEN items=" + app.project.numItems);
    }

    for (var w = 0; w < wanted.length; w++) {
      var compName = wanted[w];
      var comp = null;
      for (var i = 1; i <= app.project.numItems; i++) {
        var it = app.project.item(i);
        try { if (it instanceof CompItem && it.name === compName) comp = it; } catch (e) {}
      }
      if (!comp) { log("NO COMP " + compName); continue; }

      var dir = OUTDIR + "/" + compName.replace(/ /g, "-");
      var folder = new Folder(dir);
      if (!folder.exists) folder.create();

      var strokes = [], text = null, font = "";
      for (var j = 1; j <= comp.numLayers; j++) {
        var L = comp.layer(j);
        try {
          if (L instanceof ShapeLayer && /^STROKE_/.test(L.name)) strokes.push(L);
          else if (L instanceof TextLayer) { text = L; font = String(L.property("ADBE Text Properties").property("ADBE Text Document").value.font); }
        } catch (e) {}
      }
      var ch = compName.split(" ")[1];
      log("COMP " + compName + " strokes=" + strokes.length + " text=" + (text ? "yes" : "no"));

      // 01: the decomposed union
      renderOne(comp, dir + "/01-decomposed.png");

      // 00: the source glyph alone, in a scratch comp with the same setup
      if (!text) {
        var scratch = app.project.items.addComp("__SRC__ " + compName, W, H, 1.0, DUR, FPS);
        var bg = scratch.layers.addSolid([0.968627, 0.968627, 0.968627], "BG", W, H, 1.0, DUR);
        bg.moveToEnd();
        var tl = scratch.layers.addText(ch);
        var std = tl.property("ADBE Text Properties").property("ADBE Text Document");
        var doc = std.value;
        doc.text = ch;
        doc.fontSize = 460;
        doc.fillColor = [0.066667, 0.066667, 0.066667];
        doc.justification = ParagraphJustification.CENTER_JUSTIFY;
        doc.applyFill = true;
        var applied = "";
        var faceFonts = /gothic/i.test(compName) ?
          ["NotoSansJP-Medium", "NotoSansJP-Regular", "NotoSansJP-Light"] :
          ["MSMincho", "BIZUDMincho", "IPAexMincho", "MS-Mincho"];
        for (var fk = 0; fk < faceFonts.length; fk++) {
          try {
            doc.font = faceFonts[fk]; std.setValue(doc);
            if (String(std.value.font) === faceFonts[fk]) { applied = faceFonts[fk]; break; }
          } catch (e) {}
        }
        try { doc.font = applied; std.setValue(doc); } catch (e) {}
        tl.property("ADBE Transform Group").property("ADBE Position").setValue([W / 2, H / 2 + 200, 0]);
        renderOne(scratch, dir + "/00-source.png");
        scratch.remove();
        log("  rendered source (font=" + applied + ")");
      }

      // piece-NN: each stroke alone
      var bgLayer = null;
      for (var b = 1; b <= comp.numLayers; b++) {
        try { if (comp.layer(b).name === "BG") bgLayer = comp.layer(b); } catch (e) {}
      }
      var states = [];
      for (var s = 0; s < strokes.length; s++) states.push(strokes[s].enabled);
      for (var s2 = 0; s2 < strokes.length; s2++) {
        for (var s3 = 0; s3 < strokes.length; s3++) strokes[s3].enabled = (s3 === s2);
        var nm = strokes[s2].name;
        renderOne(comp, dir + "/piece-" + (s2 < 9 ? "0" : "") + (s2 + 1) + "-" + nm + ".png");
      }
      for (var s4 = 0; s4 < strokes.length; s4++) strokes[s4].enabled = states[s4];
      log("  rendered " + strokes.length + " pieces");
    }
    log("DONE");
  } catch (e) {
    log("ERROR " + serr(e));
  }
  flush();
  var d = new File(ROOT + "/.tmp/rec-newmat2/render.json.done");
  d.open("w"); d.write("done"); d.close();
})();
