# CafeTech PWA

Aplicación Web Progresiva para la cafetería CafeTech (caso de estudio universitario):
menú, carrito, pedidos con hora de recogida, funcionamiento sin conexión e instalación.

## Estructura
- `app/` — la aplicación que se publica (HTML, CSS, JS, Service Worker, manifiesto, íconos)
- `tools/` — servidor local, íconos, pruebas (Puppeteer), Lighthouse y generador del documento
- `docs/` — documento Word, resultados de pruebas, reportes Lighthouse y capturas
- `.github/workflows/pages.yml` — publicación automática en GitHub Pages

## Comandos
```
npm install
npm start                      # http://localhost:8080
npm test                       # 23 pruebas end-to-end (local)
node tools/test.js URL         # pruebas contra la app publicada
node tools/lighthouse.js URL   # auditoría Lighthouse
python tools/documento.py PLANTILLA.docx SALIDA.docx URL_APP URL_REPO   # reporte sobre la portada del docente (requiere python-docx)
```
