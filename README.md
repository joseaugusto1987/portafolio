# Portafolio HIPERNOVA con editor admin + Google Sheets

Prueba de concepto. El sitio es tu `portafolio.html` (mismo diseño, mismas rutas) más un editor oculto estilo Substack. El contenido vive en un Google Sheet.

```
 Visitante ──GET──▶  Apps Script (Web app)  ──lee──▶  Google Sheet  (Projects · Principles · Experience · Pages · Config)
 Tú (admin) ─POST─▶  Apps Script  ──valida contraseña + token──▶  escribe en el Sheet
        ▲
   index.html (estático: GitHub Pages / Netlify / Cloudflare Pages / tu hosting)
```

## Archivos

| Archivo | Para qué |
|---|---|
| `index.html` | El sitio + admin, un solo archivo. Ábrelo ya: funciona en **modo demo** (guarda en tu navegador). |
| `database/hipernova-portafolio-db.xlsx` | Los 47 casos actuales + textos de Home/Approach/About/Thinking, listos para importar como Google Sheet. |
| `apps-script/Code.gs` | API que conecta el sitio con el Sheet y protege la escritura con contraseña. |
| `src/field.js`, `field.css`, `field_content.json` | La sección **Work**: órbitas, transformación, sector, los dos y lista. Los textos de las tipologías y las frases "El reto" y "Lo que hace posible" están en `field_content.json` (español e inglés). Después de editarlos: `python3 src/integrate_field.py` actualiza `index.html`. |
| `build.py`, `src/`, `source/` | Generaban `index.html` desde el HTML original. Ese original tiene el diseño anterior: **no lo uses para regenerar el sitio**. Hoy el diseño se edita directo en `index.html` (y en `src/`, si la pieza está ahí). |

## Sistema de diseño

HIPERNOVA Design v2. Los valores están en `:root`, al inicio de `index.html`: amarillo `#FEDF2D`, negro `#222222`, crema `#F2EFE8`, gris `#D9D5CC` y ámbar `#F6B12B` (solo etiquetas sobre negro). Titulares en Hanken Grotesk 900 (siempre recta, nunca itálica; el titular del inicio, el método y los paneles de Work van en minúsculas), etiquetas y botones en Doto 900, texto en Inter y datos en IBM Plex Mono. Si cambia el amarillo, cámbialo también en los canvas de `src/*.js`, `src/*.css` y en el filtro `hn-duo`.

## Probarlo ahora (modo demo)

Abre `index.html` → haz clic **5 veces en el logo** → contraseña `hipernova`. Edita un caso, **Save**, y navega el sitio. (Si lo abres como archivo, usa mejor un servidor local: `python3 -m http.server`.)

## Conectarlo a Google Sheets (≈10 min)

1. **Sheet.** En Google Drive: *Nuevo → Subir archivo* → `hipernova-portafolio-db.xlsx` → ábrelo → *Archivo → Guardar como hoja de cálculo de Google*.
2. **Apps Script.** En ese Sheet: *Extensiones → Apps Script*. Borra lo que haya, pega `apps-script/Code.gs`, guarda.
3. **Contraseña.** En Apps Script: ⚙ *Configuración del proyecto → Propiedades de la secuencia de comandos → Añadir* `ADMIN_PASSWORD` = la contraseña que quieras.
4. **Publicar.** *Implementar → Nueva implementación → Aplicación web* · Ejecutar como: **Yo** · Quién tiene acceso: **Cualquier persona** → autoriza los permisos → copia la URL que termina en `/exec`.
5. **Conectar.** En `index.html` busca `window.HN_CONFIG` y pega la URL en `API_URL`. Sube `index.html` a tu hosting.

Cada vez que cambies `Code.gs`: *Implementar → Gestionar implementaciones → editar → Nueva versión* (la URL se mantiene).

## Cómo se usa el editor

