# Genera el reporte del caso de estudio CafeTech sobre la plantilla (portada) del docente.
# Uso: python tools/documento.py PLANTILLA.docx SALIDA.docx URL_APP URL_REPO
# Requiere: python-docx  (pip install python-docx)
import json
import sys
from datetime import datetime
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
PLANTILLA, SALIDA, URL_APP, URL_REPO = sys.argv[1:5]
ACTIVIDAD = "Caso de Estudio: PWA CafeTech"

tests = json.loads((DOCS / "resultados-pruebas.json").read_text(encoding="utf8"))
lh = json.loads((DOCS / "resultados-lighthouse.json").read_text(encoding="utf8"))
manifest = json.loads((ROOT / "app" / "manifest.webmanifest").read_text(encoding="utf8"))
creditos = json.loads((ROOT / "app" / "img" / "creditos.json").read_text(encoding="utf8"))

FONT = "Tahoma"
chrome_ver = tests["browser"].split("/")[-1]
edge_ver = next(r["obtained"] for r in tests["results"] if r["id"] == "COM-01").split(":")[0].replace("Edg/", "")
fecha_pruebas = datetime.fromisoformat(tests["date"].replace("Z", "+00:00")).astimezone()
M, D = lh["runs"]["mobile"], lh["runs"]["desktop"]

doc = Document(PLANTILLA)

# ---------- Portada: solo se cambia el nombre de la actividad ----------
pars = doc.paragraphs
for i, p in enumerate(pars):
    if p.text.strip() == "Nombre de la Actividad":
        destino = pars[i + 1]
        destino.runs[0].text = ACTIVIDAD
        for r in destino.runs[1:]:
            r.text = ""
        break

# ---------- Nueva sección con márgenes normales para el reporte ----------
sec = doc.add_section(WD_SECTION.NEW_PAGE)
sec.top_margin = sec.bottom_margin = Cm(2.5)
sec.left_margin = sec.right_margin = Cm(2.5)
sec.footer.is_linked_to_previous = False
fp = sec.footer.paragraphs[0]
fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
fld = OxmlElement("w:fldSimple")
fld.set(qn("w:instr"), "PAGE")
r = OxmlElement("w:r")
t = OxmlElement("w:t")
t.text = "1"
r.append(t)
fld.append(r)
fp._p.append(fld)
pg = sec._sectPr.find(qn("w:pgNumType"))
if pg is None:
    pg = OxmlElement("w:pgNumType")
    sec._sectPr.append(pg)
pg.set(qn("w:start"), "1")
ANCHO = Cm(16.6)


def fmt_run(run, size=11, bold=False, italic=False, color=None):
    run.font.name = FONT
    run.font.size = Pt(size)
    run.bold = bold
    run.italic = italic
    run._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
    if color:
        run.font.color.rgb = RGBColor.from_string(color)


def texto(p, s, size=11, italic=False):
    # **negrita** dentro del texto
    partes = s.split("**")
    for k, parte in enumerate(partes):
        if parte:
            fmt_run(p.add_run(parte), size=size, bold=(k % 2 == 1), italic=italic)


def parrafo(s, align=WD_ALIGN_PARAGRAPH.JUSTIFY, after=8, size=11, italic=False):
    p = doc.add_paragraph(style="Normal")
    p.alignment = align
    pf = p.paragraph_format
    pf.line_spacing = 1.5
    pf.space_after = Pt(after)
    pf.left_indent = pf.right_indent = pf.first_line_indent = Cm(0)
    texto(p, s, size=size, italic=italic)
    return p


def titulo(s, nivel=1, salto=False):
    p = doc.add_paragraph(style="Heading 1" if nivel == 1 else "Heading 2")
    if salto:
        p.paragraph_format.page_break_before = True
    pf = p.paragraph_format
    pf.left_indent = pf.right_indent = pf.first_line_indent = Cm(0)
    pf.space_before = Pt(0 if nivel == 1 else 12)
    pf.space_after = Pt(10 if nivel == 1 else 6)
    pf.keep_with_next = True
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER if nivel == 1 else WD_ALIGN_PARAGRAPH.LEFT
    fmt_run(p.add_run(s), size={1: 14, 2: 12, 3: 11}[nivel], bold=True)
    return p


