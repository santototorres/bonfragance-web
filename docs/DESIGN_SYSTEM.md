# Design System — Bon Fragance

Documentación oficial de la identidad visual y componentes extraída directamente de las plantillas y hojas de estilo actuales de `server/public/` (`index.html`, `shop.html`, `producto.html`, `descubrimiento.html`, `admin/*.html`, `js/main.js`, `js/chat-widget.js` y `js/descubrimiento.js`).

> **Principio rector:** Minimalismo arquitectónico de lujo. Alto contraste blanco/negro, tipografía editorial con amplio `letter-spacing`, superficies limpias (`#F9F9F9`) y acentos contenidos en rojo vino (`#8B1A1A`) y dorado (`#C5A04E`).

---

## 1. Paleta de Colores

### Colores de Marca (Tokens `tailwind.config`)
| Token | Código Hex | Uso |
| :--- | :--- | :--- |
| `bf-white` | `#FFFFFF` | Fondo principal de tienda (`/shop`, `/producto`), modales, drawer del carrito y texto sobre fondos oscuros. |
| `bf-black` | `#000000` | Color de texto principal, botones primarios oscuros (`bg-bf-black`), footer, sidebar del admin, scrollbar y widget de chat. |
| `bf-vapor` | `#F9F9F9` | Fondo de `body` en inicio y admin, contenedores de fotografía de producto (`bg-bf-vapor`), footer del carrito y chips de notas. |
| `bf-red` | `#8B1A1A` | Acento principal de conversión: precios (`text-bf-red`) y botones **"Añadir al Carrito"** (`bg-bf-red`). |
| `bf-red-light` | `#A62626` | Estado `:hover` de botones `bf-red` (`hover:bg-bf-red-light`). |
| `bf-gold` | `#C5A04E` | Acento de lujo: borde y relleno animado del CTA de Descubrimiento Olfativo. |
| `bf-gold-light` | `#D4B86A` | Variante clara de dorado definida en la configuración de tema. |

### Colores Contextuales y Neutros (Observados en CSS / HTML)
| Nombre / Clase | Código | Uso |
| :--- | :--- | :--- |
| Azul Nocturno (Quiz) | `#0B1A3B` | Fondo exclusivo de la sección `#quiz` en inicio y del `body` en `descubrimiento.html`. |
| Grises de borde | `gray-100` (`#F3F4F6`), `gray-200` (`#E5E7EB`), `gray-300` (`#D1D5DB`), `#EEEEEE`, `#DDDDDD`, `#CCCCCC` | Divisores de header, tarjetas, marquee de marcas, bordes de inputs y chat. |
| Grises de texto / hover | `gray-400`, `gray-500`, `gray-600`, `gray-800`, `#333333`, `#222222` | Labels secundarios, texto deshabilitado, estado hover de botones `bf-black`. |
| Éxito (Semántico) | `bg-emerald-100 text-emerald-800` / `bg-emerald-50 text-emerald-600` | Badges de estado de orden y contador de notas en `/admin`. |
| Error (Semántico) | `text-red-500` / `#f87171` (sobre `#0B1A3B`) | Mensajes de token inválido en admin y errores de validación en quiz. |

---

## 2. Tipografías, Tamaños, Pesos y Jerarquía

### Familias Tipográficas (Google Fonts)
* **`font-display` (`'Syne', sans-serif`)** — Pesos: `400` (Regular), `700` (Bold).
  * Uso: Titulares hero, títulos de sección, encabezados de páginas, nombre de marca en tarjetas, nombre del perfume en detalle, título de modales y panel admin.
* **`font-sans` (`'Inter', sans-serif`)** — Pesos: `300` (Light), `400` (Regular), `600` (SemiBold).
  * Uso: Cuerpo de texto, descripciones, precios, metadatos técnicos, botones, inputs, labels y navegación.