- **Entrar:** 5 clics seguidos en el logo → contraseña. La sesión dura 6 h; queda un botón “Admin” abajo a la derecha.
- **Cases:** lista con ordenar (▲▼), destacar en Home (★), publicar/borrador, duplicar, borrar, ver en el sitio.
- **Editor de caso:** título y subtítulo grandes; barra con estilos predeterminados (Section, Subhead, Text, Quote, listas, negrita, cursiva, link, imagen, video). También: selecciona texto para el menú flotante, **+** en una línea vacía, y atajos `##` `###` `-` `1.` `>` + espacio. Las imágenes son las mismas en EN y ES: agregar o quitar una en un idioma la agrega o quita en el otro.
- **Imágenes:** pega el enlace de Drive (*Compartir → Cualquier persona con el enlace*) o cualquier URL; se convierte solo. Videos: YouTube, Vimeo o Drive.
- **Site texts:** textos de Home, Approach (principios), About, Thinking y datos de contacto. Si llenas `email`, aparece el botón “Write to me”.
- **Save to Sheets** (o ⌘/Ctrl+S) escribe todo en el Sheet. También puedes editar el Sheet a mano: la columna `order` manda el orden, `status` = `draft` oculta un caso.

## Dónde vive el contenido

**Todo el contenido está en el Google Sheet** (casos, textos, español, traducciones, orden de clientes, frases del hero). `index.html` ya no incluye ningún texto de contenido: lo pide al Sheet y guarda una copia en el navegador para cargar rápido. Solo el texto de la interfaz de algunos componentes (Método, "¿Qué es HIPERNOVA?") sigue en el código; su traducción al español sí está en la pestaña `Translations`.

`database/seed.json` y el `.xlsx` son solo el contenido inicial. En el admin, **Import Spanish & translations / Import missing content** rellena en tu Sheet los campos que estén vacíos (nunca sobrescribe lo que ya escribiste); luego pulsa **Save to Sheets**.

## Español / English

- El selector **EN | ES** está en el encabezado del sitio (recuerda la elección; también acepta `?lang=es`).
- **Textos fijos y etiquetas** (menús, botones, industrias, tipos, roles): pestaña `Translations` del Sheet (`en` → `es`). Agrega o corrige filas ahí.
- **Contenido**: columnas `_es` (`title_es`, `sub_es`, `body_html_es`, `value_es`…). Si una celda `_es` está vacía, se muestra el inglés. Un caso sin `body_html_es` muestra el aviso "disponible solo en inglés".
- En el admin, el selector **EN | ES** de la barra elige qué versión editas (casos y Site texts).
- Si el Sheet aún no tiene español, el sitio usa el español que viene incluido (textos, 47 títulos/subtítulos). **Los cuerpos de los 47 casos todavía están solo en inglés.**
- Al actualizar `Code.gs` (nueva versión) los encabezados nuevos se agregan solos en el siguiente guardado.

## Límites conocidos de la PoC

- **Seguridad:** los 5 clics solo esconden la puerta; la protección real es la contraseña validada en Apps Script (nunca está en el HTML). Apps Script tiene cuotas diarias; suficiente para un portafolio.
- **Guardado = sobrescribe todo.** Antes de cada guardado se deja una copia JSON en una pestaña oculta `Backup`; además el Sheet tiene historial de versiones nativo.
- **Una celda de Sheets admite 50 000 caracteres:** el caso más largo hoy usa ~9 000.
- **Carga:** el sitio pinta primero con caché local y luego refresca desde el Sheet (1–2 s). Para producción conviene que cada guardado también publique un `data.json` estático.
- **SEO/compartir:** el sitio usa rutas con `#`, igual que el original; los enlaces no tienen vista previa por caso.
- Las imágenes de Drive pueden limitarse si reciben mucho tráfico; para producción, un CDN o hosting de imágenes es más estable.
- Probado en navegador (modo demo, editor, guardado, borradores). **La conexión real con Apps Script no se pudo probar desde aquí**: requiere tu cuenta de Google.
