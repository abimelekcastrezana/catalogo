# Catálogo — Estado del proyecto

> Este archivo es la referencia viva del avance del proyecto. Actualízalo cada vez que se
> agregue, cambie o elimine una feature relevante. No documentes aquí detalles de
> implementación que se puedan leer del código (eso vive en el código); documenta qué existe,
> qué falta y por qué se tomaron ciertas decisiones.

## Stack

- **Next.js 16** (App Router) + React 19
- **Sequelize** + PostgreSQL
- **NextAuth** (Credentials provider: email/password + bcrypt), sesiones JWT
- **shadcn/ui** + Tailwind CSS + `next-themes` (dark mode)
- Subida de archivos a `/public/uploads` (logos, imágenes de producto, imágenes de variante)

## Roles

- **admin** — gestiona vendors y categorías globales desde `/admin`
- **vendor** (user con `vendorId`) — gestiona su tienda desde `/dashboard`
- **cliente/guest** — navega la tienda pública `/[slug]`, compra sin cuenta (carrito por `guestKey`)

## Features completadas

### Auth y cuentas
- Registro de vendor (crea `User` + `Vendor` juntos) y login vía NextAuth Credentials.
- Roles `admin` / `vendor` en el modelo `User`.
- **Un solo motor de creación** (`createStore` en `lib/services/vendorService.js`): lo usan el admin,
  el MCP y el registro público. `Vendor.creationSource` guarda quién creó la tienda (`self`, `admin`,
  `agent`; NULL = anterior). Detalle y reglas en `docs/AUTOSERVICIO.md`.
- **Correo verificado** (`User.emailVerifiedAt`) con código de 6 dígitos por Resend. Obligatorio solo
  para quien se registra solo; las cuentas del admin y las anteriores entran como siempre y pueden
  confirmarlo desde Perfil. Confirmarlo habilita **entrar con enlace** al correo y **recuperar la
  contraseña** (`/login/enlace`, `/login/recuperar`); esos enlaces solo se mandan a correos verificados.
- Registro simplificado: la dirección (slug) sale sola del nombre y se revisa si está libre;
  contraseña de mínimo 8. Correos sin distinguir mayúsculas al registrar y al entrar.

### Tiendas de cualquier país
- Cada tienda tiene país (`Vendor.country`, ISO 3166-1; lista con ladas en `app/lib/countries.js`).
  Se elige en el registro, en la configuración y en el admin; México es el valor por defecto y las
  tiendas anteriores quedaron en México (salvo las que no tenían estado y usaban lada extranjera).
- La lada del WhatsApp sigue al país y se puede cambiar (p. ej. un número extranjero). El país se
  guarda aparte porque varias ladas se comparten (`+1`: EE.UU., Canadá, República Dominicana…).
- Ubicación: en México, listas de estado y municipio; en otros países, texto libre. Fuera de
  México la ubicación muestra el país y el SEO usa el país de la tienda.
- Home: el filtro por país aparece cuando hay tiendas en más de un país.
- Los precios siguen con `$`, sin moneda. Los planes se cobran en MXN.

### Planes de suscripción
- **Estrategia (dic 2026):** nicho de comida por encargo; el catálogo es gratis y se cobra por
  gestionar pedidos. Métrica: tiendas con 5 o más pedidos por semana.
- Dos planes a la venta (`Vendor.plan`): **Free** (gratis) y **Go** ($79 MXN al mes). Aparte, un
  **video de tu tienda** opcional por $299 (pago único, cobro manual; no se guarda en la BD): 1 video
  vertical para redes hecho con la tienda real del vendedor + 1 mes de Go de regalo. Ya no se vende el
  armado: la tienda la arma cada quien con Tapi. Por ahora se pide por WhatsApp y el video se hace a mano
  (kit `~/Documents/videos/_estilos/mostrando-tiendas`); a futuro, automático desde el panel.
  Precio, número de videos y meses de regalo en `VIDEO_PACK` de `app/lib/plans.js`.
  Límites y precios en `app/lib/plans.js`; validación de servidor en `lib/plan-limits.js`.
  - **Free**: máx. 10 productos, sin categorías; el producto solo tiene 2 fotos, nombre,
    descripción de hasta 100 caracteres y precio (sin categoría, etiqueta, SKU, variantes ni
    mayoreo). Sin tablero de pedidos.
  - **Go**: sin límites, todas las funciones de producto y tablero de pedidos.
  - **Max** (legado, ya no se vende): sin límites y con tablero; lo conservan las tiendas que
    existían antes de los planes.
  - Solo se vende lo que existe hoy: no anunciar avisos con el panel cerrado ni pagos con tarjeta.
