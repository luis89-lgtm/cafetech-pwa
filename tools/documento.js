// Genera el documento académico del caso de estudio CafeTech (.docx)
// Uso: node tools/documento.js [URL_PUBLICADA] [URL_REPOSITORIO]
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell,
  WidthType, ShadingType, ImageRun, Footer, PageNumber, PageBreak, BorderStyle, ExternalHyperlink, LevelFormat
} = require("docx");

const ROOT = path.join(__dirname, "..");
const DOCS = path.join(ROOT, "docs");
const URL_APP = process.argv[2] || "";
const URL_REPO = process.argv[3] || "";
const tests = JSON.parse(fs.readFileSync(path.join(DOCS, "resultados-pruebas.json"), "utf8"));
const lh = JSON.parse(fs.readFileSync(path.join(DOCS, "resultados-lighthouse.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "app", "manifest.webmanifest"), "utf8"));

const FONT = "Arial";
const COFFEE = "4B2E1E";
const fecha = new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
const chromeVer = tests.browser.replace(/^(Headless)?Chrome\//, "");
const edgeVer = (tests.results.find((r) => r.id === "COM-01")?.obtained.match(/Edg\/[\d.]+/) || ["Edge"])[0].replace("Edg/", "");
const testedLive = !/localhost/.test(tests.url);

/* ---------- Utilidades de formato ---------- */
const run = (text, o = {}) => new TextRun({ text, font: FONT, size: o.size || 24, bold: o.bold, italics: o.italics, color: o.color, highlight: o.highlight });
function p(content, o = {}) {
  const children = typeof content === "string" ? parseInline(content, o) : content;
  return new Paragraph({ children, alignment: o.align || AlignmentType.JUSTIFIED, spacing: { line: 360, after: o.after ?? 160, before: o.before || 0 }, indent: o.indent, keepNext: o.keepNext });
}
// **negrita** dentro del texto
function parseInline(text, o = {}) {
  return text.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((t) =>
    t.startsWith("**") ? run(t.slice(2, -2), { ...o, bold: true }) : run(t, o));
}
const h1 = (t, brk = true) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: t, font: FONT })], pageBreakBefore: brk });
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: t, font: FONT })] });
const h3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text: t, font: FONT })] });
const bullet = (t) => new Paragraph({ numbering: { reference: "vinetas", level: 0 }, children: parseInline(t), spacing: { line: 360, after: 80 }, alignment: AlignmentType.JUSTIFIED });
const numbered = (t, ref = "pasos") => new Paragraph({ numbering: { reference: ref, level: 0 }, children: parseInline(t), spacing: { line: 360, after: 80 }, alignment: AlignmentType.JUSTIFIED });
const pending = (t) => run(t, { bold: true, highlight: "yellow" });
const caption = (t) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [run(t, { italics: true, size: 20, color: "555555" })] });
const link = (url) => new ExternalHyperlink({ link: url, children: [new TextRun({ text: url, font: FONT, size: 24, style: "Hyperlink" })] });

const border = { style: BorderStyle.SINGLE, size: 4, color: "BFA58F" };
const borders = { top: border, bottom: border, left: border, right: border };
function table(headers, rows, widths) {
  const total = 9360;
  const w = widths || headers.map(() => Math.floor(total / headers.length));
  const cell = (text, i, head) => new TableCell({
    borders, width: { size: w[i], type: WidthType.DXA },
    shading: head ? { fill: COFFEE, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: String(text).split("\n").map((line) => new Paragraph({
      children: head ? [run(line, { bold: true, size: 20, color: "FFFFFF" })] : parseInline(line, { size: 20 }),
      spacing: { after: 40 }
    }))
  });
  return new Table({
    width: { size: total, type: WidthType.DXA }, columnWidths: w,
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((h, i) => cell(h, i, true)) }),
      ...rows.map((r) => new TableRow({ children: r.map((c, i) => cell(c, i, false)) }))
    ]
  });
}
const spacer = () => new Paragraph({ children: [], spacing: { after: 120 } });

function image(file, widthPx, cap) {
  const buf = fs.readFileSync(path.join(DOCS, "capturas", file));
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, children: [new ImageRun({ type: "png", data: buf, transformation: { width: widthPx, height: Math.round(widthPx * h / w) } })] }),
    caption(cap)
  ];
}
function imagesRow(items) { // varias capturas en una fila (tabla sin bordes)
  const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const nb = { top: none, bottom: none, left: none, right: none };
  const colW = Math.floor(9360 / items.length);
  return new Table({
    width: { size: 9360, type: WidthType.DXA }, columnWidths: items.map(() => colW),
    rows: [new TableRow({ children: items.map(([file, wpx, cap]) => {
      const buf = fs.readFileSync(path.join(DOCS, "capturas", file));
      const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
      return new TableCell({ borders: nb, width: { size: colW, type: WidthType.DXA }, children: [
        new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: "png", data: buf, transformation: { width: wpx, height: Math.round(wpx * h / w) } })] }),
        caption(cap)
      ] });
    }) })]
  });
}

