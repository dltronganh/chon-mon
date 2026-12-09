// Shared order board for the "Chọn món nhanh" page: one order for the whole table.
// Paste into Extensions > Apps Script of a Google Sheet, then Deploy > New deployment > Web app
// (Execute as: Me, Who has access: Anyone). The page calls the /exec address.
// After changing this code, keep the same address: Deploy > Manage deployments > edit > New version.
//
// One row per dish (and choice) per day. The page sends quantity changes (+1, -1, +3...), never whole
// lists, so people adding dishes at the same moment do not overwrite each other.
// Columns: Ngày | Món | Cách làm | SL | Đơn giá | Thành tiền | Cập nhật

const SHEET_NAME = "DonChung";
const HEADER = ["Ngày", "Món", "Cách làm", "SL", "Đơn giá", "Thành tiền", "Cập nhật"];
const TEXT_FORMATS = ["@", "@", "@", "0", "#,##0", "#,##0", "@"];

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    if (p.debug) return json_({ ok: true, debug: debug_() });
    const day = p.day || today_();
    return json_({ ok: true, day: day, lines: readDay_(day) });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse(e.postData.contents);
    const changes = clean_(body.add);
    lock.waitLock(15000); // one writer at a time
    const day = today_();
    const sh = sheet_();
    const now = Utilities.formatDate(new Date(), tz_(), "HH:mm:ss");
    changes.forEach(function (c) {
      const rows = sh.getDataRange().getValues();
      let at = -1;
      for (let i = 1; i < rows.length; i++) {
        if (dayOf_(rows[i][0]) === day && String(rows[i][1]) === c.name && String(rows[i][2]) === c.choice) { at = i + 1; break; }
      }
      const qty = (at > 0 ? Number(rows[at - 1][3]) || 0 : 0) + c.qty;
      if (qty <= 0) { if (at > 0) sh.deleteRow(at); return; }
      const row = [day, c.name, c.choice, qty, c.price, qty * c.price, now];
      const range = sh.getRange(at > 0 ? at : sh.getLastRow() + 1, 1, 1, row.length);
      range.setNumberFormats([TEXT_FORMATS]); // keep the day as text: the sheet would turn it into a date
      range.setValues([row]);
    });
    SpreadsheetApp.flush();
    return json_({ ok: true, day: day, lines: readDay_(day) });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function clean_(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 80).map(function (l) {
    return {
      name: String(l.name || "").slice(0, 80),
      choice: String(l.choice || "").slice(0, 80),
      price: Math.max(0, Math.min(10000000, Math.round(Number(l.price) || 0))),
      qty: Math.max(-99, Math.min(99, Math.round(Number(l.qty) || 0)))
    };
  }).filter(function (l) { return l.name && l.qty !== 0; });
}

function readDay_(day) {
  const rows = sheet_().getDataRange().getValues();
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (dayOf_(r[0]) !== day) continue;
    out.push({ name: String(r[1]), choice: String(r[2]), qty: Number(r[3]) || 0, price: Number(r[4]) || 0 });
  }
  return out;
}

function sheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADER);
    sh.setFrozenRows(1);
  }
  return sh;
}

function tz_() {
  return SpreadsheetApp.getActive().getSpreadsheetTimeZone();
}

// The day cell may come back as text or, if the sheet converted it, as a Date: read both the same way.
function dayOf_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, tz_(), "yyyy-MM-dd");
  return String(v).replace(/^'/, "").trim();
}

function today_() {
  return Utilities.formatDate(new Date(), tz_(), "yyyy-MM-dd");
}

// ?debug=1 shows how the first rows are stored.
function debug_() {
  const sh = sheet_();
  const rows = sh.getRange(1, 1, Math.min(sh.getLastRow(), 6) || 1, HEADER.length).getValues();
  return {
    sheetTz: tz_(),
    today: today_(),
    rows: rows.map(function (r) {
      return r.map(function (v) { return (v instanceof Date ? "Date:" + v.toISOString() : typeof v + ":" + String(v).slice(0, 40)); });
    })
  };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
