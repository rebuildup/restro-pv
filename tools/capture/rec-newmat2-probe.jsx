// Probe the real After Effects + Ae_Restro environment for the new
// acquisition run: AE version, the four Restro menu commands, the plugin's
// own settings reply, and the font names that actually resolve.
//
// Writes .tmp/rec-newmat2/probe.json (and .done) so a runner can poll for it.
(function () {
  var ROOT = "C:/Users/rebui/Desktop/restro-pv-23";
  var OUT = ROOT + "/.tmp/rec-newmat2/probe.json";
  var LOG = ROOT + "/.tmp/rec-newmat2/probe.log";
  var lines = [];
  function log(s) { lines.push(String(s)); flush(); }
  function flush() {
    try {
      var f = new File(LOG); f.encoding = "UTF-8"; f.open("w");
      f.write(lines.join("\n")); f.close();
    } catch (e) {}
  }
  function serr(e) { try { return String(e && e.message ? e.message : e); } catch (x) { return "?"; } }
  function jnum(v) { return (typeof v === "number" && isFinite(v)) ? String(v) : "null"; }
  function jstr(v) {
    var s = String(v === undefined || v === null ? "" : v);
    return '"' + s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n") + '"';
  }
  function jarr(a) {
    var p = [];
    for (var i = 0; i < a.length; i++) p.push(a[i] instanceof Array ? jarr(a[i]) : jnum(a[i]));
    return "[" + p.join(",") + "]";
  }

  try {
    log("START " + new Date().toString());
    log("AE " + app.version + " build " + app.buildNumber);

    var cmds = {};
    var names = ["Restro: Decompose", "Restro: Merge", "Restro: Refine", "Restro"];
    for (var i = 0; i < names.length; i++) {
      var id = 0;
      try { id = app.findMenuCommandId(names[i]); } catch (e) { id = 0; }
      cmds[names[i]] = id;
      log("CMD " + names[i] + " id=" + id);
    }

    // settings via the panel command
    var env = $;
    env.setenv("RESTRO_REPLY", "");
    env.setenv("RESTRO_CALL", "");
    var panelId = cmds["Restro"] || 0;
    if (panelId) {
      env.setenv("RESTRO_CALL", '{"op":"get_settings"}');
      try { app.executeCommand(panelId); } catch (e) { log("settings fail " + serr(e)); }
      var reply = String(env.getenv("RESTRO_REPLY") || "");
      log("SETTINGS_REPLY " + reply);
    }

    // font probe: which PostScript names resolve
    var fontCandidates = ["MSMincho", "BIZUDMincho", "IPAexMincho", "MS-Mincho",
                          "NotoSansJP-Regular", "NotoSansJP-Medium", "NotoSansJP-Light",
                          "NotoSerifJP-Regular", "YuMincho", "YuGothic"];
    var fonts = [];
    var probeComp = app.project.items.addComp("__FONT_PROBE__", 400, 400, 1.0, 1.0, 24);
    var tl = probeComp.layers.addText("無");
    var std = tl.property("ADBE Text Properties").property("ADBE Text Document");
    var doc = std.value;
    for (var fi = 0; fi < fontCandidates.length; fi++) {
      var ok = false, got = "";
      try {
        doc.font = fontCandidates[fi];
        std.setValue(doc);
        got = String(std.value.font);
        ok = (got === fontCandidates[fi]);
      } catch (e) { got = "ERR:" + serr(e); }
      fonts.push({ requested: fontCandidates[fi], resolved: got, ok: ok });
      log("FONT " + fontCandidates[fi] + " -> " + got + " ok=" + ok);
    }
    probeComp.remove();

    var out = '{"aeVersion":' + jstr(app.version) +
      ',"build":' + jstr(app.buildNumber) +
      ',"commands":{' +
      '"decompose":' + jnum(cmds["Restro: Decompose"]) +
      ',"merge":' + jnum(cmds["Restro: Merge"]) +
      ',"refine":' + jnum(cmds["Restro: Refine"]) +
      ',"panel":' + jnum(cmds["Restro"]) + '}' +
      ',"settingsReply":' + jstr(String(env.getenv("RESTRO_REPLY") || "")) +
      ',"fonts":[';
    var fp = [];
    for (var fi2 = 0; fi2 < fonts.length; fi2++) {
      fp.push('{"requested":' + jstr(fonts[fi2].requested) +
        ',"resolved":' + jstr(fonts[fi2].resolved) +
        ',"ok":' + (fonts[fi2].ok ? "true" : "false") + '}');
    }
    out += fp.join(",") + "]}";

    var f2 = new File(OUT);
    var folder = f2.parent;
    if (!folder.exists) folder.create();
    f2.encoding = "UTF-8";
    f2.open("w"); f2.write(out); f2.close();
    log("WROTE " + OUT);
    log("DONE");
  } catch (e) {
    log("ERROR " + serr(e));
  }
  flush();
  var d = new File(OUT + ".done");
  d.open("w"); d.write("done"); d.close();
})();
