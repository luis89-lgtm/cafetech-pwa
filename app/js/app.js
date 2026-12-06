/* CafeTech PWA - lógica principal */
(() => {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);
  const money = (n) => "$" + n.toFixed(2);
  const STORE_CART = "cafetech.cart";
  const STORE_ORDERS = "cafetech.orders";

  const load = (k, def) => {
    try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; }
  };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  const state = {
    cart: load(STORE_CART, {}),        // { productId: qty }
    orders: load(STORE_ORDERS, []),
    category: "Todos",
    query: ""
  };

  /* ---------- Navegación ---------- */
  function go(view) {
    $$(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + view));
    $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.go === view));
    if (view === "orders") renderOrders();
    if (view === "cart") renderCart();
    window.scrollTo(0, 0);
    history.replaceState(null, "", "#" + view);
  }
  document.addEventListener("click", (e) => {
    const target = e.target.closest("[data-go]");
    if (target) go(target.dataset.go);
  });

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  }

  /* ---------- Menú ---------- */
  function renderCategories() {
    $("#categories").innerHTML = CATEGORIES.map((c) =>
      `<button class="chip ${c === state.category ? "active" : ""}" role="tab" aria-selected="${c === state.category}" data-cat="${c}">${c}</button>`
    ).join("");
  }
  $("#categories").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cat]");
    if (!b) return;
    state.category = b.dataset.cat;
    renderCategories();
    renderProducts();
  });
  $("#search").addEventListener("input", (e) => {
    state.query = e.target.value.trim().toLowerCase();
    renderProducts();
  });

  function renderProducts() {
    const list = PRODUCTS.filter((p) =>
      (state.category === "Todos" || p.cat === state.category) &&
      (p.name.toLowerCase().includes(state.query) || p.desc.toLowerCase().includes(state.query))
    );
    $("#empty-menu").hidden = list.length > 0;
    $("#product-list").innerHTML = list.map((p) => `
      <article class="product" data-id="${p.id}">
        <img class="product-img" src="${p.img}" alt="${p.name}" width="480" height="360" loading="lazy">
        <div class="product-body">
          <h3>${p.name}</h3>
          <p>${p.desc}</p>
          <div class="product-foot">
            <span class="price">${money(p.price)}</span>
            <button class="btn btn-primary btn-sm" data-add="${p.id}" aria-label="Agregar ${p.name}">Agregar</button>
          </div>
        </div>
      </article>`).join("");
  }
  $("#product-list").addEventListener("click", (e) => {
    const b = e.target.closest("[data-add]");
    if (!b) return;
    addToCart(b.dataset.add);
  });

  /* ---------- Carrito ---------- */
  const product = (id) => PRODUCTS.find((p) => p.id === id);

  function addToCart(id) {
    state.cart[id] = Math.min((state.cart[id] || 0) + 1, 20);
    persistCart();
    toast(product(id).name + " agregado al carrito");
  }
  function setQty(id, qty) {
    if (qty <= 0) delete state.cart[id];
    else state.cart[id] = Math.min(qty, 20);
    persistCart();
    renderCart();
  }
  function persistCart() {
    save(STORE_CART, state.cart);
    updateBadge();
  }
  function cartTotal() {
    return Object.entries(state.cart).reduce((s, [id, q]) => s + (product(id)?.price || 0) * q, 0);
  }
  function updateBadge() {
    const n = Object.values(state.cart).reduce((a, b) => a + b, 0);
    const badge = $("#cart-badge");
    badge.textContent = n;
    badge.hidden = n === 0;
  }

  function renderCart() {
    const entries = Object.entries(state.cart).filter(([id]) => product(id));
    $("#empty-cart").hidden = entries.length > 0;
    $("#cart-summary").hidden = entries.length === 0;
    $("#cart-items").innerHTML = entries.map(([id, q]) => {
      const p = product(id);
      return `
      <div class="cart-item" data-id="${id}">
        <img class="ci-img" src="${p.img}" alt="" width="56" height="42">
        <div class="ci-info"><b>${p.name}</b><small>${money(p.price)} c/u</small></div>
        <div class="qty">
          <button class="btn btn-ghost btn-sm" data-dec="${id}" aria-label="Quitar uno de ${p.name}">−</button>
          <span class="qty-n">${q}</span>
          <button class="btn btn-ghost btn-sm" data-inc="${id}" aria-label="Agregar uno de ${p.name}">+</button>
        </div>
        <span class="ci-total">${money(p.price * q)}</span>
      </div>`;
    }).join("");
    const total = cartTotal();
    const base = total / 1.16;
    $("#subtotal").textContent = money(base);
    $("#iva").textContent = money(total - base);
    $("#total").textContent = money(total);
    fillTimes();
  }
  $("#cart-items").addEventListener("click", (e) => {
    const inc = e.target.closest("[data-inc]");
    const dec = e.target.closest("[data-dec]");
    if (inc) setQty(inc.dataset.inc, state.cart[inc.dataset.inc] + 1);
    if (dec) setQty(dec.dataset.dec, state.cart[dec.dataset.dec] - 1);
  });

  // Horarios de recogida: cada 15 min, desde ahora + 15 min, dentro del horario 7:00-20:00
  function fillTimes() {
    const sel = $("#f-time");
    const start = new Date(Date.now() + 15 * 60000);
    start.setMinutes(Math.ceil(start.getMinutes() / 15) * 15, 0, 0);
    const opts = [];
    for (let t = new Date(start); opts.length < 12; t = new Date(t.getTime() + 15 * 60000)) {
      if (t.getHours() >= 20 || t.getHours() < 7) break;
      opts.push(String(t.getHours()).padStart(2, "0") + ":" + String(t.getMinutes()).padStart(2, "0"));
    }
    if (!opts.length) opts.push("Mañana 07:15");
    const prev = sel.value;
    sel.innerHTML = opts.map((o) => `<option ${o === prev ? "selected" : ""}>${o}</option>`).join("");
  }

  /* ---------- Checkout ---------- */
  $("#checkout").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#f-name").value.trim();
    const err = $("#form-error");
    if (name.length < 2) {
      err.textContent = "Escribe el nombre de quien recoge (mínimo 2 letras).";
      $("#f-name").focus();
      return;
    }
    if (!Object.keys(state.cart).length) {
      err.textContent = "El carrito está vacío.";
      return;
    }
    err.textContent = "";
    const order = {
      folio: "CT-" + Date.now().toString().slice(-6),
      name,
      time: $("#f-time").value,
      pay: $("#f-pay").value,
      notes: $("#f-notes").value.trim(),
      items: Object.entries(state.cart).map(([id, q]) => ({ id, name: product(id).name, qty: q, price: product(id).price })),
      total: cartTotal(),
      createdAt: new Date().toISOString(),
      synced: navigator.onLine
    };
    state.orders.unshift(order);
    save(STORE_ORDERS, state.orders);
    state.cart = {};
    persistCart();
    $("#checkout").reset();
    toast(order.synced ? `Pedido ${order.folio} confirmado` : `Sin conexión: pedido ${order.folio} guardado; se enviará al reconectar`);
    go("orders");
  });

  /* ---------- Pedidos ---------- */
  function orderStatus(o) {
    if (!o.synced) return { label: "Pendiente de envío", cls: "st-wait" };
    const mins = (Date.now() - new Date(o.createdAt)) / 60000;
    if (mins < 2) return { label: "Recibido", cls: "st-new" };
    if (mins < 12) return { label: "En preparación", cls: "st-prep" };
    return { label: "Listo para recoger", cls: "st-ready" };
  }
  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function renderOrders() {
    $("#empty-orders").hidden = state.orders.length > 0;
    $("#orders-list").innerHTML = state.orders.map((o) => {
      const st = orderStatus(o);
      return `
      <article class="card order">
        <div class="row"><b>${o.folio}</b><span class="status ${st.cls}">${st.label}</span></div>
        <small>${new Date(o.createdAt).toLocaleString("es-MX")} · Recoge: ${escapeHtml(o.name)} · Hora: ${o.time}</small>
        <ul>${o.items.map((i) => `<li><span>${i.qty} × ${i.name}</span><span>${money(i.qty * i.price)}</span></li>`).join("")}</ul>
        ${o.notes ? `<small>Notas: ${escapeHtml(o.notes)}</small>` : ""}
        <div class="row total"><span>${o.pay}</span><span>${money(o.total)}</span></div>
      </article>`;
    }).join("");
  }

  /* ---------- Conectividad ---------- */
  function updateNet() {
    const pill = $("#net-status");
    const on = navigator.onLine;
    pill.textContent = on ? "En línea" : "Sin conexión";
    pill.className = "pill " + (on ? "pill-online" : "pill-offline");
    if (on) {
      const pending = state.orders.filter((o) => !o.synced);
      if (pending.length) {
        pending.forEach((o) => { o.synced = true; o.createdAt = new Date().toISOString(); });
        save(STORE_ORDERS, state.orders);
        toast(`${pending.length} pedido(s) pendiente(s) enviado(s)`);
        renderOrders();
      }
    }
  }
  window.addEventListener("online", updateNet);
  window.addEventListener("offline", updateNet);

  /* ---------- Instalación ---------- */
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    $("#btn-install").hidden = false;
  });
  $("#btn-install").addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    $("#btn-install").hidden = true;
  });
  window.addEventListener("appinstalled", () => toast("CafeTech se instaló en tu dispositivo"));

  /* ---------- Service Worker ---------- */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch((err) => console.warn("SW no registrado:", err));
    });
  }

  /* ---------- Arranque ---------- */
  renderCategories();
  renderProducts();
  updateBadge();
  updateNet();
  const initial = location.hash.replace("#", "");
  if (["home", "menu", "cart", "orders"].includes(initial)) go(initial);
  setInterval(() => { if ($("#view-orders").classList.contains("active")) renderOrders(); }, 30000);
})();