### Jerarquía Tipográfica
| Nivel | Clases / Estilos | Ejemplo de Uso |
| :--- | :--- | :--- |
| **Display Hero** | `font-display text-4xl md:text-7xl font-bold tracking-[0.2em] md:tracking-[0.3em] leading-tight uppercase` | `"LA ESENCIA DEL LUJO"` (`index.html`) |
| **H1 Catálogo** | `font-display text-4xl md:text-5xl tracking-widest` | `"El Catálogo"` (`shop.html`) |
| **H1 Detalle Producto** | `font-display text-4xl lg:text-6xl tracking-widest uppercase leading-[1.1]` | Nombre del perfume (`producto.html`) |
| **H1 Admin** | `font-display text-3xl tracking-widest uppercase` | `"Panel de Órdenes"`, `"Catálogo"` |
| **H2 Sección** | `font-display text-sm md:text-base tracking-[0.4em] uppercase` / `text-2xl md:text-4xl tracking-widest uppercase` | `"Nuestras Casas"`, `"Descubrimiento Olfativo"` |
| **H3 Tarjeta / Modal** | `font-display text-sm tracking-[0.1em] uppercase` / `text-lg tracking-[0.2em] font-bold uppercase` | Marca en card, `"Datos de Envío"` |
| **Cuerpo / Subtítulo** | `font-sans text-xs md:text-sm tracking-wide leading-relaxed` | Descripciones y subtítulos |
| **Precio Detalle** | `font-sans text-xl lg:text-2xl font-light tracking-widest text-bf-red` | `$150.000` |
| **Precio Card** | `font-sans text-xs font-semibold tracking-widest text-bf-red` | `$100.000` |
| **Micro-label / Metadato** | `text-[9px]` o `text-[10px] uppercase tracking-widest font-semibold` (con `opacity-40` a `opacity-70`) | Labels de filtros, ficha técnica, chips de notas |

---

## 3. Escala de Espaciado

Se utiliza la escala estándar de Tailwind CSS con énfasis en aire visual y márgenes amplios:
* **Padding horizontal de página:** `px-4 md:px-12` (header y catálogo), `px-6 md:px-24` (sección destacados).
* **Padding vertical bajo header fijo:** `pt-32` (`producto.html`) y `pt-36 pb-24` (`shop.html`).
* **Contenedor máximo de detalle:** `max-w-[1400px] mx-auto`.
* **Gaps de grilla:** `gap-4 md:gap-8` (destacados y similares), `gap-8 md:gap-x-10 md:gap-y-16` (catálogo), `gap-12 lg:gap-24` (detalle de producto).
* **Padding interno de modales y drawers:** `p-6` (carrito y cabecera modal), `p-8` (checkout modal y sidebar admin), `p-10` (auth gate y main admin), `p-12` (contenedor imagen detalle).

---

## 4. Radios, Sombras y Bordes

* **Radios (`border-radius`):**
  * **Recto (`0px` / sin clase):** Estándar en botones principales, tarjetas de producto, modales de checkout/auth y drawer del carrito.
  * **Sutil (`rounded-sm` / `2px`–`4px`):** Chips de notas olfativas, botón filtros móvil, tarjetas/contenedores del admin y botones del quiz (`4px`).
  * **Medio (`12px`):** Tarjetas del quiz (`descubrimiento.html`) y burbujas de mensaje en el chat widget (`chat-widget.js`).
  * **Circular (`rounded-full`):** Dots de navegación, thumbs del slider de precios, botón flotante del chat (`60px`), botón enviar del chat (`32px`) y badges del quiz/admin.
* **Sombras (`box-shadow`):**
  * `shadow-sm`: Tarjetas destacadas y tablas del admin.
  * `shadow-md`: Botón principal de compra en detalle y botón guardar en admin.
  * `shadow-lg`: Botón confirmar checkout.
  * `shadow-2xl`: Drawers laterales (`#cart-drawer`, `#filters-sidebar`), modal de auth, modal de edición admin.
  * `shadow-inner`: Contenedor de imagen en ficha de producto.
  * `0 10px 25px rgba(0,0,0,0.2)` y `0 15px 35px rgba(0,0,0,0.2)`: Botón y ventana del chat widget.
* **Bordes:**
  * Divisores: `border-b border-gray-100`, `border-y border-gray-100`, `border-y border-gray-200`.
  * Inputs minimalistas: `border-b border-gray-300 focus:border-black`.
  * Inputs admin: `border border-gray-300 focus:border-black rounded-sm`.

---

## 5. Botones y Estados

1. **Botón Primario de Conversión (`bf-red`):**
   * Clases: `bg-bf-red text-bf-white text-xs tracking-widest py-3 uppercase font-medium` (en card) o `py-5 tracking-[0.2em] font-semibold shadow-md` (en detalle).
   * Hover: `hover:bg-bf-red-light transition-colors`.
   * Feedback agregado (detalle): cambia temporalmente a `✔ ¡Agregado!` por 2 segundos.
2. **Botón Primario Oscuro (`bf-black`):**
   * Clases: `bg-bf-black text-bf-white py-4 text-xs tracking-widest uppercase font-semibold`.
   * Hover: `hover:bg-gray-800 transition-colors`.
   * Disabled: `disabled:opacity-40` (admin IA) o `disabled: true` con texto `"PROCESANDO..."` (checkout).
3. **Botón Outline con Relleno Animado (Hero y Quiz CTA):**
   * Clases: `group relative px-8 md:px-12 py-4 border border-bf-white overflow-hidden` (o `border-bf-gold`).
   * Efecto hover: capa interna `translate-y-full group-hover:translate-y-0` en `bg-bf-white` (o `bg-bf-gold`), texto pasa a `group-hover:text-bf-black`.
