# Portfolio web de Lucio Veneziale

Sitio estático: HTML + CSS + JavaScript externos, sin dependencias, sin servidor y sin recolección de datos.

Cada trabajo, Sobre mí y Servicios son `<details>`: se abren y cierran sin JavaScript.

## Estructura
```
index.html
robots.txt
css/styles.css
js/boot.js    marca la clase "js" (mejora progresiva)
js/hero.js    portada: píxeles de cristal roto, al azar, sobre el video de fondo
js/videos.js  vistas previas mudas en loop; el video completo con sonido se carga al hacer clic
js/plans.js   servicios: trama ASCII de las tarjetas de planes (adaptada de Kosei)
js/ui.js      cabecera, menú, secciones desplegables, enlaces activos, textos que se codifican, botones de copiar
js/visor.js   amplía afiches, folletos y renders (sin JavaScript, el enlace abre la imagen grande)
js/cine.js    recorrido 3D con el scroll en Afiches y Motion (adaptado de Codrops, licencia MIT)
js/motion.js  títulos que se escriben y piezas que aparecen al hacer scroll
kosei/        pedazos del sitio de Kosei que se ven funcionando en Trabajos (código tomado de ese sitio)
assets/img    imágenes en WebP (sin EXIF)
assets/video  videos en WebM (VP9 + Opus) sus vistas previas livianas (prev-*) y sus pósters en WebP (poster-*)
assets/fonts  Montserrat y Space Mono alojadas (WOFF2)
```

## Dónde cargar tus datos
- **Precios:** en `index.html`, buscá `A cotizar` (3 veces, dentro de `<p class="plan__price">`) y reemplazalo, por ejemplo por `USD 120`.
- **Condiciones de pago** (seña 50 %, 2 correcciones, recargo 20 %) y **medios de pago**: están en `index.html`, en la sección `#servicios`. Las condiciones están una sola vez, debajo de los planes.
- **Contacto:** mail, WhatsApp e Instagram están en la sección `#contacto`.

## Publicar en GitHub Pages
1. Subí el contenido de esta carpeta a un repositorio (rama `main`).
2. En el repositorio: Settings → Pages → Source: *Deploy from a branch* → `main` / `/ (root)`.
3. Activá *Enforce HTTPS*.

## Seguridad
- Content-Security-Policy en `<meta>` (`default-src 'self'`, sin `unsafe-inline` ni `unsafe-eval`). GitHub Pages no deja configurar cabeceras HTTP, por eso `frame-ancestors`, HSTS y `X-Content-Type-Options` no se pueden aplicar ahí.
- Los pedazos de `kosei/` se muestran en `<iframe>` propios. Usan estilos en línea y las tipografías de Google Fonts, igual que el sitio de Kosei; por eso tienen su propia política, separada de la principal.
- Sin formularios, sin cookies, sin almacenamiento local y sin scripts de terceros.
- Los enlaces externos llevan `rel="noopener noreferrer"`.

## Pendiente cuando tengas dominio
`canonical`, Open Graph (`og:url`, `og:image` con URL absoluta) y `sitemap.xml` necesitan la URL final.
