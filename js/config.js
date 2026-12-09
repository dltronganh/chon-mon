// Address of the Google Apps Script web app that stores the shared orders (ends with /exec).
// Leave empty to run without shared orders: people can still pick and copy their order.
window.CONFIG = {
  sheetUrl: "https://script.google.com/macros/s/AKfycbzRjoSNMFs85hgLGG6_zwgNftV9-sFVtV0cYxo8fVdGrG1wnHhcjJaTTqFbSpPeiz8hEA/exec",
  refreshSeconds: 10
};
// Testing aid: ?sheet=<url> overrides the address for this visit.
(function () {
  const u = new URLSearchParams(location.search).get("sheet");
  if (u) window.CONFIG.sheetUrl = u;
})();
