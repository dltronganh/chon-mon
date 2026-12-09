// Quick group ordering: everyone picks dishes on their phone, the shared order lives in a Google Sheet.
(function () {
  "use strict";
  const MENU = window.MENU, CFG = window.CONFIG || {};
  const KEY = "chonmon.v2."; // localStorage prefix; v2 drops carts saved by the per-person version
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

  // ---- shared order (Google Apps Script web app): one list for the whole table ----
  // Lines are {name, choice, price, qty}. The page only ever sends quantity changes, so two phones
  // adding at the same time both count.
  let lines = [];
  let lastSync = null, pending = 0;
  let queue = Promise.resolve();
  const online = () => !!CFG.sheetUrl;
  const same = (a, b) => a.name === b.name && (a.choice || "") === (b.choice || "");

  function post(changes) {
    // text/plain keeps this a "simple" cross-origin request (no CORS preflight).
    return fetch(CFG.sheetUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ add: changes })
    }).then(r => r.json()).then(j => { if (!j.ok) throw new Error(j.error || "lỗi"); return j; });
  }

  // Changes are sent one after another; the shown list is updated at once and corrected by the reply.
  function change(changes) {
    changes.forEach(c => {
      const l = lines.find(x => same(x, c));
      if (l) l.qty += c.qty; else if (c.qty > 0) lines.push(Object.assign({}, c));
    });
    lines = lines.filter(l => l.qty > 0);
    renderAll();
    pending++;
    queue = queue.then(() => post(changes)).then(j => {
      pending--;
      if (!pending) { lines = j.lines || []; lastSync = new Date(); renderAll(); }
    }).catch(e => {
      pending--;
      toast("Không lưu được (" + e.message + "). Đang tải lại đơn chung.");
      pull();
    });
    return queue;
  }

  async function pull() {
    if (!online() || pending) return;
    try {
      const r = await fetch(CFG.sheetUrl + "?t=" + Date.now());
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "lỗi");
      if (pending) return; // a newer change is on its way
      lines = j.lines || [];
      lastSync = new Date();
      renderAll();
    } catch (e) {
      $("sync-note").textContent = "Không tải được đơn chung (" + e.message + "). Thử bấm Tải lại.";
    }
  }

  function send() {
    if (!cart.length) { toast("Chưa chọn món nào"); return; }
    if (!online()) { copy(cartText()); return; }
    const n = count(cart);
    change(cart.map(l => Object.assign({}, l)));
    cart = [];
    saveCart();
    $("cart").hidden = true;
    $("cart-toggle").setAttribute("aria-expanded", "false");
    toast("Đã thêm " + n + " món vào đơn chung");
  }

  function renderAll() {
    const note = $("sync-note");
    if (!online()) note.textContent = "Chưa nối bảng chung (Google Sheet). Chép đơn rồi dán vào nhóm chat.";
    else if (pending) note.textContent = "Đang lưu…";
    else note.textContent = lines.length
      ? count(lines) + " món · cập nhật " + (lastSync ? lastSync.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "")
      : "Hôm nay chưa có món nào.";
    const badge = $("all-count");
    badge.hidden = !lines.length;
    badge.textContent = count(lines);

    const ul = $("by-dish");
    ul.innerHTML = "";
    lines.slice().sort((a, b) => lineLabel(a).localeCompare(lineLabel(b), "vi")).forEach(l => {
      const li = document.createElement("li");
      li.innerHTML = '<span class="l-name"><b></b> <span class="ppl"></span></span><span class="l-sum"></span>';
      li.querySelector("b").textContent = lineLabel(l);
      li.querySelector(".ppl").textContent = money(l.price) + " / món";
      li.querySelector(".l-sum").textContent = money(l.price * l.qty);
      const ctl = document.createElement("span");
      ctl.className = "qty";
      const n = document.createElement("span");
      n.className = "n";
      n.textContent = l.qty;
      const one = d => ({ name: l.name, choice: l.choice || "", price: l.price, qty: d });
      const minus = button("−", "Bớt " + lineLabel(l), () => {
        if (l.qty === 1 && !confirm("Bỏ " + lineLabel(l) + " khỏi đơn chung?")) return;
        change([one(-1)]);
      });
      const plus = button("+", "Thêm " + lineLabel(l), () => change([one(1)]));
      plus.classList.add("plus");
      ctl.append(minus, n, plus);
      li.appendChild(ctl);
      ul.appendChild(li);
    });
    $("grand").textContent = money(total(lines));
  }

  // ---- copy texts ----
  const listText = list => list.map(l => "- " + l.qty + "× " + lineLabel(l)).join("\n") +
    "\nTổng: " + money(total(list)) + " (" + MENU.note + ")";
  const cartText = () => "Thêm món:\n" + listText(cart);
  const shopText = () => "Đơn gọi " + MENU.shop + ":\n" + listText(lines.slice().sort((a, b) => lineLabel(a).localeCompare(lineLabel(b), "vi")));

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
  $("search").addEventListener("input", renderMenu);
  $("tab-pick").onclick = () => showTab(false);
  $("tab-all").onclick = () => showTab(true);
  $("add-more").onclick = () => showTab(false);
  $("send").onclick = send;
  $("refresh").onclick = pull;
  $("copy-shop").onclick = () => lines.length ? copy(shopText()) : toast("Chưa có món nào");
  $("clear").onclick = () => { if (cart.length && confirm("Bỏ hết món đang chọn?")) { cart = []; saveCart(); } };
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