/* ---------- PORTADA ---------- */
const portada = [
  p([run("[NOMBRE DE LA UNIVERSIDAD]", { bold: true, size: 32, highlight: "yellow" })], { align: AlignmentType.CENTER, after: 120 }),
  p([run("[Facultad / División académica]", { size: 26, highlight: "yellow" })], { align: AlignmentType.CENTER, after: 120 }),
  p([run("[Nombre de la carrera]", { size: 26, highlight: "yellow" })], { align: AlignmentType.CENTER, after: 900 }),
  p([run("Asignatura: ", { bold: true }), run("[Nombre de la materia]", { highlight: "yellow" })], { align: AlignmentType.CENTER, after: 600 }),
  p([run("CASO DE ESTUDIO: CAFETECH", { bold: true, size: 40, color: COFFEE })], { align: AlignmentType.CENTER, after: 200 }),
  p([run("Desarrollo, configuración, pruebas y publicación de una Aplicación Web Progresiva (PWA) para pedidos anticipados en cafetería", { size: 28, italics: true })], { align: AlignmentType.CENTER, after: 1000 }),
  p([run("Presenta: ", { bold: true }), run("Luis Eduardo Sosa Ávila")], { align: AlignmentType.CENTER, after: 120 }),
  p([run("Matrícula: ", { bold: true }), run("[matrícula]", { highlight: "yellow" })], { align: AlignmentType.CENTER, after: 120 }),
  p([run("Grupo: ", { bold: true }), run("[grupo]", { highlight: "yellow" })], { align: AlignmentType.CENTER, after: 120 }),
  p([run("Docente: ", { bold: true }), run("[nombre del docente]", { highlight: "yellow" })], { align: AlignmentType.CENTER, after: 900 }),
  p([run("[Ciudad, Estado]", { highlight: "yellow" }), run(", " + fecha)], { align: AlignmentType.CENTER })
];

/* ---------- INTRODUCCIÓN ---------- */
const introduccion = [
  h1("Introducción", false),
  p("Las Aplicaciones Web Progresivas (PWA, por sus siglas en inglés) son aplicaciones construidas con tecnologías estándar de la web —HTML, CSS y JavaScript— que, gracias a un conjunto de APIs modernas del navegador, ofrecen una experiencia muy similar a la de una aplicación nativa: pueden instalarse en la pantalla de inicio, abrirse a pantalla completa, funcionar sin conexión a Internet y cargarse de forma rápida y confiable. A diferencia de una aplicación nativa, una PWA no necesita publicarse en una tienda de aplicaciones ni desarrollarse por separado para Android, iOS y escritorio: un solo código base, publicado en un servidor con HTTPS, llega a todos los dispositivos que cuenten con un navegador moderno."),
  p("El presente documento expone el desarrollo de **CafeTech**, una PWA diseñada a partir de un caso de estudio: una cafetería universitaria que necesita reducir las filas en horas pico permitiendo que sus clientes consulten el menú, armen su pedido y elijan una hora de recogida desde su teléfono, incluso en zonas del campus con mala señal."),
  p("A lo largo del contenido se justifican las plataformas y herramientas elegidas para el desarrollo, las pruebas y la publicación; se documentan los parámetros de configuración de cada una (manifiesto web, Service Worker, servidor de desarrollo, flujo de despliegue continuo y alojamiento); se presenta el reporte de las pruebas funcionales, de comportamiento PWA, de compatibilidad, de seguridad y de rendimiento realizadas; y finalmente se proporciona el vínculo de la aplicación publicada para su consulta.")
];

