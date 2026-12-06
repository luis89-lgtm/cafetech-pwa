// Genera los íconos PNG del manifest a partir de icon.svg, y las capturas de pantalla
const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer-core");
const { CHROME } = require("./chrome");
const { start } = require("./server");

const ICONS = path.join(__dirname, "..", "app", "icons");
const svg = fs.readFileSync(path.join(ICONS, "icon.svg"), "utf8");

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage();

  async function render(size, file, { maskable = false } = {}) {
    await page.setViewport({ width: size, height: size });
    const inner = maskable
      ? `<div style="width:100%;height:100%;background:#4b2e1e;display:grid;place-items:center"><div style="width:72%;height:72%">${svg.replace("<svg", '<svg width="100%" height="100%"')}</div></div>`
      : svg.replace("<svg", '<svg width="100%" height="100%"');
    await page.setContent(`<html><body style="margin:0;width:${size}px;height:${size}px;background:transparent">${inner}</body></html>`);
    await page.screenshot({ path: path.join(ICONS, file), omitBackground: !maskable });
    console.log("✔", file);
  }
  await render(192, "icon-192.png");
  await render(512, "icon-512.png");
  await render(512, "maskable-512.png", { maskable: true });
  await render(180, "apple-touch-icon.png", { maskable: true });

  // Capturas para el manifest
  const server = await start(0);
  const url = `http://localhost:${server.address().port}/`;
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(url + "#menu", { waitUntil: "networkidle0" });
  await page.screenshot({ path: path.join(ICONS, "screenshot-mobile.png") });
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(url + "#home", { waitUntil: "networkidle0" });
  await page.reload({ waitUntil: "networkidle0" });
  await page.screenshot({ path: path.join(ICONS, "screenshot-wide.png") });
  console.log("✔ capturas");

  await browser.close();
  server.close();
})();
