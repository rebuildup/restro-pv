// Open the project named in .tmp/rec-func/open-path.txt.
//
// After Effects 2027 shows its Home screen over the workspace when the
// project was emptied by a script, and app.open() only switches the
// project after the script ends. Opening the saved project in its own
// script run brings the workspace (and the comp that was open in it)
// back on screen.
//
// The project path is read from the file so that the same script can
// open the take project and the acquisition project.
(function () {
  var ROOT = "C:/Users/rebui/Desktop/restro-pv-23";
  var PATH_FILE = ROOT + "/.tmp/rec-func/open-path.txt";
  var OUT = ROOT + "/.tmp/rec-func/open-result.txt";
  try {
    var pf = new File(PATH_FILE);
    var path = "";
    if (pf.exists) {
      pf.encoding = "UTF-8"; pf.open("r");
      path = String(pf.read()).replace(/[\r\n]/g, "").replace(/\\/g, "/");
      pf.close();
    }
    app.open(new File(path));
    var f = new File(OUT);
    f.encoding = "UTF-8";
    f.open("w");
    f.write("opened " + path + " items=" + app.project.numItems);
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