4. **Botón Secundario / Ghost:**
   * Enlace subrayado: `text-xs tracking-widest font-semibold uppercase border-b border-bf-black pb-1 hover:opacity-50`.
   * Limpiar filtros: `text-[10px] font-semibold tracking-widest uppercase underline opacity-60 hover:opacity-100`.
   * Quiz primario (sobre `#0B1A3B`): `background: #fff; color: #000; padding: 1rem 2.5rem; border-radius: 4px;`.

---

## 6. Formularios y Validaciones

* **Estilo Tienda (Checkout / Auth Gate / Quiz Lead):**
  * Label: `block text-[10px] uppercase tracking-[0.1em] font-bold opacity-50 mb-1`.
  * Input de línea inferior: `w-full border-b border-gray-300 py-2 outline-none focus:border-black text-sm bg-transparent`.
* **Estilo Filtros (`shop.html`):**
  * Select minimalista: `text-[11px] w-full py-2 border-b border-gray-200 bg-transparent outline-none uppercase tracking-widest`.
  * Checkbox: `filter-cb accent-bf-black`.
  * Rango de precios: doble `<input type="range">` con clase `.custom-range` y barra `#slider-track` en `bg-bf-black` sobre `bg-gray-200`.
* **Estilo Admin (`admin/productos.html`):**
  * Inputs y selects en caja: `w-full border border-gray-300 p-2 text-sm outline-none focus:border-black rounded-sm`.
* **Validaciones actuales:**
  * Checkout: campos nombre y teléfono obligatorios (actualmente con `alert()`).
  * Quiz leads: nombre mínimo 2 caracteres, teléfono mínimo 7 caracteres, checkbox de autorización requerido; mensaje de error inline (`.quiz-lead-error` en `#f87171`).

---

## 7. Tarjetas de Producto

Estructura estándar observada en `main.js` (`loadMoreProducts`, `renderFeaturedProducts`, `similarProducts`):
* **Contenedor:** `group flex flex-col items-center text-center cursor-pointer fade-in`.
* **Área de imagen:** `relative w-full aspect-square overflow-hidden mb-6 bg-bf-vapor flex items-center justify-center p-4`.
  * Imagen: `w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-700 ease-out`.
  * CTA flotante en hover: barra inferior `absolute inset-x-0 bottom-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 z-20` con botón `bg-bf-red`.
* **Metadatos debajo de la imagen:**
  1. Marca: `font-display tracking-[0.1em] text-sm uppercase truncate`.
  2. Nombre + Tamaño: `font-sans text-xs opacity-60 tracking-widest mt-1 mb-2 uppercase line-clamp-2 min-h-[32px]`.
  3. Precio: `font-sans text-xs font-semibold tracking-widest text-bf-red` en formato colombiano (`$100.000`).

---

## 8. Navegación y Footer

* **Header fijo (`#main-header`):**
  * `fixed top-0 left-0 w-full z-40 py-6 px-4 md:px-12 flex justify-between items-center`.
  * Estructura de 3 columnas (`w-1/3` cada una):
    * Izquierda: enlace a `/shop` (`Catálogo`) o `/` (`Volver a Inicio` / `Volver a la Tienda`).
    * Centro: logotipo horizontal (`h-[50px] md:h-[80px] lg:h-[100px]`), versión clara sobre hero/footer oscuros y versión oscura sobre fondos blancos (`.header-solid bg-bf-white/95 backdrop-blur-md border-b border-gray-100`).
    * Derecha: botón `#cart-toggle` (`Carrito (N)`).
* **Dot Navigation (`#dot-nav`, solo `index.html` desktop):**
  * `fixed right-6 top-1/2 -translate-y-1/2 z-50 hidden md:flex flex-col gap-4 mix-blend-difference`.
* **Footer (`#footer` en `index.html`):**
  * Fondo `bg-bf-black text-bf-white`, centrado verticalmente.
  * Incluye logotipo cuadrado claro (`w-24 opacity-80`), título `CONTÁCTANOS`, enlace WhatsApp `+57 316 335 8519`, dirección física (`Centro Comercial Manzana 12, Local 114, Calle 12 # 13-85`) y copyright `© 2026 Bon Fragance`.

---

## 9. Componentes de Carrito y Checkout

