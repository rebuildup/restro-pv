(function () {
  var OUT = "C:/Users/rebui/Desktop/restro-pv-23/verification/easing/ae-ping.txt";
  try {
    var f = new File(OUT); f.encoding = "UTF-8"; f.open("w");
    f.write("ae-version=" + app.version + "\n");
    var n = 0;
    for (var i = 1; i <= app.project.numItems; i++) { n++; }
    f.write("items=" + n + "\n");
    f.close();
  } catch (e) {
    var g = new File(OUT); g.encoding = "UTF-8"; g.open("w");
    g.write("ERROR " + e + "\n"); g.close();
  }
  var d = new File(OUT + ".done"); d.open("w"); d.write("done"); d.close();
})();
