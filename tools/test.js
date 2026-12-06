// Pruebas automatizadas end-to-end de CafeTech (Puppeteer + Chrome/Edge reales)
// Uso: node tools/test.js [URL]   (sin URL levanta el servidor local)
const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer-core");
const { CHROME, EDGE } = require("./chrome");
const { start } = require("./server");

const OUT = path.join(__dirname, "..", "docs");
const SHOTS = path.join(OUT, "capturas");
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
async function test(id, name, type, expected, fn) {
  const t0 = Date.now();
  try {
    const obtained = await fn();
    results.push({ id, name, type, expected, obtained, status: "Aprobada", ms: Date.now() - t0 });
    console.log(`✔ ${id} ${name} — ${obtained}`);
  } catch (e) {
    results.push({ id, name, type, expected, obtained: e.message, status: "Fallida", ms: Date.now() - t0 });
    console.log(`✘ ${id} ${name} — ${e.message}`);
  }
}
const assert = (c, msg) => { if (!c) throw new Error(msg); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  let server, BASE = process.argv[2];
  if (!BASE) { server = await start(0); BASE = `http://localhost:${server.address().port}/`; }
  console.log("Probando", BASE, "con", CHROME);

  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const client = await page.createCDPSession();
  const consoleErrors = [];
  page.on("pageerror", (e) => consoleErrors.push(e.message));
  page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));

  await client.send("Network.enable");
  // Desconexión real: se emula la red caída y, si el servidor es local, se apaga
  async function setNetwork(offline) {
    await page.setOfflineMode(offline);
    await client.send("Network.overrideNetworkState", { offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    if (server && offline) { const port = server.address().port; server.__port = port; server.closeAllConnections(); await new Promise((r) => server.close(r)); }
    if (server && !offline && !server.listening) { server = await start(server.__port); }
  }

  // Desplaza el elemento al centro de la pantalla (como haría el usuario) y lo pulsa
  const tap = async (sel) => { await page.$eval(sel, (e) => e.scrollIntoView({ block: "center" })); await page.click(sel); };
  const text = (sel) => page.$eval(sel, (e) => e.textContent.trim());
  const count = (sel) => page.$$eval(sel, (els) => els.length);

  await test("PF-01", "Carga inicial de la aplicación", "Funcional", "Título correcto y carga < 3 s", async () => {
    const t0 = Date.now();
    await page.goto(BASE, { waitUntil: "load" });
    const ms = Date.now() - t0;
    const title = await page.title();
    assert(title.includes("CafeTech"), "Título incorrecto: " + title);
    assert(ms < 3000, "Tardó " + ms + " ms");
    return `Título "${title}", cargó en ${ms} ms`;
  });
  await page.screenshot({ path: path.join(SHOTS, "01-inicio.png") });

  await test("PWA-01", "Manifiesto web válido", "PWA", "name, short_name, start_url, display=standalone e íconos 192/512", async () => {
    const { url, errors, data } = await client.send("Page.getAppManifest");
    assert(url && data, "No se encontró el manifest");
    assert(errors.length === 0, "Errores: " + JSON.stringify(errors));
    const m = JSON.parse(data);
    const sizes = m.icons.map((i) => i.sizes);
    assert(m.display === "standalone" && sizes.includes("192x192") && sizes.includes("512x512"), "Campos incompletos");
    return `Manifest sin errores; display=${m.display}; íconos ${sizes.join(", ")}`;
  });

  await test("PWA-02", "Registro del Service Worker", "PWA", "SW registrado y en estado activated", async () => {
    const state = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const sw = reg.active;
      if (sw.state !== "activated") await new Promise((r) => sw.addEventListener("statechange", () => sw.state === "activated" && r()));
      return sw.state;
    });
    assert(state === "activated", "Estado: " + state);
    return "Service Worker en estado " + state;
  });

  await test("PWA-03", "Precarga del App Shell en Cache Storage", "PWA", "28 recursos (app shell + 17 fotos) en la caché cafetech-v1.1.0", async () => {
    await sleep(500);
    const info = await page.evaluate(async () => {
      const keys = await caches.keys();
      const c = await caches.open(keys[0]);
      return { name: keys[0], n: (await c.keys()).length };
    });
    assert(info.n >= 28, "Solo " + info.n + " recursos");
    return `Caché "${info.name}" con ${info.n} recursos`;
  });

  await test("PWA-04", "Criterios de instalabilidad (Chrome)", "PWA", "Sin errores de instalabilidad", async () => {
    const { installabilityErrors } = await client.send("Page.getInstallabilityErrors");
    assert(installabilityErrors.length === 0, JSON.stringify(installabilityErrors));
    return "0 errores: la aplicación es instalable";
  });

  await test("PF-02", "Navegación entre secciones", "Funcional", "Cada pestaña muestra su vista", async () => {
    for (const v of ["menu", "cart", "orders", "home"]) {
      await page.click(`.tab[data-go="${v}"]`);
      const active = await page.$eval(".view.active", (e) => e.id);
      assert(active === "view-" + v, `Pestaña ${v} mostró ${active}`);
    }
    return "Inicio, Menú, Carrito y Pedidos navegan correctamente";
  });

  await page.click('.tab[data-go="menu"]');
  await test("PF-03", "Catálogo completo", "Funcional", "16 productos en la categoría Todos", async () => {
    const n = await count(".product");
    assert(n === 16, n + " productos");
    return n + " productos mostrados";
  });

  // Fuerza la carga de todas las fotos del menú y cuenta las que se decodificaron bien
  const photosOk = () => page.evaluate(async () => {
    const imgs = [...document.querySelectorAll(".product-img")];
    const ok = await Promise.all(imgs.map((i) => { i.loading = "eager"; return i.decode().then(() => i.naturalWidth > 0, () => false); }));
    return ok.filter(Boolean).length;
  });
  await test("PF-13", "Fotografías de los productos", "Funcional", "16 fotos cargadas correctamente", async () => {
    const n = await photosOk();
    assert(n === 16, n + " fotos cargadas");
    return n + " de 16 fotos cargadas";
  });

  await test("PF-04", "Filtro por categoría", "Funcional", "Categoría Fríos muestra 4 productos", async () => {
    await page.click('[data-cat="Fríos"]');
    const n = await count(".product");
    assert(n === 4, n + " productos");
    await page.click('[data-cat="Todos"]');
    return "Fríos → " + n + " productos";
  });

  await test("PF-05", "Búsqueda de productos", "Funcional", "\"latte\" devuelve 3 coincidencias", async () => {
    await page.type("#search", "latte");
    const names = await page.$$eval(".product h3", (els) => els.map((e) => e.textContent));
    assert(names.length === 3, names.join(", "));
    return names.join(", ");
  });

  await test("PF-06", "Búsqueda sin resultados", "Funcional", "Mensaje de \"sin coincidencias\" visible", async () => {
    await page.$eval("#search", (e) => { e.value = ""; });
    await page.type("#search", "pizza");
    const visible = await page.$eval("#empty-menu", (e) => !e.hidden);
    assert(visible, "No se mostró el mensaje");
    await page.$eval("#search", (e) => { e.value = ""; e.dispatchEvent(new Event("input")); });
    return "Se muestra el mensaje de lista vacía";
  });

  await test("PF-07", "Agregar productos al carrito", "Funcional", "Contador del carrito = 3", async () => {
    await page.click('[data-add="c04"]');
    await page.click('[data-add="c04"]');
    await page.click('[data-add="p02"]');
    const badge = await text("#cart-badge");
    assert(badge === "3", "Contador = " + badge);
    return "Contador del carrito = " + badge;
  });
  await page.screenshot({ path: path.join(SHOTS, "02-menu.png") });

  await test("PF-08", "Cálculo de totales e IVA", "Funcional", "2 Latte + 1 Croissant = $132.00 (IVA $18.21)", async () => {
    await page.click('.tab[data-go="cart"]');
    const total = await text("#total"), iva = await text("#iva");
    assert(total === "$132.00" && iva === "$18.21", `total ${total}, IVA ${iva}`);
    return `Total ${total}, IVA ${iva}, subtotal ${await text("#subtotal")}`;
  });

  await test("PF-09", "Modificar cantidades", "Funcional", "Al sumar 1 Croissant el total pasa a $164.00", async () => {
    await page.click('[data-inc="p02"]');
    const total = await text("#total");
    assert(total === "$164.00", total);
    await page.click('[data-dec="p02"]');
    return "Total actualizado a " + total + " y revertido";
  });
  await page.screenshot({ path: path.join(SHOTS, "03-carrito.png") });

  await test("PF-10", "Validación del formulario", "Funcional", "No permite confirmar sin nombre", async () => {
    await tap("#checkout button[type=submit]");
    const err = await text("#form-error");
    assert(err.length > 0, "No hubo mensaje de error");
    return `Mensaje: "${err}"`;
  });

  await test("PF-11", "Confirmar pedido", "Funcional", "Pedido con folio CT-xxxxxx y carrito vacío", async () => {
    await page.type("#f-name", "Luis");
    await page.type("#f-notes", "Leche deslactosada");
    await tap("#checkout button[type=submit]");
    await sleep(300);
    const folio = await page.$eval(".order b", (e) => e.textContent);
    const badgeHidden = await page.$eval("#cart-badge", (e) => e.hidden);
    assert(/^CT-\d{6}$/.test(folio) && badgeHidden, "Folio " + folio);
    return `Pedido ${folio} registrado, estado "${await text(".order .status")}"`;
  });
  await page.screenshot({ path: path.join(SHOTS, "04-pedidos.png") });

  await test("PF-12", "Persistencia de datos (localStorage)", "Funcional", "El pedido sigue tras recargar", async () => {
    await page.reload({ waitUntil: "load" });
    await page.click('.tab[data-go="orders"]');
    const n = await count(".order");
    assert(n === 1, n + " pedidos");
    return n + " pedido conservado después de recargar";
  });

  await test("SEG-01", "Escape de HTML en datos del usuario (XSS)", "Seguridad", "El texto <img onerror> se muestra como texto", async () => {
    await page.click('.tab[data-go="menu"]');
    await page.click('[data-add="s03"]');
    await page.click('.tab[data-go="cart"]');
    await page.type("#f-name", '<img src=x onerror="window.__xss=1">');
    await tap("#checkout button[type=submit]");
    await sleep(300);
    const xss = await page.evaluate(() => window.__xss);
    const imgs = await count(".order img");
    assert(!xss && imgs === 0, "Se ejecutó código inyectado");
    return "No se ejecutó el código; se mostró como texto";
  });

  await test("PWA-05", "Funcionamiento sin conexión", "PWA / Offline", "La app carga desde caché sin red", async () => {
    await setNetwork(true);
    await page.reload({ waitUntil: "load" });
    const n = await page.evaluate(() => document.querySelectorAll(".product").length);
    const pill = await text("#net-status");
    await page.click('.tab[data-go="menu"]');
    const fotos = await photosOk();
    assert(n === 16 && fotos === 16, `Productos: ${n}, fotos: ${fotos}`);
    await page.click('.tab[data-go="home"]');
    return `Sin red: ${n} productos y ${fotos} fotos visibles, indicador "${pill}"`;
  });
  await page.screenshot({ path: path.join(SHOTS, "05-offline.png") });

  await test("PWA-06", "Pedido sin conexión y sincronización", "PWA / Offline", "Queda \"Pendiente de envío\" y se envía al reconectar", async () => {
    await page.click('.tab[data-go="menu"]');
    await page.click('[data-add="c01"]');
    await page.click('.tab[data-go="cart"]');
    await page.type("#f-name", "Ana");
    await tap("#checkout button[type=submit]");
    await sleep(300);
    const before = await text(".order .status");
    await page.screenshot({ path: path.join(SHOTS, "06-pendiente.png") });
    await setNetwork(false);
    await sleep(500);
    const after = await text(".order .status");
    assert(before === "Pendiente de envío" && after === "Recibido", `${before} → ${after}`);
    return `"${before}" → "${after}"`;
  });

  await test("RES-01", "Diseño adaptable (responsive)", "Usabilidad", "Sin desbordamiento horizontal en 360, 768 y 1366 px", async () => {
    const out = [];
    for (const [w, h, name] of [[360, 740, "movil"], [768, 1024, "tablet"], [1366, 768, "escritorio"]]) {
      await page.setViewport({ width: w, height: h });
      await page.click('.tab[data-go="menu"]');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      assert(!overflow, "Desborda en " + w);
      const cols = await page.$eval("#product-list", (e) => getComputedStyle(e).gridTemplateColumns.split(" ").length);
      out.push(`${w}px: ${cols} col.`);
      await page.screenshot({ path: path.join(SHOTS, `07-${name}.png`) });
    }
    return out.join("; ");
  });

  await test("CAL-01", "Consola sin errores de JavaScript", "Calidad", "0 errores durante toda la sesión", async () => {
    const real = consoleErrors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e));
    assert(real.length === 0, real.join(" | "));
    return "0 errores";
  });

  await browser.close();

  // Compatibilidad con Microsoft Edge
  await test("COM-01", "Compatibilidad con Microsoft Edge", "Compatibilidad", "Carga, SW activo e instalable en Edge", async () => {
    const edge = await puppeteer.launch({ executablePath: EDGE, headless: true });
    try {
      const p = await edge.newPage();
      await p.goto(BASE, { waitUntil: "load" });
      const st = await p.evaluate(async () => {
        const sw = (await navigator.serviceWorker.ready).active;
        if (sw.state !== "activated") await new Promise((r) => sw.addEventListener("statechange", () => sw.state === "activated" && r()));
        return sw.state;
      });
      const c = await p.createCDPSession();
      const { installabilityErrors } = await c.send("Page.getInstallabilityErrors");
      const ver = await edge.version();
      assert(st === "activated" && installabilityErrors.length === 0, `${st} ${JSON.stringify(installabilityErrors)}`);
      return `${ver}: SW ${st}, instalable`;
    } finally { await edge.close(); }
  });

  const chromeVer = await (async () => { const b = await puppeteer.launch({ executablePath: CHROME, headless: true }); const v = await b.version(); await b.close(); return v; })();
  if (server) server.close();
  const summary = { url: BASE, date: new Date().toISOString(), browser: chromeVer, total: results.length,
    passed: results.filter((r) => r.status === "Aprobada").length, results };
  fs.writeFileSync(path.join(OUT, "resultados-pruebas.json"), JSON.stringify(summary, null, 2));
  console.log(`\n${summary.passed}/${summary.total} pruebas aprobadas`);
  process.exit(summary.passed === summary.total ? 0 : 1);
})();
