// Busca fotos con licencia libre en Wikimedia Commons y descarga candidatas
// Uso: node tools/buscar-fotos.js <carpeta_destino>
const fs = require("fs");
const path = require("path");

const UA = { "User-Agent": "CafeTechPWA/1.0 (student project)" };
const TERMS = process.env.TERMS ? JSON.parse(process.env.TERMS) : {
  c01: "Caffè Americano", c02: "Espresso cup", c03: "Cappuccino", c04: "Caffè latte",
  c05: "Caffè mocha", c06: "Hot chocolate mug", f01: "Cold brew coffee glass", f02: "Frappuccino",
  f03: "Iced latte", f04: "Lemonade glass", p01: "Concha pan dulce", p02: "Croissant",
  p03: "Blueberry muffin", s01: "Turkey sandwich", s02: "Bagel cream cheese", s03: "Oatmeal raisin cookies",
  hero: "Coffee shop counter barista"
};
const OUT = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });
const strip = (h) => (h || "").replace(/<[^>]+>/g, "").trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const meta = {};
  for (const [id, term] of Object.entries(TERMS)) {
    const api = "https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({
      action: "query", format: "json", generator: "search", gsrnamespace: "6", gsrlimit: "8",
      gsrsearch: `filetype:bitmap ${term}`, prop: "imageinfo", iiprop: "url|extmetadata|size|mime", iiurlwidth: "600"
    });
    const data = await (await fetch(api, { headers: UA })).json();
    const pages = Object.values(data.query?.pages || {}).sort((a, b) => a.index - b.index)
      .filter((p) => p.imageinfo?.[0]?.mime === "image/jpeg" && p.imageinfo[0].width >= 600).slice(0, 4);
    meta[id] = [];
    for (const [i, p] of pages.entries()) {
      const ii = p.imageinfo[0], m = ii.extmetadata || {};
      const file = `${id}-${i}.jpg`;
      const buf = Buffer.from(await (await fetch(ii.thumburl, { headers: UA })).arrayBuffer());
      fs.writeFileSync(path.join(OUT, file), buf);
      meta[id].push({ file, title: p.title, page: ii.descriptionurl, author: strip(m.Artist?.value), license: strip(m.LicenseShortName?.value) });
      await sleep(300);
    }
    console.log(id, term, "→", meta[id].length);
  }
  fs.writeFileSync(path.join(OUT, "candidatas.json"), JSON.stringify(meta, null, 2));
})();