- **Pedidos según plan:** el pedido del cliente se guarda y se manda por WhatsApp en todos los
  planes. Un vendedor sin tablero ve en "Pedidos" una invitación a Go (con cuántos pedidos tiene
  guardados), sin avisos, y la API y las herramientas MCP de pedidos le responden sin acceso. El
  admin los ve siempre.
- Vencimiento: cada tienda guarda `Vendor.planExpiresAt` (Free no vence). El admin cambia el plan con
  un clic en la insignia de plan de la tarjeta (`/admin`): Free, Go (vence en 1 mes) o Renovar +1 mes
  (`app/admin/vendors/PlanMenu.js`); ya no hay selector de plan al editar la tienda. En la web todavía no pasa nada al vencer (ver
  Pendientes); en las herramientas MCP un plan vencido cuenta como Free.
- Página pública **`/planes`** con precios, qué incluye cada plan, el video de tu tienda y preguntas
  frecuentes (planes y precios salen de `app/lib/plans.js`). Free lleva a registrarse; Go y el
  video abren WhatsApp de contacto (`CONTACT_WHATSAPP`). Enlazada desde el header, la home, el
  registro y el dashboard.
- Página pública **`/software-a-medida`** (menú "Software a medida"; `/soluciones` redirige aquí): consultoría de software a medida, servicio aparte de la plataforma
  (pagos con Mercado Pago/Stripe, asistente de IA por WhatsApp, agentes, MCPs, Odoo, sistemas
  empresariales, apps de escritorio, alojamiento). Proyectos reales (TiendaTap y pizarronaereo.com),
  compromisos, proceso, tecnología y preguntas. "Agendar llamada" baja a la sección
  `#agendar`, con la agenda de citas de Google Calendar insertada (cada reserva crea su Google Meet;
  enlaces en la página, son públicos) y WhatsApp de la consultoría (fijo en la página, distinto de `CONTACT_WHATSAPP`) como alternativa. Sin cifras,
  logos ni testimonios inventados: solo lo que existe. Enlazada desde el header, `/planes`, sitemap y llms.txt.
- Slugs reservados (`app/lib/reserved-slugs.js`: `planes`, `soluciones`, `software-a-medida`, `admin`, `login`…) para que ninguna
  tienda quede tapada por una página de la app.
- Por ahora el plan solo lo asigna el admin (al crear o editar la tienda). El registro público
  arranca en Free; las tiendas que existían antes de esta feature quedaron en Max.