def lista(items, numerada=False):
    for k, s in enumerate(items, 1):
        p = doc.add_paragraph(style="List Paragraph")
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        pf = p.paragraph_format
        pf.left_indent = Cm(1)
        pf.first_line_indent = Cm(-0.5)
        pf.line_spacing = 1.5
        pf.space_after = Pt(2)
        texto(p, (f"{k}.\t" if numerada else "•\t") + s)
        pf.tab_stops.add_tab_stop(Cm(1))
    doc.paragraphs[-1].paragraph_format.space_after = Pt(8)


def bordes(tabla):
    tblPr = tabla._tbl.tblPr
    b = OxmlElement("w:tblBorders")
    for lado in ("top", "left", "bottom", "right", "insideH", "insideV"):
        e = OxmlElement(f"w:{lado}")
        e.set(qn("w:val"), "single")
        e.set(qn("w:sz"), "4")
        e.set(qn("w:color"), "808080")
        b.append(e)
    tblPr.append(b)


def sombrear(celda, color="D9D9D9"):
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), color)
    celda._tc.get_or_add_tcPr().append(shd)


def tabla(encabezados, filas, anchos_cm, titulo_tabla=None):
    if titulo_tabla:
        p = parrafo(titulo_tabla, align=WD_ALIGN_PARAGRAPH.LEFT, after=4, size=10)
        p.paragraph_format.keep_with_next = True
        p.runs[0].bold = True
    t = doc.add_table(rows=1, cols=len(encabezados))
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    bordes(t)
    for fila_idx, valores in enumerate([encabezados] + filas):
        row = t.rows[0] if fila_idx == 0 else t.add_row()
        for c, v in enumerate(valores):
            cell = row.cells[c]
            cell.width = Cm(anchos_cm[c])
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(1)
            p.paragraph_format.left_indent = p.paragraph_format.first_line_indent = Cm(0)
            texto(p, str(v), size=9)
            if fila_idx == 0:
                for r in p.runs:
                    r.bold = True
                sombrear(cell)
    # repetir encabezado en cada página
    trPr = t.rows[0]._tr.get_or_add_trPr()
    h = OxmlElement("w:tblHeader")
    h.set(qn("w:val"), "true")
    trPr.append(h)
    doc.add_paragraph().paragraph_format.space_after = Pt(4)
    return t


fig_n = [0]


def figura(archivo, ancho_cm, pie):
    fig_n[0] += 1
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(str(DOCS / "capturas" / archivo), width=Cm(ancho_cm))
    parrafo(f"Figura {fig_n[0]}. {pie}", align=WD_ALIGN_PARAGRAPH.CENTER, size=9, italic=True)


def figuras_fila(items):
    t = doc.add_table(rows=2, cols=len(items))
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for c, (archivo, pie) in enumerate(items):
        fig_n[0] += 1
        p = t.cell(0, c).paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.add_run().add_picture(str(DOCS / "capturas" / archivo), width=Cm(4.6))
        q = t.cell(1, c).paragraphs[0]
        q.alignment = WD_ALIGN_PARAGRAPH.CENTER
        texto(q, f"Figura {fig_n[0]}. {pie}", size=9, italic=True)
    doc.add_paragraph()


