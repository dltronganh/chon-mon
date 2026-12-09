// Quick group ordering: everyone picks dishes on their phone, the shared order lives in a Google Sheet.
(function () {
  "use strict";
  const MENU = window.MENU, CFG = window.CONFIG || {};
  const KEY = "chonmon.v1."; // localStorage prefix + version
  const $ = id => document.getElementById(id);

  // ---- storage (may be blocked: private mode, cleared data) ----
  const store = {
    get(k, d) { try { const v = localStorage.getItem(KEY + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) { /* keep working in memory */ } }
  };

  // ---- menu index ----
  const fold = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
  const dishes = [];
  MENU.groups.forEach((g, gi) => g.items.forEach(([name, price, choices]) => {
    dishes.push({ id: dishes.length, cat: g.cat, gi, name, price, choices: choices || null, key: fold(name + " " + g.cat) });
  }));
  const byName = new Map(dishes.map(d => [d.name, d]));

  const money = n => n.toLocaleString("vi-VN") + "đ";
  const lineLabel = l => l.name + (l.choice ? " (" + l.choice + ")" : "");

  // ---- cart: list of {name, choice, price, qty} ----
  let cart = store.get("cart", []);
  const saveCart = () => { store.set("cart", cart); renderCart(); renderQty(); };
  function add(d, choice, delta) {
    const i = cart.findIndex(l => l.name === d.name && (l.choice || "") === (choice || ""));
    if (i < 0 && delta > 0) cart.push({ name: d.name, choice: choice || "", price: d.price, qty: delta });
    else if (i >= 0) { cart[i].qty += delta; if (cart[i].qty <= 0) cart.splice(i, 1); }
    saveCart();
  }
  const qtyOf = d => cart.filter(l => l.name === d.name).reduce((s, l) => s + l.qty, 0);
  const total = list => list.reduce((s, l) => s + l.price * l.qty, 0);
  const count = list => list.reduce((s, l) => s + l.qty, 0);

  // ---- render menu ----
  let activeCat = -1;
  function renderCats() {
    const box = $("cats");
    box.innerHTML = "";
    [{ cat: "Tất cả" }].concat(MENU.groups).forEach((g, i) => {
      const b = document.createElement("button");
      b.textContent = g.cat;
      b.setAttribute("aria-pressed", String(i - 1 === activeCat));
      b.onclick = () => { activeCat = i - 1; renderCats(); renderMenu(); window.scrollTo(0, 0); };
      box.appendChild(b);
    });
  }

  function renderMenu() {
    const q = fold($("search").value.trim());
    const box = $("menu");
    box.innerHTML = "";
    let lastCat = null, shown = 0;
    for (const d of dishes) {
      if (activeCat >= 0 && d.gi !== activeCat) continue;
      if (q && !q.split(/\s+/).every(w => d.key.includes(w))) continue;
      if (d.cat !== lastCat) {
        const h = document.createElement("h2");
        h.className = "cat-head";
        h.textContent = d.cat;
        box.appendChild(h);
        lastCat = d.cat;
      }
      box.appendChild(dishRow(d));
      shown++;
    }
    if (!shown) box.innerHTML = '<p class="note">Không thấy món nào khớp.</p>';
  }

  function dishRow(d) {
    const row = document.createElement("div");
    row.className = "dish";
    row.dataset.id = d.id;
    const info = document.createElement("div");
    info.className = "dish-info";
    info.innerHTML = '<span class="dish-name"></span><span class="dish-price"></span>';
    info.firstChild.textContent = d.name;
    info.lastChild.textContent = money(d.price);
    row.appendChild(info);
    let sel = null;
    if (d.choices) {
      sel = document.createElement("select");
      sel.setAttribute("aria-label", "Cách làm cho " + d.name);
      d.choices.forEach(c => { const o = document.createElement("option"); o.textContent = c; sel.appendChild(o); });
      info.appendChild(sel);
    }
    const ctl = document.createElement("div");
    ctl.className = "qty";
    const minus = button("−", "Bớt " + d.name, () => {
      const choice = sel ? sel.value : "";
      // Remove the selected variant first, otherwise the last one added.
      const mine = cart.filter(l => l.name === d.name);
      if (!mine.length) return;
      const hit = mine.find(l => l.choice === choice) || mine[mine.length - 1];
      add(d, hit.choice, -1);
    });
    const n = document.createElement("span");
    n.className = "n";
    const plus = button("+", "Thêm " + d.name, () => add(d, sel ? sel.value : "", 1));
    plus.classList.add("plus");
    ctl.append(minus, n, plus);
    row.appendChild(ctl);
    paintQty(row, d);
    return row;
  }

  function button(text, label, fn) {
    const b = document.createElement("button");
    b.textContent = text;
    b.setAttribute("aria-label", label);
    b.onclick = fn;
    return b;
  }

  function paintQty(row, d) {
    const q = qtyOf(d);
    row.querySelector(".n").textContent = q || "";
    row.classList.toggle("picked", q > 0);
  }
  function renderQty() {
    document.querySelectorAll(".dish").forEach(r => paintQty(r, dishes[r.dataset.id]));
  }

  // ---- cart bar ----
  function renderCart() {
    $("cart-count").textContent = count(cart) + " món";
    $("cart-total").textContent = money(total(cart));
    const ul = $("cart-list");
    ul.innerHTML = "";
    if (!cart.length) { ul.innerHTML = '<li class="note">Chưa chọn món nào.</li>'; return; }
    cart.forEach(l => {
      const li = document.createElement("li");
      const d = byName.get(l.name);
      li.innerHTML = '<span class="l-name"></span><span class="l-sum"></span>';
      li.firstChild.textContent = l.qty + "× " + lineLabel(l);
      li.lastChild.textContent = money(l.price * l.qty);
      if (d) {
        const ctl = document.createElement("span");
        ctl.className = "qty small";
        ctl.append(button("−", "Bớt", () => add(d, l.choice, -1)), button("+", "Thêm", () => add(d, l.choice, 1)));
        li.appendChild(ctl);
      }
      ul.appendChild(li);
    });
  }

  // ---- shared orders (Google Apps Script web app) ----
  let orders = [];   // [{name, items:[{name,choice,price,qty}], total, updated}]
  let lastSync = null, syncing = false;
  const online = () => !!CFG.sheetUrl;

  async function pull() {
    if (!online() || syncing) return;
    syncing = true;
    try {
      const r = await fetch(CFG.sheetUrl + "?t=" + Date.now());
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "lỗi");
      orders = j.orders || [];
      lastSync = new Date();
      renderAll();
    } catch (e) {
      $("sync-note").textContent = "Không tải được đơn chung (" + e.message + "). Thử bấm Tải lại.";
    } finally { syncing = false; }
  }

  async function send() {
    const name = $("name").value.trim();
    if (!name) { toast("Gõ tên trước khi gửi nhé"); $("name").focus(); return; }
    store.set("name", name);
    if (!online()) { copy(myText(name)); toast("Chưa nối bảng chung: đã chép đơn, dán vào nhóm chat nhé"); return; }
    const btn = $("send");
    btn.disabled = true;
    btn.textContent = "Đang gửi…";
    try {
      // text/plain keeps this a "simple" cross-origin request (no CORS preflight).
      const r = await fetch(CFG.sheetUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ name, items: cart })
      });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "lỗi");
      orders = j.orders || orders;
      lastSync = new Date();
      toast(cart.length ? "Đã gửi đơn của " + name : "Đã xoá đơn của " + name);
      renderAll();
    } catch (e) {
      toast("Gửi không được (" + e.message + "). Thử lại hoặc chép đơn.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Gửi đơn";
    }
  }

  // After the first pull, restore my own sent order if this phone has an empty cart.
  let restored = false;
  function restoreMine() {
    if (restored || !orders.length) return;
    restored = true;
    const me = fold($("name").value.trim());
    const mine = me && orders.find(o => fold(o.name) === me);
    if (mine && !cart.length) { cart = mine.items.map(l => Object.assign({}, l)); saveCart(); }
  }

  function dishTotals() {
    const m = new Map();
    orders.forEach(o => o.items.forEach(l => {
      const k = lineLabel(l);
      const cur = m.get(k) || { label: k, qty: 0, sum: 0, who: [] };
      cur.qty += l.qty; cur.sum += l.qty * l.price; cur.who.push(o.name + (l.qty > 1 ? " ×" + l.qty : ""));
      m.set(k, cur);
    }));
    return [...m.values()].sort((a, b) => a.label.localeCompare(b.label, "vi"));
  }

  function renderAll() {
    restoreMine();
    const note = $("sync-note");
    if (!online()) note.textContent = "Chưa nối bảng chung (Google Sheet). Mỗi người chép đơn của mình dán vào nhóm chat.";
    else note.textContent = orders.length
      ? orders.length + " người đã gửi · cập nhật " + (lastSync ? lastSync.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "")
      : "Hôm nay chưa ai gửi đơn.";
    const badge = $("all-count");
    badge.hidden = !orders.length;
    badge.textContent = orders.length;

    const dl = $("by-dish");
    dl.innerHTML = "";
    dishTotals().forEach(t => {
      const li = document.createElement("li");
      li.innerHTML = '<span class="l-name"><b></b> <span class="ppl"></span></span><span class="l-sum"></span>';
      li.querySelector("b").textContent = t.qty + "× " + t.label;
      li.querySelector(".ppl").textContent = t.who.join(", ");
      li.lastChild.textContent = money(t.sum);
      dl.appendChild(li);
    });
    const pl = $("by-person");
    pl.innerHTML = "";
    orders.forEach(o => {
      const li = document.createElement("li");
      li.innerHTML = '<span class="l-name"><b></b> <span class="ppl"></span></span><span class="l-sum"></span>';
      li.querySelector("b").textContent = o.name;
      li.querySelector(".ppl").textContent = o.items.map(l => l.qty + "× " + lineLabel(l)).join(", ");
      li.lastChild.textContent = money(o.total);
      pl.appendChild(li);
    });
    $("grand").textContent = money(orders.reduce((s, o) => s + o.total, 0));
  }

  // ---- copy texts ----
  const myText = name => "Đơn của " + name + ":\n" + cart.map(l => "- " + l.qty + "× " + lineLabel(l) + ": " + money(l.price * l.qty)).join("\n") +
    "\nTổng: " + money(total(cart)) + " (" + MENU.note + ")";
  const shopText = () => "Đơn gọi " + MENU.shop + ":\n" + dishTotals().map(t => "- " + t.qty + "× " + t.label).join("\n") +
    "\nTổng: " + money(orders.reduce((s, o) => s + o.total, 0)) + " (" + MENU.note + ")";
  const splitText = () => "Chia tiền:\n" + orders.map(o => "- " + o.name + ": " + money(o.total)).join("\n");

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast("Đã chép, dán vào nhóm chat nhé"); }
    catch (e) { window.prompt("Chép đoạn này:", text); }
  }

  let toastTimer;
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  // ---- tabs ----
  function showTab(all) {
    $("tab-pick").setAttribute("aria-selected", String(!all));
    $("tab-all").setAttribute("aria-selected", String(all));
    $("view-pick").hidden = all;
    $("view-all").hidden = !all;
    if (all) pull();
  }

  // ---- wire up ----
  $("shop").textContent = MENU.shop;
  $("vat").textContent = "(" + MENU.note + ")";
  $("name").value = store.get("name", "");
  $("name").addEventListener("change", () => store.set("name", $("name").value.trim()));
  $("search").addEventListener("input", renderMenu);
  $("tab-pick").onclick = () => showTab(false);
  $("tab-all").onclick = () => showTab(true);
  $("send").onclick = send;
  $("refresh").onclick = pull;
  $("copy-shop").onclick = () => orders.length ? copy(shopText()) : toast("Chưa có đơn nào");
  $("copy-split").onclick = () => orders.length ? copy(splitText()) : toast("Chưa có đơn nào");
  $("copy-mine").onclick = () => cart.length ? copy(myText($("name").value.trim() || "tôi")) : toast("Chưa chọn món nào");
  $("clear").onclick = () => { if (cart.length && confirm("Xoá hết món đã chọn trên máy này?")) { cart = []; saveCart(); } };
  $("cart-toggle").onclick = () => {
    const open = $("cart").hidden;
    $("cart").hidden = !open;
    $("cart-toggle").setAttribute("aria-expanded", String(open));
  };

  // Keep the search bar pinned just under the header, whatever its height on this screen.
  const fitTop = () => document.documentElement.style.setProperty("--top-h", document.querySelector(".top").offsetHeight + "px");
  window.addEventListener("resize", fitTop);
  fitTop();

  renderCats();
  renderMenu();
  renderCart();
  renderAll();
  pull();
  if (online()) setInterval(() => { if (!document.hidden) pull(); }, (CFG.refreshSeconds || 10) * 1000);
})();
