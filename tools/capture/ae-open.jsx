// Open an AEP in After Effects and report the result.
//
// On AE 2027 app.open() defers the project switch until after the script
// finishes, so this script only opens the file; the caller runs the real
// work in a SECOND script run, when the project is the active one.
//
//   AEP_PATH / OUT_PATH are substituted by the caller.
(function () {
  var AEP_PATH = "C:/Users/rebui/Desktop/restro-pv-23/verification/rec-newmat2/NEWMAT2.aep";
  var OUT_PATH = "C:/Users/rebui/Desktop/restro-pv-23/.tmp/aep-dump/open-result.txt";
  try {
    app.open(new File(AEP_PATH));
    var f = new File(OUT_PATH);
    f.encoding = "UTF-8";
    f.open("w");
    f.write("opened " + AEP_PATH + " items=" + app.project.numItems);
    f.close();
  } catch (e) {
    try {
      var f2 = new File(OUT_PATH);
      f2.encoding = "UTF-8";
      f2.open("w");
      f2.write("ERROR " + String(e && e.message ? e.message : e));
      f2.close();
    } catch (e2) {}
  }
})();