def enlace(url):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    rid = p.part.relate_to(url, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink", is_external=True)
    h = OxmlElement("w:hyperlink")
    h.set(qn("r:id"), rid)
    r = OxmlElement("w:r")
    rpr = OxmlElement("w:rPr")
    for tag, val in (("w:rFonts", FONT), ("w:color", "0563C1"), ("w:u", "single"), ("w:sz", "24")):
        e = OxmlElement(tag)
        if tag == "w:rFonts":
            e.set(qn("w:ascii"), val)
            e.set(qn("w:hAnsi"), val)
        else:
            e.set(qn("w:val"), val)
        rpr.append(e)
    r.append(rpr)
    t = OxmlElement("w:t")
    t.text = url
    r.append(t)
    h.append(r)
    p._p.append(h)


# ======================= INTRODUCCIÓN =======================
titulo("Introducción")
parrafo("Una Aplicación Web Progresiva (PWA, Progressive Web App) es una aplicación hecha con tecnologías web estándar (HTML, CSS y JavaScript) que, gracias a algunas funciones de los navegadores modernos, se comporta de forma parecida a una aplicación nativa: se puede instalar en la pantalla de inicio, se abre en su propia ventana, funciona sin conexión a Internet y carga rápido. A diferencia de una aplicación nativa, no se publica en una tienda de aplicaciones ni se programa por separado para Android, iOS y computadora; basta con un solo código publicado en un servidor con HTTPS.")
parrafo("En este documento se presenta el desarrollo de **CafeTech**, una PWA elaborada a partir de un caso de estudio: una cafetería dentro de un campus universitario que necesita reducir las filas en las horas de mayor demanda. La aplicación permite consultar el menú, armar un pedido, elegir la hora de recogida y consultar el estado del pedido desde el celular, incluso en zonas del edificio donde la señal es mala.")
parrafo("El contenido incluye la justificación de las plataformas y herramientas utilizadas, los parámetros de configuración de cada una, el reporte de las pruebas realizadas y el vínculo de la aplicación publicada.")

# ======================= ANTECEDENTES =======================
titulo("Antecedentes", salto=True)
titulo("Caso de estudio: cafetería CafeTech", 2)
parrafo("CafeTech es una cafetería ubicada en la planta baja del edificio de laboratorios de una universidad. Vende bebidas calientes y frías, pan dulce y alimentos ligeros, y sus clientes son principalmente estudiantes, docentes y personal administrativo. Atiende de lunes a sábado de 7:00 a 20:00 horas.")
parrafo("En el planteamiento del caso se identificaron los siguientes problemas:")
lista([
    "**Filas en horas pico.** Entre las 7:00 y las 9:00 y entre las 13:00 y las 15:00 se concentra la mayor parte de la demanda. Muchos estudiantes tienen poco tiempo entre clases, abandonan la fila y la cafetería pierde ventas.",
    "**No existe un canal digital.** El menú y las promociones solo se muestran en pizarrones dentro del local, por lo que el cliente no conoce los productos ni los precios antes de llegar.",
    "**Conectividad irregular.** Dentro del edificio la señal de datos y el Wi-Fi son inestables, por lo que una página web normal muchas veces no carga.",
    "**Presupuesto limitado.** El negocio no puede pagar el desarrollo de dos aplicaciones nativas (Android e iOS), la cuota de las tiendas de aplicaciones ni un servidor dedicado.",
])
titulo("Requerimientos", 2)
parrafo("A partir de estos problemas se definieron los requerimientos de la solución:")
tabla(["Clave", "Requerimiento", "Tipo"], [
    ["RF-01", "Consultar el menú, filtrarlo por categoría y buscar productos.", "Funcional"],
    ["RF-02", "Agregar productos a un carrito, cambiar cantidades y calcular total e IVA.", "Funcional"],
    ["RF-03", "Confirmar el pedido con nombre, hora de recogida, forma de pago y notas.", "Funcional"],
    ["RF-04", "Consultar el historial de pedidos con su folio y estado.", "Funcional"],
    ["RNF-01", "Funcionar sin conexión y guardar los pedidos para enviarlos al recuperar la red.", "No funcional"],
    ["RNF-02", "Poder instalarse en el dispositivo sin usar una tienda de aplicaciones.", "No funcional"],
    ["RNF-03", "Adaptarse a celular, tableta y computadora.", "No funcional"],
    ["RNF-04", "Publicarse con HTTPS y sin costo de alojamiento.", "No funcional"],
    ["RNF-05", "Cumplir criterios de accesibilidad y buenas prácticas web.", "No funcional"],
], [2, 11.4, 3.2], "Tabla 1. Requerimientos de CafeTech")
titulo("Aplicaciones Web Progresivas", 2)
parrafo("El término Progressive Web App fue propuesto en 2015 por Alex Russell y Frances Berriman. Una PWA se basa en tres elementos: se sirve por **HTTPS**; tiene un **manifiesto web** (Web App Manifest), un archivo JSON que indica el nombre, los íconos, los colores y el modo de visualización de la aplicación, lo que permite instalarla; y registra un **Service Worker**, un script que el navegador ejecuta en segundo plano, que intercepta las peticiones de red y administra una caché local para que la aplicación funcione sin conexión.")
parrafo("Para el caso de CafeTech se compararon tres alternativas:")
tabla(["Criterio", "App nativa", "Sitio web tradicional", "PWA (elegida)"], [
    ["Costo de desarrollo", "Alto (dos códigos)", "Bajo", "Bajo (un solo código)"],
    ["Distribución", "Tiendas con cuota", "URL", "URL e instalación directa"],
    ["Funciona sin conexión", "Sí", "No", "Sí (Service Worker)"],
    ["Ícono en pantalla de inicio", "Sí", "No", "Sí (manifiesto)"],
    ["Actualizaciones", "Revisión de la tienda", "Inmediatas", "Inmediatas"],
    ["Espacio en el dispositivo", "Decenas de MB", "Ninguno", "Menos de 1 MB"],
], [4, 4, 4, 4.6], "Tabla 2. Comparación de alternativas")

# ======================= CONTENIDO =======================
titulo("Contenido", salto=True)
titulo("1. Descripción de la solución", 2)
parrafo("CafeTech es una aplicación de una sola página organizada en cuatro secciones a las que se accede desde una barra de navegación inferior:")
lista([
    "**Inicio:** presentación, promociones del día, horario y ubicación.",
    "**Menú:** 16 productos con fotografía, divididos en cuatro categorías (Calientes, Fríos, Panadería y Snacks), con buscador y filtros.",
    "**Carrito:** cambio de cantidades, desglose de subtotal e IVA (16 %) y formulario para confirmar el pedido. Las horas de recogida se ofrecen cada 15 minutos dentro del horario de la cafetería.",
    "**Pedidos:** historial con folio (CT-######) y estado del pedido: Pendiente de envío, Recibido, En preparación o Listo para recoger.",
])
parrafo("La aplicación también muestra un indicador de conexión (En línea / Sin conexión) y un botón «Instalar app» cuando el navegador lo permite. Si el usuario confirma un pedido sin conexión, el pedido se guarda en el dispositivo como «Pendiente de envío» y se envía automáticamente al recuperar la red.")
tabla(["Ruta", "Descripción"], [
    ["app/index.html", "Estructura de la aplicación (cuatro vistas y navegación)."],
    ["app/css/styles.css", "Estilos adaptables (primero para celular)."],
    ["app/js/data.js", "Catálogo de categorías y productos."],
    ["app/js/app.js", "Navegación, carrito, pedidos, conexión, instalación y registro del Service Worker."],
    ["app/sw.js", "Service Worker: precarga y estrategias de caché."],
    ["app/manifest.webmanifest", "Manifiesto web."],
    ["app/offline.html", "Página de respaldo cuando no hay red ni caché."],
    ["app/img/", "Fotografías de los productos (Wikimedia Commons) y sus créditos."],
    ["app/icons/", "Íconos PNG y SVG de la aplicación y capturas para el manifiesto."],
    [".github/workflows/pages.yml", "Flujo de publicación automática en GitHub Pages."],
    ["tools/", "Servidor local, pruebas automatizadas, auditoría Lighthouse y utilidades."],
], [5.5, 11.1], "Tabla 3. Estructura del proyecto")
figura("07-escritorio.png", 15, "Menú de CafeTech en una pantalla de computadora.")

# --- Justificación ---
titulo("2. Justificación de las plataformas y herramientas utilizadas", 2)
parrafo("Las herramientas se eligieron con cuatro criterios: que no tuvieran costo (restricción del caso), que se basaran en estándares abiertos, que fueran fáciles de aprender y que soportaran las funciones de una PWA.")
tabla(["Herramienta", "Uso", "Justificación"], [
    ["HTML5, CSS3 y JavaScript sin frameworks", "Interfaz y lógica", "Son estándares que entienden todos los navegadores. Sin frameworks la aplicación pesa menos de 1 MB con fotos incluidas, no necesita compilarse y carga rápido en redes lentas."],
    ["Web App Manifest", "Instalación", "Estándar del W3C que permite que el navegador ofrezca instalar la aplicación con su ícono y su propia ventana, sin tienda de aplicaciones."],
    ["Service Worker y Cache Storage", "Funcionamiento sin conexión", "Es la tecnología web que permite responder peticiones desde una caché local; cubre el requerimiento RNF-01 sin código nativo."],
    ["localStorage", "Carrito y pedidos", "Almacenamiento local sencillo; los datos se conservan al recargar y sin conexión."],
    ["Visual Studio Code", "Editor de código", "Gratuito, con terminal integrada, depurador y extensiones para desarrollo web."],
    ["Node.js 24 y npm", "Servidor local y scripts", "Permite levantar un servidor en localhost, donde el Service Worker funciona sin HTTPS, y automatizar pruebas."],
    ["Git y GitHub", "Control de versiones y repositorio", "Registran el historial de cambios y alojan el código gratis; se integran con GitHub Pages."],
    ["GitHub Pages y GitHub Actions", "Publicación", "Alojamiento estático gratuito con HTTPS automático (obligatorio para una PWA) y publicación automática en cada cambio a la rama main."],
    ["Wikimedia Commons", "Fotografías", "Banco de imágenes con licencias libres (CC0, CC BY, CC BY-SA y dominio público) que permiten su uso citando al autor."],
    [f"Google Chrome {chrome_ver.split('.')[0]} y DevTools", "Pruebas", "Soporte completo de PWA; el panel Application permite revisar el manifiesto, el Service Worker y la caché."],
    [f"Microsoft Edge {edge_ver.split('.')[0]}", "Compatibilidad", "Segundo navegador más usado en Windows; también permite instalar PWA."],
    ["Puppeteer", "Pruebas automatizadas", "Controla un navegador real desde código para simular al usuario y cortar la conexión."],
    [f"Lighthouse {lh['lighthouse']}", "Auditoría", "Herramienta de Google que mide rendimiento, accesibilidad, buenas prácticas y SEO."],
], [4.2, 3.4, 9], "Tabla 4. Justificación de herramientas")
parrafo("Para el alojamiento se compararon cuatro servicios gratuitos. Se eligió **GitHub Pages** porque reúne en un mismo lugar el código, el historial y la publicación, no pide tarjeta de crédito e incluye HTTPS.")
tabla(["Criterio", "GitHub Pages", "Netlify", "Vercel", "Firebase Hosting"], [
    ["Costo", "Gratis", "Gratis con límites", "Gratis (uso personal)", "Gratis con límites"],
    ["HTTPS automático", "Sí", "Sí", "Sí", "Sí"],
    ["Integración con el repositorio", "Nativa", "Por enlace", "Por enlace", "Por CLI"],
    ["Pide tarjeta", "No", "No", "No", "No"],
    ["Decisión", "**Elegida**", "Alternativa", "Descartada", "Descartada"],
], [4.2, 3.1, 3.1, 3.1, 3.1], "Tabla 5. Comparación de servicios de alojamiento")

# --- Configuración ---
titulo("3. Parámetros de configuración", 2)
parrafo("**3.1 Manifiesto web.** Se vincula en el encabezado del HTML con <link rel=\"manifest\" href=\"manifest.webmanifest\">.", after=4)
tabla(["Parámetro", "Valor", "Función"], [
    ["name", manifest["name"], "Nombre completo al instalar."],
    ["short_name", manifest["short_name"], "Nombre bajo el ícono."],
    ["start_url", manifest["start_url"], "Página que abre la aplicación instalada."],
    ["scope", manifest["scope"], "Rutas que pertenecen a la aplicación (relativas, para funcionar en la subcarpeta de GitHub Pages)."],
    ["display", manifest["display"], "Ventana propia, sin barra de direcciones."],
    ["orientation", manifest["orientation"], "Orientación preferida en celular."],
    ["background_color", manifest["background_color"], "Fondo de la pantalla de bienvenida."],
    ["theme_color", manifest["theme_color"], "Color de la barra de estado."],
    ["lang", manifest["lang"], "Idioma."],
    ["icons", "192×192, 512×512 y 512×512 maskable (PNG)", "Íconos de inicio y de bienvenida."],
    ["screenshots", "390×844 y 1280×800", "Capturas para el diálogo de instalación."],
], [3.4, 5.4, 7.8], "Tabla 6. Parámetros del manifiesto")
parrafo("**3.2 Service Worker.** Se registra desde app.js con navigator.serviceWorker.register(\"sw.js\").", after=4)
tabla(["Parámetro", "Valor", "Descripción"], [
    ["Versión de caché", "cafetech-v1.1.0", "Al cambiarla se borran las cachés anteriores en el evento activate."],
    ["Recursos precargados", "28 archivos", "HTML, CSS, JavaScript, manifiesto, íconos, página de créditos y las 17 fotografías."],
    ["install", "caches.addAll y skipWaiting()", "Descarga los recursos y activa la versión nueva sin esperar."],
    ["activate", "Borrado de cachés y clients.claim()", "Toma el control de las pestañas abiertas."],
    ["Páginas", "Network first", "Intenta primero la red; sin red responde desde la caché o con offline.html."],
    ["CSS, JS e imágenes", "Cache first", "Se sirven desde la caché para cargar al instante."],
], [3.6, 4.6, 8.4], "Tabla 7. Configuración del Service Worker")
parrafo("**3.3 Metaetiquetas y almacenamiento.** El HTML define viewport (width=device-width, initial-scale=1), theme-color (#4b2e1e), apple-touch-icon (180×180) y lang=\"es\". En localStorage se usan las claves cafetech.cart (carrito) y cafetech.orders (pedidos con folio, productos, total, fecha y si ya fueron enviados).")
parrafo("**3.4 Entorno de desarrollo.** Windows 10 de 64 bits, Node.js 24 y npm 11. El servidor local (tools/server.js) usa el puerto 8080, sirve la carpeta app/ y envía sw.js con Cache-Control: no-cache para detectar versiones nuevas. Comandos: npm start, npm test y npm run lighthouse.")
parrafo("**3.5 Repositorio y GitHub Pages.** La publicación se configuró con estos pasos:", after=4)
lista([
    "Crear el repositorio público cafetech-pwa en GitHub.",
    f"Subir el proyecto con git remote add origin {URL_REPO}.git y git push -u origin main.",
    "En el repositorio entrar a Settings, Pages, Build and deployment y elegir Source: GitHub Actions.",
    "Verificar que Enforce HTTPS esté activo (viene activado en los dominios github.io).",
    "Cada push a main ejecuta .github/workflows/pages.yml y publica la carpeta app/.",
], numerada=True)
tabla(["Parámetro de pages.yml", "Valor"], [
    ["Disparadores", "push a main y ejecución manual (workflow_dispatch)"],
    ["Permisos", "contents: read, pages: write, id-token: write"],
    ["Ejecutor", "ubuntu-latest"],
    ["Pasos", "checkout@v4, configure-pages@v5, upload-pages-artifact@v3 (path: app) y deploy-pages@v4"],
    ["Archivo .nojekyll", "Evita que GitHub procese los archivos con Jekyll"],
], [5, 11.6], "Tabla 8. Flujo de publicación")
parrafo("**3.6 Herramientas de prueba.** Puppeteer ejecutó Chrome en modo headless con pantalla de 390×844 px simulando un celular táctil; la falta de conexión se simuló con setOfflineMode y Network.overrideNetworkState. Lighthouse se ejecutó con su perfil de celular (red 4G lenta y CPU 4 veces más lenta) y con su perfil de escritorio.")

# --- Pruebas ---
titulo("4. Reporte de pruebas", 2)
parrafo("**Objetivo:** verificar que CafeTech cumple los requerimientos funcionales y no funcionales, sobre todo los que la hacen una PWA: instalación, Service Worker y funcionamiento sin conexión.")
tabla(["Elemento", "Detalle"], [
    ["Fecha", fecha_pruebas.strftime("%d/%m/%Y %H:%M")],
    ["URL probada", tests["url"]],
    ["Equipo", "PC con Windows 10 Home de 64 bits"],
    ["Navegadores", f"Google Chrome {chrome_ver} y Microsoft Edge {edge_ver}"],
    ["Herramientas", f"Puppeteer 24, Lighthouse {lh['lighthouse']} y Chrome DevTools"],
], [4, 12.6], "Tabla 9. Entorno de pruebas")
parrafo(f"Se automatizaron {tests['total']} casos de prueba que simulan a un usuario en el navegador. Resultado: **{tests['passed']} de {tests['total']} aprobados**.")
tabla(["ID", "Caso", "Resultado esperado", "Resultado obtenido", "Estado"],
      [[r["id"], r["name"], r["expected"], r["obtained"], r["status"]] for r in tests["results"]],
      [1.6, 3.4, 4.4, 5.3, 1.9], "Tabla 10. Casos de prueba")
parrafo("**Auditoría Lighthouse.** Las puntuaciones van de 0 a 100; de 90 en adelante se consideran buenas.", after=4)
tabla(["Categoría / métrica", "Celular", "Escritorio"], [
    ["Rendimiento", M["scores"]["performance"], D["scores"]["performance"]],
    ["Accesibilidad", M["scores"]["accessibility"], D["scores"]["accessibility"]],
    ["Buenas prácticas", M["scores"]["best-practices"], D["scores"]["best-practices"]],
    ["SEO", M["scores"]["seo"], D["scores"]["seo"]],
    ["First Contentful Paint", M["metrics"]["first-contentful-paint"], D["metrics"]["first-contentful-paint"]],
    ["Largest Contentful Paint", M["metrics"]["largest-contentful-paint"], D["metrics"]["largest-contentful-paint"]],
    ["Total Blocking Time", M["metrics"]["total-blocking-time"], D["metrics"]["total-blocking-time"]],
    ["Cumulative Layout Shift", M["metrics"]["cumulative-layout-shift"], D["metrics"]["cumulative-layout-shift"]],
], [7, 4.8, 4.8], "Tabla 11. Resultados de Lighthouse")
parrafo("Desde la versión 12, Lighthouse ya no incluye la categoría PWA, por lo que la instalabilidad se comprobó con el protocolo de Chrome DevTools (casos PWA-01 a PWA-04), que es el mismo mecanismo que usa el navegador para ofrecer la instalación.")
parrafo("**Evidencias.**", after=4).paragraph_format.keep_with_next = True
figuras_fila([("01-inicio.png", "Inicio."), ("02-menu.png", "Menú con fotografías."), ("03-carrito.png", "Carrito con IVA.")])
figuras_fila([("04-pedidos.png", "Pedido confirmado."), ("05-offline.png", "Aplicación sin conexión."), ("06-pendiente.png", "Pedido pendiente de envío.")])
parrafo("**Defectos encontrados y corregidos.** Durante las pruebas se detectaron y corrigieron los siguientes problemas:", after=4)
tabla(["Defecto", "Causa", "Corrección"], [
    ["El botón «Confirmar pedido» quedaba tapado por la barra de navegación inferior.", "La barra es fija y el desplazamiento automático no la tomaba en cuenta.", "Se agregó scroll-padding-top y scroll-padding-bottom al elemento html."],
    ["Las fotografías originales pesaban 3 MB en total.", "Se descargaron en alta resolución.", "Se recortaron a 480×360 px y se comprimieron; ahora pesan cerca de 500 KB."],
    ["El botón «Instalar app» se partía en dos líneas en celulares.", "Faltaba espacio en la barra superior.", "Se evitó el salto de línea y se oculta el lema en pantallas angostas."],
    ["El historial mostraba «a las Mañana 07:15».", "El texto no consideraba pedidos para el día siguiente.", "Se cambió a «Hora: Mañana 07:15»."],
    ["La prueba del Service Worker fallaba a veces en la versión publicada.", "La precarga de 28 archivos por Internet tarda más y la prueba revisaba antes de terminar.", "La prueba espera a que el Service Worker termine de activarse."],
], [5.6, 5.5, 5.5], "Tabla 12. Defectos corregidos")

# --- URL ---
titulo("5. Vínculo de la aplicación publicada", 2)
parrafo("La aplicación está publicada en:", after=2)
enlace(URL_APP)
parrafo("Código fuente:", after=2)
enlace(URL_REPO)
parrafo("Para instalarla en Android se abre la URL en Chrome y se elige «Instalar aplicación» en el menú (o el botón «Instalar app» de la barra superior); en iPhone se abre en Safari y se usa Compartir, «Agregar a pantalla de inicio»; en computadora se usa el ícono de instalar de la barra de direcciones de Chrome o Edge. Para comprobar el modo sin conexión se abre la aplicación una vez con Internet, se activa el modo avión y se vuelve a abrir.")

# ======================= CONCLUSIÓN =======================
titulo("Conclusión", salto=True)
parrafo("El desarrollo de CafeTech mostró que una Aplicación Web Progresiva es una solución adecuada y económica para un negocio pequeño como el del caso de estudio. Con un solo código en HTML, CSS y JavaScript se obtuvo una aplicación que se instala en celulares y computadoras sin pasar por una tienda, se abre en su propia ventana y sigue funcionando en el edificio de laboratorios aunque la conexión falle: el menú y las fotografías se cargan desde la caché, y los pedidos hechos sin red se guardan y se envían al reconectar.")
parrafo("Las herramientas elegidas (Visual Studio Code, Node.js, Git, GitHub, GitHub Pages y GitHub Actions) no tienen costo y aun así permitieron tener HTTPS y publicación automática, que son indispensables para una PWA. Documentar la configuración del manifiesto, del Service Worker y del flujo de publicación facilita mantener el proyecto: para publicar una versión nueva basta con cambiar la versión de la caché y subir los cambios a la rama main.")
parrafo(f"Las pruebas confirmaron que se cumplen los requerimientos: se aprobaron {tests['passed']} de {tests['total']} casos en Chrome y Edge, no hubo errores de instalabilidad y Lighthouse dio {D['scores']['performance']} de rendimiento en escritorio, {M['scores']['performance']} en celular y 100 en accesibilidad, buenas prácticas y SEO. Además, las pruebas ayudaron a encontrar y corregir errores de usabilidad que no se habían notado durante el desarrollo.")
parrafo("Como mejoras futuras se propone conectar la aplicación a un servidor o servicio en la nube para que los pedidos lleguen a una pantalla en la barra de la cafetería, enviar notificaciones cuando el pedido esté listo e integrar pagos en línea.")

# ======================= REFERENCIAS =======================
titulo("Referencias", salto=True)
refs = [
    "GitHub. (2025). Using custom workflows with GitHub Pages. GitHub Docs. https://docs.github.com/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages",
    "Google. (2024). Lighthouse overview. Chrome for Developers. https://developer.chrome.com/docs/lighthouse/overview",
    "Google. (2024). Learn PWA. web.dev. https://web.dev/learn/pwa",
    "Mozilla. (2025). Aplicaciones web progresivas. MDN Web Docs. https://developer.mozilla.org/es/docs/Web/Progressive_web_apps",
    "Mozilla. (2025). Service Worker API. MDN Web Docs. https://developer.mozilla.org/es/docs/Web/API/Service_Worker_API",
    "Russell, A. (2015, 15 de junio). Progressive Web Apps: Escaping tabs without losing our soul. Infrequently Noted. https://infrequently.org/2015/06/progressive-apps-escaping-tabs-without-losing-our-soul/",
    "W3C. (2025). Web Application Manifest. https://www.w3.org/TR/appmanifest/",
]
for s in refs:
    p = parrafo(s, align=WD_ALIGN_PARAGRAPH.LEFT)
    p.paragraph_format.left_indent = Cm(1.27)
    p.paragraph_format.first_line_indent = Cm(-1.27)

titulo("Créditos de las fotografías", 2)
nombres = {"hero": "Portada (barista)"}
for line in (ROOT / "app" / "js" / "data.js").read_text(encoding="utf8").splitlines():
    if 'id: "' in line:
        pid = line.split('id: "')[1].split('"')[0]
        nombres[pid] = line.split('name: "')[1].split('"')[0]
tabla(["Producto", "Autor", "Licencia"],
      [[nombres.get(k, k), v["autor"], v["licencia"]] for k, v in creditos.items()],
      [5, 7.6, 4], "Tabla 13. Fotografías de Wikimedia Commons")

doc.core_properties.title = "CafeTech - Caso de estudio PWA"
doc.save(SALIDA)
print("Documento generado:", SALIDA)
