// Address of the Google Apps Script web app that stores the shared orders (ends with /exec).
// Leave empty to run without shared orders: people can still pick and copy their order.
window.CONFIG = {
  sheetUrl: "https://script.google.com/macros/s/AKfycbxuOq0xTbKgpdP-2pkiKVuZri9sSTrfbTx0PL3KVn4K6g0663DXlHoIX8zbrJ3WshnsfA/exec",
  refreshSeconds: 10
};
// Testing aid: ?sheet=<url> overrides the address for this visit.
(function () {
  const u = new URLSearchParams(location.search).get("sheet");
  if (u) window.CONFIG.sheetUrl = u;
})();
