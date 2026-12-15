# Reglas Obligatorias de Desarrollo — Bon Fragance (Antigravity)

Estas reglas son de cumplimiento obligatorio para cualquier agente, desarrollador o colaborador que trabaje sobre el proyecto `server/`.

---

## 1. Fidelidad al Design System
* **Usa únicamente los colores y tipografías definidos en [`docs/DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md).**
  * Colores permitidos: `bf-white` (`#FFFFFF`), `bf-black` (`#000000`), `bf-vapor` (`#F9F9F9`), `bf-red` (`#8B1A1A`), `bf-red-light` (`#A62626`), `bf-gold` (`#C5A04E`), `bf-gold-light` (`#D4B86A`), azul quiz (`#0B1A3B`) y la escala neutra de grises.
  * Tipografías permitidas: `Syne` (`font-display`) e `Inter` (`font-sans`).
* **Prohibido inventar nuevos tokens de color, fuentes o estilos visuales** sin actualizar primero el Design System y obtener aprobación.
* **No introducir otra librería CSS o de componentes fuera de Tailwind.**

## 2. Reutilización de Componentes
* **No crees componentes nuevos si ya existe uno equivalente** en el proyecto o en [`public/styleguide.html`](../public/styleguide.html).
* Antes de maquetar una tarjeta, botón, input, modal o drawer, consulta el patrón existente en `public/styleguide.html` y `public/js/main.js`.

## 3. Estética de Lujo y Minimalismo
* Mantén el estilo arquitectónico, limpio y de alto contraste: amplio espacio en blanco (`bf-white` / `bf-vapor`), tipografía en mayúsculas con `tracking-widest` para etiquetas y precios destacados en `bf-red`.
* Evita saturar la interfaz con gradientes llamativos, sombras pesadas innecesarias o bordes muy redondeados en botones/tarjetas de catálogo.

## 4. Protección del Checkout y Flujos Críticos
* **No cambies, reemplaces ni desactives el checkout por WhatsApp** (`/api/checkout` + redirección a `wa.me`) sin aprobación explícita del dueño del producto.
* Cualquier cambio en cálculo de precios o descuentos debe validarse en el backend (`/api/checkout`), nunca confiando solo en datos enviados desde el navegador.

## 5. Flujo Git y Protección de Producción
* **Prohibido trabajar o hacer cambios directamente sobre producción** o saltarse la revisión previa.
* **Prohibido hacer commits directos a `main` para nuevas funcionalidades o rediseños.**
* Trabaja siempre en una rama `feature/<nombre-descriptivo>` creada a partir de `main`:
  ```bash
  git checkout main
  git checkout -b feature/nombre-del-cambio
  ```
* Verifica cambios en local y en `public/styleguide.html` antes de fusionar a `main` (el `push` a `main` dispara el despliegue automático a `https://bonfragance.store`).

## 6. Seguridad y Datos
* **Nunca modifiques, expongas ni subas a Git el archivo `.env`.**
* **No ejecutes `init_db.js` en producción** (borra y reinserta la tabla `Product`).
* Mantén intactas las rutas públicas existentes (`/`, `/shop`, `/producto`, `/descubrimiento`) y la compatibilidad con el panel `/admin`.
