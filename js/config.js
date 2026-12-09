// Address of the Google Apps Script web app that stores the shared orders (ends with /exec).
// Leave empty to run without shared orders: people can still pick and copy their order.
window.CONFIG = {
  sheetUrl: "https://script.google.com/macros/s/AKfycbyUwNZ0yuhvdavgry8vJ0fLWwvroC34vBLfi5St_C_Z_ZHLwYx14-FsMbJTv6iRhF5VYA/exec",
  refreshSeconds: 10
};
// Testing aid: ?sheet=<url> overrides the address for this visit.
(function () {
  const u = new URLSearchParams(location.search).get("sheet");
  if (u) window.CONFIG.sheetUrl = u;
})();