- **Bajar de plan no borra nada**: bloquea crear productos/categorías arriba del límite y la
  tienda pública solo muestra los primeros N productos activos y las primeras N categorías
  según su orden (el excedente queda oculto; el dashboard lo marca con "No se muestra: excede tu
  plan"). En Free, los datos extra (categorías, etiqueta, variantes, mayoreo) se conservan en la
  BD, se ocultan en la tienda y no se tocan al editar; reaparecen si el vendor vuelve a subir.

### Suscripciones (tarjetas con valores)
- Segunda modalidad de venta, mezclada con los productos en la Vitrina. Es una tarjeta prepago
  (pavos de Fortnite, puntos Amazon/Nintendo): **nombre + imagen + 1 a 3 valores**
  (monto y nombre opcional). No es el plan Free/Go de la tienda.
- Modelo: `Product.kind = 'card'` y sus valores son `ProductVariant` (precio obligatorio);
  `Product.price` guarda el valor más bajo. Por eso comparten límite de plan, orden, duplicar,
  buscador y carrito con los productos.
- Se crea y edita desde `/dashboard/products` y desde admin (mismos componentes). Disponible en
  todos los planes; en Free cuenta dentro del límite de 10 junto con los productos (se puede
  mezclar). Sin SKU ni mayoreo; categoría y etiqueta solo en Go/Max.
- La imagen no es obligatoria (igual que en los productos); sin imagen se muestra el ícono de marcador.
- Código: reglas puras en `app/lib/products.js`, lógica en `lib/services/productService.js`,
  consultas ORM en `db/queries/products.js`; las rutas API solo autorizan y llaman al servicio.
- Editar un producto ya no borra las fotos de sus variantes (se actualizan por `id`).
- **Descuento** (Go/Max, solo productos; las suscripciones no): porcentaje 1–99 por producto
  (`Product.discountPercent`) y casilla "Aplicar también al precio de mayoreo"
  (`discountOnWholesale`, la elige el vendedor). La tarjeta y el detalle muestran el precio de
  lista tachado y el que queda; el carrito calcula (cada renglón guarda precio de lista +
  porcentaje; reglas en `app/lib/pricing.js`), muestra "Ahorras $X" y WhatsApp incluye el
  descuento y el ahorro. En Free se ignora aunque llegue en la petición.
- La tarjeta de producto con variantes o suscripción abre el detalle ("Elegir") en vez de agregar
  el precio base.
- **Mayoreo desde la tarjeta** (Go/Max, productos con mayoreo y sin variantes): selector
  `Pieza | <unidad> ×N`; la unidad mayorista es editable (`Product.wholesaleUnit`: Caja, Paquete,
  Docena…; vacío = "Caja"); el precio y "Agregar" siguen a la opción elegida. Con variantes, el mayoreo
  se elige en el detalle. En el carrito la caja es un renglón distinto de la pieza (`id` con
  sufijo `_lot` y `lotSize`), así que pueden convivir. Falta contrastar con
  `ejemplo_precio_pieza_mayoreo_caja_.png`.

### Pedidos
- Al pulsar "Finalizar pedido por WhatsApp" el carrito guarda el pedido (además de abrir WhatsApp)
  y el mensaje incluye "Pedido #N". Si el guardado falla o tarda más de ~4 s, WhatsApp se abre igual
  con el mensaje de antes (sin número): la venta nunca se bloquea. El carrito no se vacía solo.
  Campo opcional "Tu teléfono" junto al nombre. Aún no hay aviso de privacidad (la app no tiene
  textos legales todavía).
- **Varios pedidos por cliente y tienda.** Los pedidos enviados desde el dispositivo se guardan como una
  LISTA por tienda (`localStorage`, clave `tiendatap_orders_<vendorId>`, `{v:2, orders}`; hasta 10, se
  borran a los 7 días; la clave antigua `tiendatap_order_<vendorId>` se migra sola; sin localStorage
  funciona en memoria durante la visita). El cajón muestra "Mis pedidos en esta tienda" con
  "#N · nombre del pedido · nombre · total · estado" (consulta `mine` de los 5 más recientes al abrir;
  un 404 lo quita de la lista) y por pedido "Editar" (carga ese pedido; el botón pasa a "Actualizar
  pedido por WhatsApp") o "Ver" (solo lectura si ya no es editable). "Hacer un pedido nuevo" siempre
  está disponible. Un carrito nuevo NUNCA se adjunta a un pedido anterior: editar o crear es siempre
  una acción explícita ("Cancelar edición" vacía el carrito sin tocar el pedido enviado).
- **Identificación.** "Pedido #N · Nombre del pedido" (campo opcional `orders.label`, 80 caracteres,
  ej. "Cena del viernes"; migración 20261204) en la lista local, el mensaje de WhatsApp y la lista y
  detalle del vendedor. La autorización sigue siendo solo el clientOrderId (nunca nombre ni número).
- **Teléfono** opcional; nada depende de él. En el detalle del vendedor/admin hay un campo editable
  "Teléfono del cliente" (PATCH, misma validación que el público); sin teléfono se oculta el botón de
  WhatsApp y se explica que el cliente escribe por WhatsApp ("busca el mensaje Pedido #N").
- **Total del mensaje.** Con respuesta a tiempo, el mensaje de WhatsApp usa el total y los precios que
  devolvió el servidor al guardar (vigentes) y el carrito se actualiza a esos precios; si el guardado
  falla, usa el total del carrito. `pricing.js` y la moneda no cambian.
- Reglas de edición (servidor, `clientEditability` en `orderService`): solo en estado `nuevo` o
  `confirmado` (confirmar es solo "ya hablé con el cliente"; al editar un confirmado vuelve a `nuevo`
  para que el vendedor lo revise), máximo 24 h desde que se creó y 20 ediciones. Si no, 409
  `not_editable` y la UI ofrece "Hacer un pedido nuevo". Cada edición recalcula precios desde la BD,
  reemplaza los renglones y deja un evento `edited` en el historial; el vendedor ve "Editado" (lista y
  detalle). Un reenvío idéntico (doble clic, reintento) no cuenta como edición.
- Pestaña **Pedidos** (entre Categorías y Perfil) en `/dashboard/orders` y
  `/admin/vendors/[id]/orders`, mismo código (`store-editor/OrdersView` → `orders/OrdersClient`).
  **Tablero Kanban por defecto** (`OrdersBoard`) con selector Tablero | Lista (preferencia en
  localStorage `tiendatap_orders_view`; la Lista `OrdersList` conserva el filtro por estado y
  "Cargar más"). Una columna por estado con el color de su insignia; Nuevo con borde naranja; los
  editados por el cliente con borde azul y "Editado hace…". Abiertos (nuevo…listo) muestran todo;
  Entregado y Cancelado los 20 más recientes por último cambio con "Ver más (N)" de 20 en 20.
  **Escritorio:** cuadrícula 3 x 2 (Nuevo | Confirmado | Preparando / Listo | Entregado | Cancelado),
  sin scroll horizontal; cada columna con altura acotada (18 rem) y scroll vertical propio.
  **Móvil:** secciones apiladas y plegables (abiertas por defecto Nuevo y Confirmado; se recuerdan en
  `tiendatap_orders_sections`); una sección plegada es destino de soltado y muestra su contador.
  **Mover = cambiar de estado, arrastrando** (`@dnd-kit/core`: sensores Mouse, Touch con pulsación
  larga de 220 ms/tolerancia 8 px —el scroll normal no se bloquea— y Keyboard: Espacio/Enter en el asa
  ⠿, flechas para elegir columna, Espacio suelta, Esc cancela, con anuncios aria en español),
  tarjeta flotante (`DragOverlay`), auto-scroll de la página y de las columnas, columna destino
  resaltada, soltar fuera = cancelar. Respaldo accesible: menú "⋯" de la tarjeta (select nativo:
  "Avanzar a…" / "Mover a…"). Actualización optimista; si el PATCH falla se deshace y se avisa
  (aviso flotante, no desplaza el tablero). El refresco (~30 s) no corre mientras se arrastra o se
  guarda un movimiento. Clic en la tarjeta abre el detalle (hoja lateral: cliente + WhatsApp/teléfono
  editable, productos, estado, nota interna, historial, copiar resumen). La pestaña muestra cuántos
  están en `nuevo`.
- **Búsqueda** (tablero y lista): campo arriba de Pedidos (retraso de ~300 ms) por # de pedido (`#12` o `12`),
  cliente, nombre del pedido, teléfono (literal y solo dígitos) y nombre de producto. Es en servidor:
  `GET .../orders?board=1&q=…` y `GET .../orders?q=…` (retrocompatibles), texto saneado (sin caracteres
  de control, máx. 60), `%`/`_`/`\` escapados y todo parametrizado (operadores de Sequelize y
  `replacements`, nunca SQL concatenado). Con búsqueda el tablero muestra solo coincidencias, también en
  Entregado/Cancelado, y los contadores de columna cuentan coincidencias (`matchCounts`; `counts` sigue
  siendo el real y es el que alimenta la pestaña). Misma autorización por `vendorId` para vendedor y admin.
- **Orden y tiempo de espera:** Nuevo, Confirmado y Preparando van MÁS ANTIGUO primero (lo que más lleva
  esperando, arriba); Listo, Entregado y Cancelado, lo más reciente primero. La vista Lista no cambia.
  Cada tarjeta en espera muestra "hace 25 min" con acento ámbar y rojo al pasar los umbrales de
  `ORDER_WAIT_THRESHOLDS_MIN` (`app/lib/order-status.js`: Nuevo 15/60 min, Confirmado 30/120,
  Preparando 45/180; fáciles de cambiar). Nunca solo color: lleva icono, texto y texto para lectores.
- **Avisos al vendedor (v1, sin servicios externos):** mientras CUALQUIER pestaña de Editar tienda esté
  abierta (`OrderAlerts`, montado en `VendorTabs`) se consulta `GET .../orders?summary=1` cada ~15 s
  (60 s con la pestaña oculta); devuelve contadores, `serverNow` y los últimos pedidos en `nuevo` con su
  actividad (alta o última edición del cliente). Un pedido avisa una sola vez: el último momento visto se
  guarda en localStorage por tienda (`tiendatap_orders_seen_<vendorId>`; la primera vez no avisa de lo
  que ya existe). Mover un pedido de estado no genera avisos. Qué pasa: (a) tono corto por Web Audio
  (solo después de un gesto del usuario; nuevo = 2 tonos, editado = 1), (b) título "(2) Pedidos · …" si la
  pestaña no está al frente, (c) notificación del navegador si el usuario la activó y no está mirando el
  panel, (d) aviso en pantalla, destello del contador de la pestaña Pedidos y tarjeta resaltada
  ("Recién llegado" / "Recién actualizado"); un pedido editado avisa como "Pedido #N actualizado". El
  control **Avisos** (campana, en el encabezado de Pedidos) activa/desactiva sonido (por defecto sí) y
  notificaciones (por defecto no); el permiso del navegador se pide SOLO al activarlas. Preferencias en
  localStorage `tiendatap_order_alerts`.
- **Fase 2 (pendiente, no implementada):** Web Push con service worker para avisar con el panel cerrado, y
  avisos por correo o WhatsApp al vendedor. Hoy los avisos solo funcionan con el panel abierto.
- Estados (`app/lib/order-status.js`): nuevo → confirmado → preparando → listo → entregado, y
  cancelado; el vendedor/admin puede pasar de cualquiera a cualquiera y cada cambio queda en el
  historial (`order_status_events`, con `kind` 'status' | 'edited'). `GET .../orders?board=1` (retrocompatible)
  devuelve `{columns, counts, limits, openTruncated}` para el tablero (`entregadoLimit`/`canceladoLimit`).
- Tablas: `orders` (consecutivo `number` por tienda, `clientOrderId` único por tienda, `label`,
  `editCount`, `lastEditedAt`), `order_items` (foto del producto al pedir), `order_status_events`.
- API pública (sin sesión): `POST /api/vendors/[slug|id]/orders` crea (con un clientOrderId que ya
  existe se trata como edición/reenvío), `PUT` solo edita (404 si no existe en esa tienda) y
  `GET .../orders/mine` (cabecera `x-client-order-id`) devuelve solo `{number, status, total, editable}`.
  POST/PUT responden `{id, number, status, total, lines}` (total y renglones ya recalculados).
  Nunca confía en precios del cliente (los recalcula con `app/lib/pricing.js` y las reglas del
  plan), valida que los productos sean de esa tienda y estén activos y visibles, y limita por IP y tienda (en
  memoria: se reinicia con el servidor y no se comparte entre instancias): crear 8 por 10 min,
  editar (PUT) 30 por 10 min, con topes globales por IP aparte. La autorización para
  editar es conocer el clientOrderId (UUID aleatorio) de esa tienda. Gestión con sesión en
  `/api/vendors/[id]/orders[/orderId]` (vendedor) y `/api/admin/vendors/[id]/orders[/orderId]`
  (admin); lógica en `lib/services/orderService.js`.
- Pendiente: política de retención/borrado de datos personales (nombre, teléfono, dirección), aviso
  de privacidad, notificación al vendedor (hoy solo ve el contador al abrir el panel), límites de
  pedidos por plan (no hay). El cajón muestra precios viejos hasta la respuesta del servidor; el servidor siempre
  recalcula con los vigentes. Cambiar el teléfono desde el panel no deja evento en el historial.

### Admin (`/admin`)
- CRUD de vendors (crear, editar, ver detalle).
- CRUD de categorías globales, asociables a vendors.
- Activar/desactivar vendor (`isActive`).
- Categorías por tienda (`/admin/vendors/[vendorId]/categories`): crear, reordenar, **editar**
  y **eliminar** — misma UI (`SortableCategoryList`) y mismas capacidades que el dashboard de
  vendor, antes solo tenía reorder.

### Primeros pasos y asistente Tapi
- Tiendas que se registraron solas ven en Productos "¿Cómo quieres armar tu tienda?": **con Tapi**
  (chat) o **yo solo** (lista de pasos calculada con sus datos: 3 productos con foto, frase, logo,
  categorías si el plan las trae, compartir).
  Estado en `Vendor.onboardingStatus`; se puede ocultar y volver a ver desde Perfil.
- **Tapi**: bolita flotante en el panel del vendedor (no en el admin ni en la tienda pública). Ventana
  con Tapi arriba y chat abajo; en escritorio parte la pantalla con ancho ajustable, en celular es
  hoja inferior. Es el **Tapi 3D de los videos**, pre-renderizado (`public/tapi/`, 4 colores × 6
  prendas; ~7 KB el cuadro fijo, ~120 KB el loop que solo carga la ventana). Tocar a Tapi muestra un
  lápiz para cambiarle nombre, color y ropita (`Vendor.assistantLook`). Se oculta y regresa desde Perfil (`Vendor.assistantEnabled`).
- Usa el Qwen propio (Ollama) desde el servidor y las **mismas herramientas del MCP** (`lib/tools`).
  Leer lo hace solo; **cualquier cambio se propone y el usuario lo confirma** con botones (propuesta
  firmada; repetirla no duplica). Si Ollama no responde, Tapi lo dice y el panel sigue igual.
- Tapi guía en orden (logo → productos → fotos → frase → compartir; logo y fotos se suben en el chat y se pueden dejar para después). Lo común no depende del modelo: botones fijos «Nuevo producto», «Subir foto», «Mi logo», «Mi frase» (y escribirlo, p. ej. "quiero subir otro producto") abren tarjetas que actúan directo con `/api/assistant/quick` (mismas herramientas del MCP); las frases que propone Tapi se eligen tocándolas. Si el modelo dice que hizo algo sin hacerlo, o pide permiso con palabras, el servidor descarta esa respuesta y lo corrige. Frases: tarjeta con 3 opciones de una consulta aparte (`/api/assistant/slogans`). Memoria interna: plática por tienda en `assistant_conversations` y notas en `vendors.assistantNotes` (ver `docs/AUTOSERVICIO.md`), propone frases según lo que
  vende, pide la foto de cada producto nuevo con un botón dentro del chat (`/api/assistant/upload`,
  misma validación que el MCP), duplica productos y, si el plan trae pedidos, los revisa y cambia
  su estado.

### Dashboard de vendedor (`/dashboard`)
- CRUD de productos: crear, editar, **duplicar**, **habilitar/deshabilitar**.
- Variantes de producto (nombre, precio opcional, foto opcional) — ver `Pendientes`.
- Precio mayoreo a nivel de producto (precio unitario, cantidad mínima, descripción).
- CRUD de categorías propias del vendor, con reorder (drag & drop, `position`), **editar**
  (nombre/slug) y eliminar.
- Etiqueta de producto (`badge`: nuevo / oferta / premium / más vendido), seleccionable al
  crear o editar producto, se refleja en la tienda pública.
- Reorder de productos, incluido reorder por categoría (`SortableProductsByCategory`).
- Configuración de tienda: logo, slogan, **giro**, colores de tema, región, teléfono de WhatsApp.
  Las palabras de búsqueda (`tag1`/`tag2`) solo las edita el admin.
- Toggle online/offline de la tienda (`isOnline` + `OnlineToggle`, `OnlineIndicator` en público).

### Tienda pública (`/[slug]`)
- Header de tienda tipo "perfil" (referencia: apps de red social) — logo, nombre, slogan,
  indicador online, botón de **ubicación** (popover con ciudad/estado desde config, solo si
  el vendor los llenó), botón "Mensajes" (WhatsApp) y like con contador.
- Catálogo (`CategoryFilterBar`): buscador con **autocompletado** (dropdown de hasta 6
  sugerencias con foto/nombre/precio, debounce 300ms, endpoint
  `/api/vendors/[vendorId]/products/search`), botón "Categorías" que despliega/colapsa los
  chips de categoría, y orden "Relevancia" (más reciente / precio asc / precio desc).
- Cards de producto (`PublicProductCard`): badge de etiqueta (nuevo/oferta/premium/más
  vendido) sobre la imagen, botón "+ Agregar" junto al precio (mismo lugar en todas las
  cards del grid — la columna de texto usa `flex-1` para que precio/botón queden siempre
  alineados aunque un producto tenga descripción y otro no), indicador de precio por
  mayoreo si aplica.
- Detalle de producto (`ProductDetailSheet`) con lightbox de imágenes, selección de variante,
  precio mayoreo con desglose de lote.
- Carrito de invitado (`CartProvider`, `CartDrawer`) persistente por `guestKey`.
- Checkout por WhatsApp: genera link `wa.me` con el pedido formateado.
- Sistema de likes por vendor (`VendorLike`, fingerprint + IP, sin cuenta requerida).
- Dark mode con `ThemeSwitcher`.

### SEO y visibilidad en buscadores / IA
- Metadatos globales en `app/layout.js` (datos en `app/lib/site.js`): título con marca y servicio,
  plantilla "Página | TiendaTap", Open Graph, `metadataBase` desde `NEXTAUTH_URL`.
- Home: canónica, `h1` para vendedores (igual que el título) y datos estructurados `Organization`,
  `WebSite` (búsqueda), `WebApplication` (planes con precio), `FAQPage` (de `app/lib/home-faq.js`) e
  `ItemList` de las tiendas mostradas. El logo del header ya no es `h1`.
- `/planes`: `SoftwareApplication` con los precios de cada plan + `FAQPage`.
- Tiendas: título "Nombre | TiendaTap", canónica, tipo de schema.org según el giro
  (`FoodEstablishment`, `Florist`…; sin giro, `Store`) con región, descripción con giro y lugar, y un pie "Tienda creada con
  TiendaTap · Crea la tuya gratis" que enlaza a la home (refuerza la marca).
- `/robots.txt` y `/sitemap.xml` (home, planes, registro y tiendas activas) generados por la app;
  `/llms.txt` (dinámico) con el resumen del servicio, giros, preguntas frecuentes y el directorio
  de tiendas por giro (sin demos ni ocultas) para asistentes de IA.
- Fuera del código (pendiente del dueño): Google Search Console y Bing Webmaster Tools (enviar
  sitemap), redirigir `www` en Cloudflare, decidir si permitir `GPTBot`/`ClaudeBot` (hoy Cloudflare
  los bloquea con 403) y presencia de marca en otros sitios.

### Imágenes (subida y estandarización)
- Todo archivo subido (fotos de producto, de variante y logos) pasa por `lib/services/imageService.js`:
  máximo **10 MB** (si pesa más se rechaza sin procesarlo, también por el encabezado
  `Content-Length`), se verifica que sea una imagen real (JPG, PNG, WebP, AVIF o GIF; SVG y archivos
  falsos se rechazan) y se normaliza con `sharp`: orientación EXIF corregida, metadatos (GPS
  incluido) eliminados, lado máximo **2048 px** sin agrandar las pequeñas y **WebP calidad 85**.
- Fotos de producto: se guarda `<nombre>_full.webp` y una miniatura `<nombre>_thumb.webp` (600 px,
  calidad 80) que usan la tarjeta, el dashboard y el buscador; el detalle y el lightbox cargan la
  completa. Logos: PNG de 512 px (conserva la transparencia y se ve bien al compartir el enlace).
- Los formularios de producto avisan del límite **antes** de crear o guardar (así no queda un
  producto a medias) y muestran el error de la API si una imagen es rechazada.
- **iPhone (HEIC):** `sharp` no trae el decodificador HEVC, así que el servidor rechaza HEIC. Para
  que no sea un problema, los formularios usan `ImageFileInput`, que convierte el HEIC a JPG en el
  navegador al elegir la foto (Safari sabe decodificarlo; reduce a 2048 px) y avisa si el
  navegador no puede. Si en producción llegara HEIC por otra vía, la alternativa es decodificarlo
  en el servidor con un paquete aparte.
- Menos de 500 px no se bloquea: la API responde `warnings`. Las imágenes anteriores no se tocan
  (sin miniatura se sirven tal cual). Los parámetros viven en `IMAGE_PRESETS`.
- `sharp` es dependencia declarada (`package.json`); antes solo venía como opcional de Next.

### Infra / calidad
- Migraciones Sequelize incrementales (`db/migrations/`), una por cambio de esquema.
- `revalidatePath` aplicado tras mutaciones (categorías, productos, reorder) para evitar
  caché stale en la tienda pública.

## Pendientes / decisiones abiertas

- **Mayoreo por variante**: no implementado, pospuesto hasta que un cliente lo pida. Hoy el
  mayoreo aplica al precio base del producto sin importar la variante seleccionada; el vendedor
  puede aclarar condiciones por variante en el campo de descripción. Ver detalle técnico en
  el modelo `ProductVariant` y `ProductDetailSheet.js` si se retoma.
- **Cobro**: por ahora el Plan Go se paga por **transferencia** y se activa a mano; a futuro será
  con **Mercado Pago** (sin integrar). El video de tu tienda ($299) se cobra por fuera de la app, con un link de
  pago del dueño (tarjeta o transferencia).
- **Pagos in-app**: pendiente e idea futura NO anunciada (nada público debe prometerla). Podría
  servir para cobrar la suscripción a los vendors y que los clientes del vendor paguen con tarjeta. Hoy el plan se cambia manualmente desde admin.
- **Comisiones por pago in-app**: se planea cobrar comisión por esas ventas (por definir). Mientras tanto, no prometer "sin comisiones" en textos, SEO ni `llms.txt`.
- **Vencimiento de la suscripción (Go mensual, Max anual)**: la fecha ya se guarda; falta lo que pasa con ella, que
  va junto con los pagos: 5 días antes de que termine hay que avisar al vendor y pedirle que
  registre sus datos de pago, y decidir qué pasa si no paga. Las tiendas legadas (las que existían al lanzar los planes, 2026-10-12) se quedan en Max
  y su primer año vence el **2027-10-12**; no se les baja de plan.
- **Autoservicio** (`docs/AUTOSERVICIO.md`): falta configurar Resend (cuenta, dominio y variables) y
  `OLLAMA_URL` en producción; después, cobro con Mercado Pago desde el panel. Invitación por correo
  desde el admin: pospuesta (hoy el admin pasa las credenciales).
- (agregar aquí lo que vaya surgiendo)

## Changelog reciente

- **2026-12-25** — **Video de tu tienda en lugar del armado:** la oferta de pago único ya no es armar la
  tienda sino un video vertical de la tienda real + 1 mes de Go de regalo ($299, `VIDEO_PACK`), en home,
  `/planes`, preguntas frecuentes, Tapi público, `llms.txt` y datos estructurados. La tienda de muestra de la
  home fija `carnitas-vecino` (si no califica, rota como antes) y nunca enseña productos con precio 0.
- **2026-12-23** — **Registro dentro del chat de Tapi (home)** (`app/components/home/ChatSignup.js`): "Crear mi
  tienda gratis" en el chat, o escribir "quiero crear mi tienda", abre una tarjeta (negocio, WhatsApp, correo)
  y luego la del código; usa el mismo registro y la misma confirmación. Al entrar, lo que contó en la home pasa
  a las notas del Tapi del panel (`/api/assistant/handoff`, una vez y solo recién creada la tienda).
- **2026-12-23** — **Registro sin contraseña y entrar con código** (ver `docs/AUTOSERVICIO.md`): el registro
  ya no pide contraseña y entra directo al panel; iniciar sesión es con código de 6 números al correo
  (15 minutos) y la contraseña queda como opción.
- **2026-12-23** — **Periodo de armado de Tapi:** en las primeras 2 semanas desde que se crea la tienda,
  200 mensajes por semana sin importar el plan (`TAPI_SETUP_DAYS`/`TAPI_SETUP_WEEKLY` en `app/lib/plans.js`),
  para armar la tienda completa; después 60 (Free) o 400 (Go). Tapi público: 10 preguntas al día por IP.
- **2026-12-23** — Las tiendas con "demo" en el nombre (muestras para prospectos) no salen en el directorio
  de la home ni cuentan en sus filtros; siguen abiertas con su enlace.
- **2026-12-23** — **Límite semanal de Tapi en el panel** (`lib/assistant/usage.js`, tabla `assistant_usage`,
  `tapiWeekly` en `app/lib/plans.js`): Free 60 y Go/Max 400 mensajes por semana (lunes a domingo, hora de
  México). Cada respuesta de Tapi cuenta; si no pudo responder, no se cobra. Conteo atómico en la base.
  Quedan ≤10 → aviso en el chat; al acabarse, tarjeta con la fecha en que se renueva y, en Free, "Ver el
  Plan Go". El límite se muestra en `/planes`, la home, las preguntas frecuentes y `llms.txt`.
- **2026-12-23** — **Tapi público en la home** (`app/api/assistant/public`, `lib/assistant/publicTapi.js`,
  `app/lib/public-tapi.js`, `app/components/home/PublicTapi*.js`): chat sin cuenta y sin herramientas que
  resuelve dudas y lleva a registrarse (adentro ayuda el Tapi del panel); armado $299 y Plan Go por WhatsApp.
  Preguntas comunes con respuesta fija (sin modelo). Contexto acotado: últimos 8 mensajes, 500 caracteres
  cada uno, 3000 en total, respuestas de 220 tokens; a los 10 mensajes cierra invitando a registrarse.
  Límites por IP: 5/min y 15/día → WhatsApp; máximo 2 pláticas públicas a la vez para no frenar a los
  vendedores. Si Tapi está ocupado o apagado, contesta con la pregunta frecuente más parecida. No se guarda.
- **2026-12-23** — home para vendedores (rama `feat/home-vendedores`): portada con Tapi (asistente con
  IA) armando una tienda en un celular, la oportunidad, lo que hace Tapi, cómo llegan los pedidos (tienda
  real + mensaje de WhatsApp), 3 pasos, directorio, planes, preguntas frecuentes y cierre. **Giros fijos**
  (`app/lib/business-types.js`, columna `vendors.businessType`): filtros de la home, selector en Perfil,
  paso de primeros pasos, Tapi y herramientas MCP; la migración adivina el giro de las tiendas existentes.

- **2026-12-22** — autoservicio (rama `feat/autoservicio`, sin desplegar): registro con el mismo motor
  que el admin, verificación de correo con Resend, entrar con enlace y recuperar contraseña, primeros
  pasos y el asistente Tapi (Qwen) personalizable.
- **2026-12-14** — logo nuevo: Tapi en naranja plano y «tiendatap» en naranja en el encabezado;
  favicon, icono de Apple e imagen para compartir usan la foto de perfil de las redes.
- **2026-12-14** — Plan Go ($79 al mes) sustituye a Plus y Max; armado opcional de $299; el tablero
  de pedidos pasa a ser de pago.
- **2026-10-27** — suscripciones (tarjetas con valores), servicio de productos, variantes que
  conservan su foto al editar, botón Planes del header en `outline`.
- **2026-10-12** — planes de suscripción Free / Plus / Max con límites de productos, categorías
  y funciones de producto; el admin asigna el plan y su vencimiento anual; página `/planes`.
- **2026-10-12** — SEO: metadatos, datos estructurados, sitemap, robots, `llms.txt` y enlace a
  TiendaTap en el pie de cada tienda.

- **2026-08-20** — ajustes de feedback en el catálogo público: tab Vitrina solo con ícono
  (sin texto), botón de agregar vuelve a "+ Agregar" junto al precio (no flotante sobre la
  imagen, así lo prefieren los clientes), y alineación consistente del botón entre cards
  con/sin descripción.
- **2026-08-19** — rediseño del catálogo público (header tipo perfil, tabs Vitrina/
  Presentaciones, buscador con autocompletado, orden, badges de producto, agregar rápido);
  paridad de edición/eliminación de categorías entre admin y vendor.
- **2026-08 (`bb5d743`)** — eliminación de categorías.
- **2026-08 (`8081768`)** — variantes de producto, precio mayoreo, fix de lightbox y layout desktop.
- **2026-08 (`614da16`)** — estado de vendedor (online/offline), habilitar/deshabilitar y
  duplicar producto en el dashboard.
- **2026-08 (`3bc2c82`)** — detalle de producto (`ProductDetailSheet`).
- **2026-08 (`dfc0255`)** — sistema de likes.
- Antes de esto: MVP de backend (auth, catálogo, carrito de invitado, checkout por WhatsApp,
  upload de imágenes) y refactor de frontend a shadcn/ui + Tailwind + dark mode.
