// Quit After Effects without touching the file system.
//
// The repo's ae-quit.jsx writes a marker file first, which fails when
// AE's "Allow Scripts to Write Files and Access Network" preference is
// off — and the failure aborts the script before app.quit() runs. This
// variant writes nothing, so it can be used to shut AE down while that
// preference is still blocked.
(function () {
  try { app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); } catch (e) {}
  try { app.quit(); } catch (e) {}
})();