/* ---------- ANTECEDENTES ---------- */
const antecedentes = [
  h1("Antecedentes"),
  h2("El caso de estudio: la cafetería CafeTech"),
  p("CafeTech es una cafetería ubicada en la planta baja del edificio de laboratorios de un campus universitario. Ofrece bebidas calientes y frías, panadería y alimentos ligeros, y atiende principalmente a estudiantes, docentes y personal administrativo. Su horario es de lunes a sábado de 7:00 a 20:00 horas."),
  p("De acuerdo con el planteamiento del caso, el negocio presenta las siguientes problemáticas:"),
  bullet("**Filas en horas pico.** Entre las 7:00–9:00 y las 13:00–15:00 se concentra la mayoría de la demanda; los estudiantes, con poco tiempo entre clases, abandonan la fila y se pierden ventas."),
  bullet("**Falta de un canal digital.** El menú y las promociones solo se comunican mediante pizarrones dentro del local, por lo que el cliente no conoce los productos ni precios antes de llegar."),
  bullet("**Conectividad irregular.** Dentro del edificio de laboratorios la señal móvil y el Wi-Fi son inestables, de modo que una página web convencional suele no cargar."),
  bullet("**Presupuesto limitado.** El negocio no puede costear el desarrollo de dos aplicaciones nativas (Android e iOS), la cuota de las tiendas de aplicaciones ni un servidor dedicado."),
  h2("Requerimientos derivados"),
  p("A partir de la problemática se definieron los siguientes requerimientos para la solución:"),
  table(["Clave", "Requerimiento", "Tipo"], [
    ["RF-01", "Consultar el menú completo, filtrarlo por categoría y buscar productos.", "Funcional"],
    ["RF-02", "Agregar productos a un carrito y modificar cantidades, con cálculo de total e IVA.", "Funcional"],
    ["RF-03", "Confirmar un pedido indicando nombre, hora de recogida, forma de pago y notas.", "Funcional"],
    ["RF-04", "Consultar el historial de pedidos con su folio y estado.", "Funcional"],
    ["RNF-01", "Funcionar sin conexión y guardar pedidos para enviarlos al recuperar la red.", "No funcional"],
    ["RNF-02", "Poder instalarse en el dispositivo sin pasar por una tienda de aplicaciones.", "No funcional"],
    ["RNF-03", "Diseño adaptable a teléfono, tableta y computadora.", "No funcional"],
    ["RNF-04", "Publicarse con HTTPS y sin costo de alojamiento.", "No funcional"],
    ["RNF-05", "Cumplir criterios de accesibilidad y buenas prácticas web.", "No funcional"]
  ], [1200, 6360, 1800]),
  spacer(),
  h2("¿Por qué una Aplicación Web Progresiva?"),
  p("El término «Progressive Web App» fue propuesto en 2015 por Alex Russell y Frances Berriman para describir aplicaciones web que aprovechan las capacidades modernas del navegador para ofrecer una experiencia comparable a la nativa. Una PWA se apoya en tres pilares técnicos: (1) se sirve mediante **HTTPS**; (2) declara un **manifiesto web** (Web App Manifest) que describe su nombre, íconos, colores y modo de visualización, lo que permite instalarla; y (3) registra un **Service Worker**, un script que se ejecuta en segundo plano, intercepta las peticiones de red y administra una caché local, lo que hace posible el funcionamiento sin conexión."),
  p("Para el caso de CafeTech, la PWA resulta la opción más adecuada frente a las alternativas:"),
  table(["Criterio", "App nativa (Android + iOS)", "Sitio web tradicional", "PWA (elegida)"], [
    ["Costo de desarrollo", "Alto: dos códigos base", "Bajo", "Bajo: un solo código base"],
    ["Distribución", "Tiendas (cuota anual)", "URL", "URL + instalación directa"],
    ["Funciona sin conexión", "Sí", "No", "Sí (Service Worker)"],
    ["Instalable / ícono en inicio", "Sí", "No", "Sí (manifiesto)"],
    ["Actualizaciones", "Requiere revisión de tienda", "Inmediatas", "Inmediatas"],
    ["Espacio en el dispositivo", "Decenas de MB", "Ninguno", "Menos de 300 KB"]
  ], [2160, 2400, 2200, 2600])
];

