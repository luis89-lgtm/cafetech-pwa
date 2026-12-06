// Servidor estático mínimo para desarrollo y pruebas (http://localhost:PORT)
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "app");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json"
};

function start(port = Number(process.env.PORT) || 8080) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("404"); }
      const headers = { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" };
      if (file.endsWith("sw.js")) headers["Cache-Control"] = "no-cache";
      res.writeHead(200, headers);
      res.end(data);
    });
  });
  return new Promise((r) => server.listen(port, () => r(server)));
}

if (require.main === module) {
  start().then((s) => console.log(`CafeTech en http://localhost:${s.address().port}`));
}
module.exports = { start };
