// Shared order board for the "Chọn món nhanh" page.
// Paste into Extensions > Apps Script of a Google Sheet, then Deploy > New deployment > Web app
// (Execute as: Me, Who has access: Anyone). The page calls the /exec address.
//
// One row per person per day. Sending again replaces that person's row; sending an empty
// order deletes it. Columns: Ngày | Tên | Món | Tổng (đ) | Cập nhật | Dữ liệu (JSON for the page).

const SHEET_NAME = "Don";
const TZ = "Asia/Ho_Chi_Minh";
const HEADER = ["Ngày", "Tên", "Món", "Tổng (đ)", "Cập nhật", "Dữ liệu"];

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    if (p.debug) return json_({ ok: true, debug: debug_() });
    const day = p.day || today_();
    return json_({ ok: true, day: day, orders: readDay_(day) });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse(e.postData.contents);
    const name = String(body.name || "").trim().slice(0, 40);
    if (!name) return json_({ ok: false, error: "thiếu tên" });
    const items = clean_(body.items);
    lock.waitLock(15000); // one writer at a time, so two people sending together do not clash
    const day = today_();
    const sh = sheet_();
    const rows = sh.getDataRange().getValues();
    const key = name.toLowerCase();
    let found = -1;
    for (let i = 1; i < rows.length; i++) {
      if (dayOf_(rows[i][0]) === day && String(rows[i][1]).trim().toLowerCase() === key) { found = i + 1; break; }
    }
    if (!items.length) {
      if (found > 0) sh.deleteRow(found);
    } else {
      const total = items.reduce(function (s, l) { return s + l.price * l.qty; }, 0);
      const text = items.map(function (l) { return l.qty + "× " + l.name + (l.choice ? " (" + l.choice + ")" : ""); }).join(", ");
      const now = Utilities.formatDate(new Date(), TZ, "HH:mm:ss");
      const row = [day, name, text, total, now, JSON.stringify(items)];
      const at = found > 0 ? found : sh.getLastRow() + 1;
      const range = sh.getRange(at, 1, 1, row.length);
      range.setNumberFormats([["@", "@", "@", "0", "@", "@"]]); // text cells: the sheet must not turn the day into a date
      range.setValues([row]);
    }
    SpreadsheetApp.flush();
    return json_({ ok: true, day: day, orders: readDay_(day) });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function clean_(items) {
  if (!Array.isArray(items)) return [];
  return items.slice(0, 80).map(function (l) {
    return {
      name: String(l.name || "").slice(0, 80),
      choice: String(l.choice || "").slice(0, 80),
      price: Math.max(0, Math.min(10000000, Math.round(Number(l.price) || 0))),
      qty: Math.max(0, Math.min(99, Math.round(Number(l.qty) || 0)))
    };
  }).filter(function (l) { return l.name && l.qty > 0; });
}

function readDay_(day) {
  const rows = sheet_().getDataRange().getValues();
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (dayOf_(r[0]) !== day) continue;
    let items = [];
    try { items = JSON.parse(r[5]); } catch (err) { items = []; }
    out.push({ name: String(r[1]), items: items, total: Number(r[3]) || 0, updated: r[4] instanceof Date ? Utilities.formatDate(r[4], SpreadsheetApp.getActive().getSpreadsheetTimeZone(), "HH:mm:ss") : String(r[4]) });
  }
  return out;
}

function sheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.getRange("A:A").setNumberFormat("@"); // keep the day as plain text, not a date
    sh.getRange("E:E").setNumberFormat("@");
    sh.appendRow(HEADER);
    sh.setFrozenRows(1);
  }
  return sh;
}

// The day cell may come back as text or, if the sheet converted it, as a Date: read both the same way.
function dayOf_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, SpreadsheetApp.getActive().getSpreadsheetTimeZone(), "yyyy-MM-dd");
  return String(v).replace(/^'/, "").trim();
}

// ?debug=1 shows how the first rows are stored, to find why a row is not matched.
function debug_() {
  const sh = sheet_();
  const rows = sh.getRange(1, 1, Math.min(sh.getLastRow(), 6) || 1, 6).getValues();
  return {
    sheetTz: SpreadsheetApp.getActive().getSpreadsheetTimeZone(),
    today: today_(),
    rows: rows.map(function (r) {
      return r.map(function (v) { return (v instanceof Date ? "Date:" + v.toISOString() : typeof v + ":" + String(v).slice(0, 40)); });
    })
  };
}

function today_() {
  return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd");
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