/* ---------- CONTENIDO ---------- */
const lhM = lh.runs.mobile, lhD = lh.runs.desktop;
const contenido = [
  h1("Contenido"),
  h2("1. Descripción general de la solución"),
  p("CafeTech es una aplicación de una sola página (SPA) organizada en cuatro secciones accesibles desde una barra de navegación inferior, al estilo de las aplicaciones móviles:"),
  bullet("**Inicio:** presentación, promociones del día e información de horario y ubicación."),
  bullet("**Menú:** catálogo de 16 productos en cuatro categorías (Calientes, Fríos, Panadería y Snacks), con buscador y filtros."),
  bullet("**Carrito:** ajuste de cantidades, desglose de subtotal e IVA (16 %), y formulario para confirmar el pedido con hora de recogida (intervalos de 15 minutos dentro del horario del negocio)."),
  bullet("**Pedidos:** historial con folio (CT-######) y estado del pedido: Pendiente de envío, Recibido, En preparación y Listo para recoger."),
  p("Además, la aplicación muestra un indicador de conectividad (En línea / Sin conexión), ofrece un botón «Instalar app» cuando el navegador lo permite, y si el usuario confirma un pedido sin red, éste se guarda localmente como «Pendiente de envío» y se envía automáticamente al recuperar la conexión."),
  h3("Estructura del proyecto"),
  table(["Ruta", "Descripción"], [
    ["app/index.html", "Estructura de la aplicación (las cuatro vistas y la navegación)."],
    ["app/css/styles.css", "Estilos adaptables (mobile-first), variables de color y modo de movimiento reducido."],
    ["app/js/data.js", "Catálogo de categorías y productos."],
    ["app/js/app.js", "Lógica: navegación, carrito, pedidos, conectividad, instalación y registro del SW."],
    ["app/sw.js", "Service Worker: precaché del App Shell y estrategias de caché."],
    ["app/manifest.webmanifest", "Manifiesto web: identidad, íconos y modo de visualización."],
    ["app/offline.html", "Página de respaldo cuando no hay red ni caché disponible."],
    ["app/icons/", "Íconos SVG y PNG (192, 512, maskable y Apple) y capturas para el manifiesto."],
    ["app/_headers, app/.nojekyll", "Configuración de encabezados HTTP y de GitHub Pages."],
    [".github/workflows/pages.yml", "Flujo de despliegue continuo en GitHub Pages."],
    ["tools/", "Servidor local, generador de íconos, pruebas automatizadas, Lighthouse y este documento."]
  ], [3200, 6160]),
  spacer(),
  ...image("07-escritorio.png", 560, "Figura 1. Vista del menú de CafeTech en una pantalla de escritorio (1366 px)."),

  /* --- Justificación --- */
  h2("2. Justificación de las plataformas y herramientas utilizadas"),
  p("La selección de plataformas y herramientas se hizo bajo cuatro criterios: **costo cero** (restricción del caso), **estándares abiertos** (para no depender de un proveedor), **curva de aprendizaje baja** y **soporte nativo de las capacidades PWA**. La siguiente tabla resume cada elección."),
  table(["Herramienta / plataforma", "Uso en el proyecto", "Justificación"], [
    ["HTML5, CSS3 y JavaScript (ES2020) sin frameworks", "Interfaz y lógica de la aplicación", "Son los estándares que todos los navegadores entienden. Al no usar frameworks (React, Angular) la app pesa menos de 300 KB, no requiere compilación y carga rápido en redes lentas, lo cual es crítico en el edificio con mala señal."],
    ["Web App Manifest", "Instalación de la app", "Estándar del W3C que permite que el navegador ofrezca «Instalar» y abra la app a pantalla completa con su propio ícono y color, sin tienda de aplicaciones (RNF-02)."],
    ["Service Worker + Cache Storage API", "Funcionamiento sin conexión", "Es la única tecnología web que permite interceptar peticiones y responder desde caché; cumple RNF-01 sin código nativo."],
    ["Web Storage (localStorage)", "Carrito e historial de pedidos", "Persistencia local simple y síncrona, suficiente para el volumen de datos de un cliente; sobrevive a recargas y a la falta de red."],
    ["Visual Studio Code", "Editor de código", "Gratuito, multiplataforma, con resaltado, depuración y terminal integrada; es el editor más usado en desarrollo web."],
    ["Node.js 24 LTS y npm", "Servidor local y scripts del proyecto", "Permite levantar un servidor de desarrollo en localhost (contexto seguro donde el Service Worker funciona sin HTTPS) y automatizar íconos, pruebas y documentación."],
    ["Git", "Control de versiones", "Registra el historial de cambios y es requisito para publicar en GitHub."],
    ["GitHub", "Repositorio remoto", "Hospeda el código de forma gratuita y se integra con GitHub Actions y GitHub Pages."],
    ["GitHub Pages + GitHub Actions", "Alojamiento y despliegue continuo", "Alojamiento estático gratuito con **HTTPS automático** (requisito obligatorio de las PWA) y publicación automática en cada cambio a la rama main (RNF-04)."],
    ["Google Chrome " + chromeVer.split(".")[0] + " y DevTools", "Navegador principal de pruebas", "Motor Chromium con soporte completo de PWA; su panel Application permite inspeccionar manifiesto, Service Worker, caché y almacenamiento."],
    ["Microsoft Edge " + edgeVer.split(".")[0], "Pruebas de compatibilidad", "Segundo navegador más usado en Windows; también permite instalar PWA."],
    ["Puppeteer", "Pruebas automatizadas end-to-end", "Controla un navegador real desde código para simular al usuario, cortar la red y consultar el protocolo de DevTools (instalabilidad, manifiesto)."],
    ["Lighthouse " + lh.lighthouse, "Auditoría de calidad", "Herramienta oficial de Google que mide rendimiento, accesibilidad, buenas prácticas y SEO con métricas estandarizadas (Core Web Vitals)."]
  ], [2300, 2160, 4900]),
  spacer(),
  h3("Comparación de plataformas de alojamiento"),
  p("Se evaluaron cuatro servicios de alojamiento con plan gratuito. Se eligió **GitHub Pages** porque integra en un mismo lugar el repositorio, el control de versiones y el despliegue, no requiere tarjeta de crédito y entrega HTTPS por defecto. Netlify queda como alternativa: el proyecto incluye el archivo _headers compatible con ese servicio."),
  table(["Criterio", "GitHub Pages", "Netlify", "Vercel", "Firebase Hosting"], [
    ["Costo", "Gratis", "Gratis (con límites)", "Gratis (uso personal)", "Gratis (con límites)"],
    ["HTTPS automático", "Sí", "Sí", "Sí", "Sí"],
    ["Integrado con el repositorio", "Nativo", "Mediante enlace", "Mediante enlace", "CLI"],
    ["Requiere tarjeta", "No", "No", "No", "No (plan Spark)"],
    ["Encabezados HTTP personalizados", "No", "Sí", "Sí", "Sí"],
    ["Decisión", "**Elegida**", "Alternativa", "Descartada", "Descartada"]
  ], [2160, 1800, 1800, 1800, 1800]),

  /* --- Configuración --- */
  h2("3. Parámetros de configuración de las plataformas y herramientas"),
  h3("3.1 Manifiesto web (manifest.webmanifest)"),
  p("El manifiesto se vincula desde el encabezado del HTML con la etiqueta <link rel=\"manifest\" href=\"manifest.webmanifest\">. Sus parámetros son:"),
  table(["Parámetro", "Valor configurado", "Función"], [
    ["name", manifest.name, "Nombre completo mostrado al instalar y en la pantalla de bienvenida."],
    ["short_name", manifest.short_name, "Nombre corto bajo el ícono de la pantalla de inicio."],
    ["id", manifest.id, "Identificador único de la app instalada."],
    ["start_url", manifest.start_url, "Página que se abre al iniciar la app instalada."],
    ["scope", manifest.scope, "Rutas que pertenecen a la app (rutas relativas para funcionar en un subdirectorio de GitHub Pages)."],
    ["display", manifest.display, "Abre la app en ventana propia, sin barra de direcciones."],
    ["orientation", manifest.orientation, "Orientación preferida en teléfonos."],
    ["background_color", manifest.background_color, "Color de fondo de la pantalla de bienvenida."],
    ["theme_color", manifest.theme_color, "Color de la barra de estado / barra de título."],
    ["lang", manifest.lang, "Idioma del contenido."],
    ["categories", manifest.categories.join(", "), "Categorías para catálogos de aplicaciones."],
    ["icons", "192×192 y 512×512 (any) y 512×512 (maskable), PNG", "Íconos para pantalla de inicio, bienvenida y formas adaptables de Android."],
    ["screenshots", "390×844 (narrow) y 1280×800 (wide)", "Capturas para el diálogo de instalación enriquecido."]
  ], [1900, 3100, 4360]),
  spacer(),
  h3("3.2 Metaetiquetas del documento HTML"),
  table(["Etiqueta", "Valor", "Propósito"], [
    ["meta viewport", "width=device-width, initial-scale=1, viewport-fit=cover", "Diseño adaptable y uso de toda la pantalla en teléfonos con muesca."],
    ["meta theme-color", "#4b2e1e", "Color de la barra del navegador."],
    ["link apple-touch-icon", "icons/apple-touch-icon.png (180×180)", "Ícono al agregar a inicio en iPhone/iPad."],
    ["meta apple-mobile-web-app-capable", "yes", "Modo de pantalla completa en iOS."],
    ["html lang", "es", "Idioma para lectores de pantalla y SEO."],
    ["meta description", "Descripción de la app", "Resultado en buscadores (SEO)."]
  ], [2700, 3200, 3460]),
  spacer(),
  h3("3.3 Service Worker (sw.js)"),
  p("El Service Worker se registra desde app.js con navigator.serviceWorker.register(\"sw.js\") una vez cargada la página. Su configuración es la siguiente:"),
  table(["Parámetro", "Valor", "Descripción"], [
    ["Nombre / versión de caché", "cafetech-v1.0.0", "Al cambiar la versión, el evento activate elimina las cachés antiguas."],
    ["Recursos precargados (App Shell)", "10 archivos", "./, index.html, offline.html, styles.css, data.js, app.js, manifiesto e íconos (SVG, 192, 512)."],
    ["Evento install", "caches.addAll + skipWaiting()", "Descarga el App Shell y activa la nueva versión sin esperar."],
    ["Evento activate", "Borrado de cachés + clients.claim()", "Toma control inmediato de las pestañas abiertas."],
    ["Estrategia para navegación", "Network first", "Intenta la red para tener contenido actualizado; sin red responde desde caché y, en último caso, con offline.html."],
    ["Estrategia para recursos estáticos", "Cache first", "CSS, JS e imágenes se sirven desde la caché para cargar al instante."],
    ["Alcance", "Peticiones GET del mismo origen", "Ignora peticiones de otros dominios y métodos distintos a GET."]
  ], [2700, 2600, 4060]),
  spacer(),
  h3("3.4 Almacenamiento local"),
  table(["Clave en localStorage", "Contenido"], [
    ["cafetech.cart", "Objeto {idProducto: cantidad} con el carrito actual (máximo 20 piezas por producto)."],
    ["cafetech.orders", "Arreglo de pedidos: folio, nombre, hora, pago, notas, productos, total, fecha y bandera synced (enviado o pendiente)."]
  ], [3000, 6360]),
  spacer(),
  h3("3.5 Entorno de desarrollo local"),
  table(["Parámetro", "Valor"], [
    ["Sistema operativo", "Windows 10 (64 bits)"],
    ["Node.js / npm", process.version + " / 11"],
    ["Servidor de desarrollo", "tools/server.js (módulo http de Node), puerto 8080, raíz app/"],
    ["Encabezado del Service Worker", "Cache-Control: no-cache (para detectar nuevas versiones)"],
    ["Tipos MIME", ".webmanifest → application/manifest+json; .js → text/javascript; .svg → image/svg+xml"],
    ["Dependencias de desarrollo", "puppeteer-core 24, lighthouse 12, chrome-launcher 1, docx 9"],
    ["Comandos npm", "npm start (servidor) · npm run icons · npm test · npm run lighthouse · npm run doc"]
  ], [3000, 6360]),
  spacer(),
  h3("3.6 Repositorio en GitHub y GitHub Pages"),
  p("La publicación se configuró con los siguientes pasos y parámetros:"),
  numbered("Crear un repositorio público en GitHub llamado **cafetech-pwa**."),
  numbered(`Subir el proyecto: git remote add origin ${URL_REPO ? URL_REPO + ".git" : "https://github.com/<usuario>/cafetech-pwa.git"} y git push -u origin main.`),
  numbered("En el repositorio: **Settings → Pages → Build and deployment → Source: GitHub Actions**."),
  numbered("Activar **Enforce HTTPS** (activado por defecto en dominios github.io)."),
  numbered("Cada push a main ejecuta el flujo .github/workflows/pages.yml y publica la carpeta app/."),
  table(["Parámetro del flujo (pages.yml)", "Valor"], [
    ["Disparadores (on)", "push a la rama main y ejecución manual (workflow_dispatch)"],
    ["Permisos", "contents: read, pages: write, id-token: write"],
    ["Concurrencia", "grupo pages, cancela despliegues en curso"],
    ["Ejecutor", "ubuntu-latest"],
    ["Acciones", "checkout@v4 → configure-pages@v5 → upload-pages-artifact@v3 (path: app) → deploy-pages@v4"],
    ["Entorno", "github-pages (URL de salida: page_url)"],
    ["Archivo .nojekyll", "Desactiva el procesamiento Jekyll para servir los archivos tal cual"]
  ], [3400, 5960]),
  spacer(),
  h3("3.7 Encabezados HTTP (alternativa Netlify)"),
  p("El archivo app/_headers define, para servicios que lo soportan (Netlify, Cloudflare Pages), los encabezados de seguridad X-Content-Type-Options: nosniff, X-Frame-Options: DENY, Referrer-Policy: strict-origin-when-cross-origin y Permissions-Policy (sin cámara, micrófono ni geolocalización), además de Cache-Control: no-cache para sw.js."),
  h3("3.8 Configuración de las herramientas de prueba"),
  table(["Herramienta", "Parámetros"], [
    ["Puppeteer (Chrome)", "Modo headless; viewport 390×844, isMobile, hasTouch, deviceScaleFactor 2; desconexión mediante setOfflineMode, Network.overrideNetworkState y apagado del servidor local."],
    ["Puppeteer (Edge)", "Modo headless; ejecutable msedge.exe; viewport por defecto."],
    ["Lighthouse móvil", "Perfil predeterminado: Moto G Power emulado, red 4G lenta simulada, CPU 4× más lenta; categorías performance, accessibility, best-practices y seo; idioma es."],
    ["Lighthouse escritorio", "Configuración desktop-config: pantalla 1350×940, sin limitación de CPU, red cableada simulada."]
  ], [2600, 6760]),

  /* --- Pruebas --- */
  h2("4. Reporte de pruebas"),
  h3("4.1 Objetivo y alcance"),
  p("Verificar que CafeTech cumple los requerimientos funcionales (RF-01 a RF-04) y no funcionales (RNF-01 a RNF-05), con énfasis en las capacidades que la definen como PWA: instalación, Service Worker y funcionamiento sin conexión."),
  h3("4.2 Entorno de pruebas"),
  table(["Elemento", "Detalle"], [
    ["Fecha de ejecución", new Date(tests.date).toLocaleString("es-MX")],
    ["URL probada", tests.url + (testedLive ? " (aplicación publicada)" : " (servidor local)")],
    ["Equipo", "PC con Windows 10 Home 64 bits"],
    ["Navegadores", "Google Chrome " + chromeVer + " y Microsoft Edge " + edgeVer],
    ["Herramientas", "Puppeteer 24 (pruebas automatizadas), Lighthouse " + lh.lighthouse + ", Chrome DevTools"],
    ["Tipo de pruebas", "Funcionales, PWA/offline, seguridad, usabilidad (responsive), calidad y compatibilidad"]
  ], [2600, 6760]),
  spacer(),
  h3("4.3 Casos de prueba y resultados"),
  p(`Se automatizaron ${tests.total} casos de prueba que simulan a un usuario real en el navegador. Resultado: **${tests.passed} de ${tests.total} aprobados (${Math.round(tests.passed / tests.total * 100)} %)**.`),
  table(["ID", "Caso de prueba", "Tipo", "Resultado esperado", "Resultado obtenido", "Estado"],
    tests.results.map((r) => [r.id, r.name, r.type, r.expected, r.obtained, r.status]),
    [900, 1700, 1100, 2000, 2700, 960]),
  spacer(),
  h3("4.4 Auditoría Lighthouse"),
  p("Lighthouse evalúa la página con puntuaciones de 0 a 100 (verde ≥ 90, naranja 50–89, rojo < 50)."),
  table(["Categoría", "Móvil", "Escritorio"], [
    ["Rendimiento", lhM.scores.performance, lhD.scores.performance],
    ["Accesibilidad", lhM.scores.accessibility, lhD.scores.accessibility],
    ["Buenas prácticas", lhM.scores["best-practices"], lhD.scores["best-practices"]],
    ["SEO", lhM.scores.seo, lhD.scores.seo]
  ].map((r) => r.map(String)), [3360, 3000, 3000]),
  spacer(),
  table(["Métrica (Core Web Vitals)", "Móvil", "Escritorio"], [
    ["First Contentful Paint (FCP)", lhM.metrics["first-contentful-paint"], lhD.metrics["first-contentful-paint"]],
    ["Largest Contentful Paint (LCP)", lhM.metrics["largest-contentful-paint"], lhD.metrics["largest-contentful-paint"]],
    ["Total Blocking Time (TBT)", lhM.metrics["total-blocking-time"], lhD.metrics["total-blocking-time"]],
    ["Cumulative Layout Shift (CLS)", lhM.metrics["cumulative-layout-shift"], lhD.metrics["cumulative-layout-shift"]],
    ["Speed Index", lhM.metrics["speed-index"], lhD.metrics["speed-index"]]
  ], [3360, 3000, 3000]),
  spacer(),
  p(`Nota: a partir de la versión 12, Lighthouse retiró la categoría «PWA»; por ello la instalabilidad se verificó directamente con el protocolo de Chrome DevTools (casos PWA-01 a PWA-04), que es el mismo mecanismo que usa el navegador para decidir si ofrece la instalación. ${lhM.scores.performance < 90 ? `La puntuación de rendimiento móvil (${lhM.scores.performance}) se ve afectada principalmente por el Total Blocking Time medido bajo la simulación de CPU 4× más lenta en el equipo de pruebas; en escritorio el rendimiento obtuvo ${lhD.scores.performance}.` : ""}`),
  h3("4.5 Evidencias"),
  imagesRow([["01-inicio.png", 170, "Figura 2. Inicio."], ["02-menu.png", 170, "Figura 3. Menú y carrito con 3 productos."], ["03-carrito.png", 170, "Figura 4. Carrito con IVA."]]),
  imagesRow([["04-pedidos.png", 170, "Figura 5. Pedido confirmado."], ["05-offline.png", 170, "Figura 6. App cargada sin conexión."], ["06-pendiente.png", 170, "Figura 7. Pedido pendiente de envío."]]),
  h3("4.6 Defectos encontrados y corregidos"),
  p("Durante el ciclo de pruebas se detectaron y corrigieron los siguientes defectos antes de la versión final:"),
  table(["Defecto", "Causa", "Corrección"], [
    ["El botón «Confirmar pedido» quedaba parcialmente oculto por la barra de navegación inferior fija.", "La barra fija cubría la parte inferior de la pantalla y el desplazamiento automático no la tomaba en cuenta.", "Se agregaron scroll-padding-top y scroll-padding-bottom al elemento html."],
    ["Algunos productos (Cold brew, Latte helado) mostraban un cuadro vacío en lugar del ícono.", "Los emojis de cubo de hielo y de té de burbujas no existen en la fuente de emojis de Windows 10.", "Se sustituyeron por emojis compatibles con todas las plataformas."],
    ["El botón «Instalar app» se partía en dos líneas en teléfonos.", "Ancho insuficiente en la barra superior.", "white-space: nowrap y ocultar el lema en pantallas menores a 420 px."],
    ["El historial mostraba «a las Mañana 07:15».", "Redacción fija que no consideraba pedidos para el día siguiente.", "Se cambió el formato a «Hora: Mañana 07:15»."]
  ], [3200, 3080, 3080]),
  spacer(),

  /* --- URL --- */
  h2("5. Vínculo (URL) de la aplicación publicada"),
  p("La aplicación se encuentra publicada y disponible para su consulta e instalación en:"),
  URL_APP
    ? new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [link(URL_APP)] })
    : p([pending("[PENDIENTE: pegar aquí la URL publicada, p. ej. https://<usuario>.github.io/cafetech-pwa/]")], { align: AlignmentType.CENTER }),
  p("Repositorio con el código fuente:"),
  URL_REPO
    ? new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [link(URL_REPO)] })
    : p([pending("[PENDIENTE: https://github.com/<usuario>/cafetech-pwa]")], { align: AlignmentType.CENTER }),
  h3("Instrucciones para instalarla"),
  bullet("**Android (Chrome):** abrir la URL → menú ⋮ → «Instalar aplicación» (o tocar el botón «Instalar app» de la barra superior)."),
  bullet("**iPhone (Safari):** abrir la URL → botón Compartir → «Agregar a pantalla de inicio»."),
  bullet("**Windows / macOS (Chrome o Edge):** abrir la URL → ícono de instalar en la barra de direcciones."),
  p("Para comprobar el modo sin conexión: abrir la app una vez con Internet, activar el modo avión y volver a abrirla; el menú y los pedidos siguen disponibles.")
];

