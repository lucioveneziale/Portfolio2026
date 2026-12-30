# Portfolio web de Lucio Veneziale

Sitio estático: HTML + CSS + JavaScript externos, sin dependencias, sin servidor y sin recolección de datos.

Kosei, Tratamiento de imagen, Folleto, Modelado 3D, Sobre mí y Servicios son `<details>`: se abren y cierran sin JavaScript. Afiches y Motion están siempre abiertos.

## Estructura
```
index.html
robots.txt
css/styles.css
js/boot.js    marca la clase "js" (mejora progresiva)
js/hero.js    portada: píxeles de cristal roto, al azar, sobre el video de fondo
js/videos.js  vistas previas mudas en loop; el video completo con sonido se carga al hacer clic
js/plans.js   servicios: trama ASCII de las tarjetas de planes (adaptada de Kosei)
js/ui.js      cabecera, menú, secciones desplegables, enlaces activos, textos que se codifican
js/visor.js   amplía afiches, folletos y renders (sin JavaScript, el enlace abre la imagen grande)
js/cine.js    piezas en 3D con el scroll: rulo en Afiches y banda horizontal en Motion (idea de Codrops, licencia MIT)
js/fluido.js  scroll con inercia corta y desenfoque leve según la velocidad (solo con mouse)
js/motion.js  títulos que se escriben y piezas que aparecen al hacer scroll
kosei/        pedazos del sitio de Kosei que se ven funcionando en Trabajos (código tomado de ese sitio)
assets/img    imágenes en WebP (sin EXIF)
assets/video  videos en WebM (VP9 + Opus) sus vistas previas livianas (prev-*) y sus pósters en WebP (poster-*)
assets/fonts  Montserrat y Space Mono alojadas (WOFF2)
```

## Dónde cargar tus datos
- **Precios:** en `index.html`, buscá `A cotizar` (3 veces, dentro de `<p class="plan__price">`) y reemplazalo, por ejemplo por `USD 120`.
- **Condiciones de pago** (seña 50 %, 2 correcciones, recargo 20 %) y **medios de pago**: están en `index.html`, en la sección `#servicios`. Las condiciones están una sola vez, en el desplegable debajo de los planes.
- **Contacto:** mail, WhatsApp e Instagram están en la sección `#contacto`.

## Publicar en GitHub Pages
1. Subí el contenido de esta carpeta a un repositorio (rama `main`).
2. En el repositorio: Settings → Pages → Source: *Deploy from a branch* → `main` / `/ (root)`.
3. Activá *Enforce HTTPS*.

## Seguridad
Revisado el 29/12/2026 con el protocolo propio de auditoría. Alcance: el código, el historial del repositorio y el sitio publicado. No incluye la cuenta de GitHub ni la infraestructura de GitHub Pages.
- **Content-Security-Policy** en `<meta>`: parte de `default-src 'none'` y habilita solo recursos propios, sin `unsafe-inline` ni `unsafe-eval`. Trusted Types impide insertar HTML desde JavaScript (donde el navegador lo soporta).
- **Pedazos de `kosei/`:** van en `<iframe sandbox>`, aislados de la página principal. Con un servidor local (http) el navegador puede mostrarlos sin estilo; en el sitio publicado se ven bien. Sus tipografías también están alojadas acá (licencias OFL en `assets/fonts/`): el sitio no carga nada de terceros.
- Sin formularios, cookies, almacenamiento local ni scripts de terceros. Los enlaces externos llevan `rel="noopener noreferrer"`.
- Sin claves ni archivos sensibles en el código o en el historial. HTTPS forzado, sin contenido mixto.
- **Límite de GitHub Pages:** no deja configurar cabeceras HTTP, por eso faltan `frame-ancestors`, `X-Content-Type-Options` y `Permissions-Policy`.
- **Fuera del código:** doble factor y contraseña única en GitHub y en el correo.

## Pendiente cuando tengas dominio
`canonical`, Open Graph (`og:url`, `og:image` con URL absoluta) y `sitemap.xml` necesitan la URL final.