* **Cart Drawer (`#cart-drawer`):**
  * Panel lateral derecho: `fixed inset-y-0 right-0 w-full md:w-[450px] bg-bf-white shadow-2xl z-50 flex flex-col`.
  * Backdrop: `#cart-overlay` (`bg-black/20 backdrop-blur-sm`).
  * Cabecera: título `"Tu Carrito"` + botón cerrar `&times;`.
  * Lista de ítems: miniatura `w-20 h-20 bg-bf-vapor p-2` con `mix-blend-multiply`, marca (`font-display text-xs uppercase`), nombre/tamaño/cantidad (`text-[10px] opacity-60`), precio (`text-xs font-semibold`) y botón eliminar `×`.
  * Footer del drawer: fondo `bg-bf-vapor border-t border-gray-100`, fila Subtotal + botón `bg-bf-black` `"Finalizar Pedido por WhatsApp"`.
* **Checkout Modal (`#checkout-modal`):**
  * Overlay `bg-black/60 z-[60]`, caja `bg-white w-full max-w-sm p-8 shadow-2xl`.
  * Título `"Datos de Envío"`, subtítulo explicativo, inputs de Nombre y Apellido + WhatsApp, y botón `"Confirmar y Enviar"` que persiste la orden en `/api/checkout` y redirige a `wa.me`.

---

## 10. Reglas de Responsive

* **Breakpoints utilizados:**
  * Móvil base (`< 480px` / `< 640px`): 1 columna en grids (`grid-cols-1`), drawer de filtros oculto a la izquierda (`-translate-x-full`) con botón `#filter-toggle` y barra sticky inferior `#apply-filters-mobile`, ventana de chat a pantalla completa (`100vw x 100vh`), hero con imagen estática (`hero-bg-mobile.jpg`).
  * Tablet (`md: >= 768px`): 2–4 columnas según vista, filtros visibles como sidebar (`md:w-64 md:translate-x-0`), carrito `md:w-[450px]`, hero con video (`hero-bg-desktop.mp4`), `#dot-nav` visible.
  * Desktop (`lg: >= 1024px`, `xl: >= 1280px`): grilla de catálogo a 3 columnas (`xl:grid-cols-3`), logo a `lg:h-[100px]`, layout de ficha en 2 columnas (`45%` imagen sticky / `55%` información).

---

## 11. Reglas de Accesibilidad

* Idioma declarado `<html lang="es">` y `<meta name="viewport" content="width=device-width, initial-scale=1.0">`.
* Contraste mínimo garantizado en pares principales: `#000000` sobre `#FFFFFF`/`#F9F9F9`, `#FFFFFF` sobre `#000000`/`#8B1A1A`/`#0B1A3B`.
* **Reglas obligatorias para nuevas vistas/mejoras:**
  * Toda imagen debe incluir `alt` descriptivo (especialmente productos y logos).
  * Todo botón de solo icono (`#cart-close`, `#filter-close`, `.remove-item`) debe incluir `aria-label`.
  * En dispositivos táctiles (`< 768px`), las acciones principales (ej. "Añadir al Carrito") no deben depender únicamente de `:hover`.
  * Evitar `overflow-hidden` en `<body>` cuando impida el scroll natural con teclado o lectores de pantalla, y mantener estados `:focus-visible` claros en controles interactivos.

---

## 12. Tono de Voz y Ejemplos de Copy

* **Personalidad:** Sofisticado, sensorial, cercano y exclusivo (perfumería de autor y nicho en español colombiano).
* **Vocabulario clave:** *Esencia, aura olfativa, casas perfumeras, exclusividades, notas, estela, lujo.*
* **Ejemplos reales del proyecto:**
  * Hero: *"LA ESENCIA DEL LUJO — PERFUMERÍA DE AUTOR & NICHO"*.
  * Quiz: *"Cada persona tiene un aura olfativa única. Disfruta de una experiencia personalizada diseñada para conectar tus instintos, momentos y vibra con la fragancia perfecta para ti."*
  * Estado vacío / carga: *"Cargando esencia..."*, *"Tu carrito está vacío"*, *"Nuestras Casas"*.
  * Asistente Milu: cálida, entusiasta y experta perfumista, tratando al cliente por su nombre cuando está disponible.

---

## 13. Qué Está Prohibido Cambiar

1. **No introducir colores fuera de la paleta definida** (`#FFFFFF`, `#000000`, `#F9F9F9`, `#8B1A1A`, `#A62626`, `#C5A04E`, `#D4B86A`, `#0B1A3B` y grises neutros).
2. **No cambiar las fuentes principales** (`Syne` para display y `Inter` para sans-serif).
3. **No redondear excesivamente los botones principales ni las tarjetas de producto** (mantener el corte recto arquitectónico / `rounded-sm` máximo).
4. **No eliminar `mix-blend-multiply` en contenedores `bg-bf-vapor`** para fotos de frascos con fondo blanco.
5. **No alterar el formato de moneda colombiano** (`$100.000` sin decimales, usando `toLocaleString('es-CO')`).
6. **No modificar ni eliminar el flujo de checkout por WhatsApp** ni el número configurado sin aprobación explícita.