/* ---------- CONCLUSIÓN ---------- */
const conclusion = [
  h1("Conclusión"),
  p("El desarrollo de CafeTech demostró que una Aplicación Web Progresiva es una respuesta eficaz y económica para un negocio pequeño como el del caso de estudio. Con un único código base escrito en HTML, CSS y JavaScript estándar se obtuvo una aplicación que se instala en teléfonos y computadoras sin pasar por una tienda, abre a pantalla completa con su propio ícono y, sobre todo, sigue funcionando en el edificio de laboratorios donde la conectividad es irregular: el menú se consulta desde la caché y los pedidos hechos sin red se guardan y se envían automáticamente al reconectar."),
  p("La elección de herramientas gratuitas y abiertas —Visual Studio Code, Node.js, Git, GitHub, GitHub Pages y GitHub Actions— permitió cumplir con la restricción de presupuesto y, a la vez, obtener HTTPS y despliegue continuo, ambos indispensables para una PWA. Documentar los parámetros de configuración del manifiesto, del Service Worker y del flujo de publicación hace que el proyecto sea reproducible y fácil de mantener: para publicar una nueva versión basta con cambiar el número de caché y hacer push a la rama principal."),
  p(`Las pruebas confirmaron el cumplimiento de los requerimientos: ${tests.passed} de ${tests.total} casos automatizados aprobados en Chrome y Edge, cero errores de instalabilidad, accesibilidad, buenas prácticas y SEO con 100 puntos en Lighthouse, y rendimiento de ${lhD.scores.performance} en escritorio y ${lhM.scores.performance} en móvil. El proceso de pruebas también aportó valor por sí mismo, pues permitió encontrar y corregir defectos de usabilidad y compatibilidad que no eran evidentes durante el desarrollo.`),
  p("Como trabajo futuro se propone conectar la aplicación a un servicio en la nube (por ejemplo, Firebase o una API propia) para que los pedidos lleguen a una pantalla en la barra de la cafetería, agregar notificaciones push para avisar cuando el pedido esté listo e integrar pagos en línea."),
  h1("Referencias"),
  ...[
    "Google Chrome Developers. (2024). Lighthouse overview. https://developer.chrome.com/docs/lighthouse/overview",
    "GitHub. (2025). Using custom workflows with GitHub Pages. GitHub Docs. https://docs.github.com/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages",
    "Mozilla Developer Network. (2025). Progressive web apps. MDN Web Docs. https://developer.mozilla.org/es/docs/Web/Progressive_web_apps",
    "Mozilla Developer Network. (2025). Service Worker API. MDN Web Docs. https://developer.mozilla.org/es/docs/Web/API/Service_Worker_API",
    "Russell, A. (2015, 15 de junio). Progressive Web Apps: Escaping tabs without losing our soul. Infrequently Noted. https://infrequently.org/2015/06/progressive-apps-escaping-tabs-without-losing-our-soul/",
    "W3C. (2025). Web Application Manifest. World Wide Web Consortium. https://www.w3.org/TR/appmanifest/",
    "web.dev. (2024). Learn PWA. Google. https://web.dev/learn/pwa"
  ].map((r) => new Paragraph({ children: [run(r)], indent: { left: 720, hanging: 720 }, spacing: { line: 360, after: 120 } }))
];

