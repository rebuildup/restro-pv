// Toggle the Restro panel's visibility.
//
// The plugin's "Restro" command (menu id 5149) TOGGLES the ScriptUI panel
// (AEGP_ToggleVisibility in the native plugin), so running it when the
// panel is already open hides it. The take driver therefore calls this
// only when a still of the workspace shows no Restro buttons.
//
// RESTRO_CALL has to be empty: with a call set, the plugin treats the
// command as a settings request and does not toggle.
(function () {
  var ROOT = "C:/Users/rebui/Desktop/restro-pv-23";
  var OUT = ROOT + "/.tmp/rec-func/panel-toggle.txt";
  try {
    $.setenv("RESTRO_CALL", "");
    $.setenv("RESTRO_REPLY", "");
    var id = app.findMenuCommandId("Restro");
    app.executeCommand(id);
    var f = new File(OUT);
    f.encoding = "UTF-8";
    f.open("w");
    f.write("toggled id=" + id + " reply=" + String($.getenv("RESTRO_REPLY") || ""));
    f.close();
  } catch (e) {
    try {
      var f2 = new File(OUT);
      f2.encoding = "UTF-8";
      f2.open("w");
      f2.write("ERROR " + String(e && e.message ? e.message : e));
      f2.close();
    } catch (e2) {}
  }
})();