/* ---------- Documento ---------- */
const doc = new Document({
  creator: "Luis Eduardo Sosa Ávila",
  title: "Caso de estudio CafeTech - Aplicación Web Progresiva",
  styles: {
    default: { document: { run: { font: FONT, size: 24 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 32, bold: true, font: FONT, color: COFFEE }, paragraph: { spacing: { before: 0, after: 240 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 28, bold: true, font: FONT, color: COFFEE }, paragraph: { spacing: { before: 320, after: 160 }, outlineLevel: 1, keepNext: true } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 24, bold: true, font: FONT, color: "6B4330" }, paragraph: { spacing: { before: 240, after: 120 }, outlineLevel: 2, keepNext: true } }
    ]
  },
  numbering: { config: [
    { reference: "vinetas", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    { reference: "pasos", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] }
  ] },
  sections: [
    { properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
      children: portada },
    { properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }, pageNumbers: { start: 1 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [run("CafeTech · Caso de estudio PWA — ", { size: 18, color: "777777" }), new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 18, color: "777777" })] })] }) },
      children: [...introduccion, ...antecedentes, ...contenido, ...conclusion] }
  ]
});

Packer.toBuffer(doc).then((buf) => {
  let out = path.join(DOCS, "CafeTech_Caso_de_Estudio_PWA.docx");
  try { fs.writeFileSync(out, buf); }
  catch (e) { // abierto en Word: se guarda con otro nombre
    if (e.code !== "EBUSY") throw e;
    out = path.join(DOCS, "CafeTech_Caso_de_Estudio_PWA_FINAL.docx");
    fs.writeFileSync(out, buf);
  }
  console.log("Documento generado:", out, URL_APP ? "(con URL)" : "(URL pendiente)");
});
