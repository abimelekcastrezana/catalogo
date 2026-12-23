# Autoservicio de TiendaTap

Rama `feat/autoservicio` (sin commits ni despliegue a propósito: se revisa y se prueba en local
primero). Decisiones tomadas con el dueño el 2026-12-22.

## Qué se logra

1. **Nosotros seguimos creando tiendas** desde el admin igual que siempre (y por el MCP).
2. **Cualquiera se crea su tienda solo**: registro → código al correo → elige "con Tapi" o "yo solo".
3. **Tapi** (el asistente, con el Qwen propio) ayuda a armarla usando las mismas reglas del backend.

## Reglas que no se rompen

| Regla | Cómo se cumple |
|---|---|
| Un solo motor de creación | `createStore()` (`lib/services/vendorService.js`). Antes el registro público tenía su propia copia; ahora llama al mismo. |
| Saber quién creó cada tienda | `vendors.creationSource`: `self` (registro), `admin` (panel), `agent` (MCP). Las tiendas que ya existían quedan en NULL. El origen lo pone el servidor; nunca sale del body. |
| El registro no puede elegir plan | El registro arma el objeto con solo nombre, slug, WhatsApp, país, correo y contraseña. Probado: mandar `"plan":"max"` crea Free. |
| Sin tiendas duplicadas | Slug y correo se revisan antes (correo sin distinguir mayúsculas) y la base de datos frena dos altas simultáneas (índice único → 409, no 500). Un usuario = una tienda (`users.vendorId`), como hoy. |
| Nadie toca tiendas ajenas | Todas las rutas nuevas sacan la tienda de la sesión (`/api/onboarding`, `/api/assistant/*`); no reciben ids de tienda. Tapi usa `executeTool` con `scope: 'vendor'`, que ignora cualquier tienda en los argumentos. |
| El admin no pasa por primeros pasos | Solo `self` arranca en `onboardingStatus = 'pending'`. `admin`, `agent` y las anteriores: NULL (no ven nada). |
| Lo existente no cambia | Admin y dueño editan como siempre, sin importar quién la creó. Cuentas del admin y anteriores **entran sin verificar el correo**; confirmarlo es opcional. |
| Un solo sistema de sesión | Mismo NextAuth (JWT). Se agregó un segundo `CredentialsProvider` (`login-link`) para entrar con enlace: misma sesión y mismos roles. |

## Flujos

```mermaid
flowchart TD
  subgraph A[Flujo A: admin]
    A1[Admin crea tienda en /admin o por MCP] --> A2[createStore source=admin/agent]
    A2 --> A3[Tienda lista, sin primeros pasos]
    A3 --> A4[Admin le pasa correo y contraseña al cliente]
    A4 --> A5[Cliente entra con contraseña, como hoy]
    A5 -. opcional .-> A6[Perfil: Confirmar mi correo]
    A6 --> A7[Ya puede entrar con enlace y recuperar contraseña]
  end
  subgraph B[Flujo B: autoservicio]
    B1[/register: nombre, WhatsApp, correo, sin contraseña/] --> B2[createStore source=self]
    B2 --> B3[Código de 6 dígitos por Resend]
    B3 --> B4[Panel: Confirma tu correo]
    B4 --> B5{¿Cómo la armas?}
    B5 -->|Con Tapi| B6[Chat: Tapi propone, el usuario confirma]
    B5 -->|Yo solo| B7[Lista: logo, 3 productos con foto, frase, compartir]
    B6 --> B8[Panel normal]
    B7 --> B8
  end
```

```mermaid
sequenceDiagram
  participant U as Navegador
  participant S as TiendaTap (servidor)
  participant O as Ollama (Qwen, red local)
  U->>S: POST /api/assistant/chat (plática en texto)
  S->>O: /api/chat con herramientas (solo desde el servidor)
  O-->>S: texto o llamadas a herramientas
  S->>S: leer (get_store, list_products…) se ejecuta solo
  S-->>U: texto en streaming + propuesta firmada (si hay cambios)
  U->>S: POST /api/assistant/confirm (token) al tocar "Sí, hazlo"
  S->>S: verifica firma, tienda y usuario → executeTool (mismas reglas que el MCP)
```

## Conflictos posibles y su solución

| Escenario | Riesgo | Solución |
|---|---|---|
| El admin creó la tienda con `juan@x.com` y Juan intenta registrarse con ese correo | Que se "adueñe" de la tienda o se duplique | El registro responde "Ya hay una cuenta con ese correo. Inicia sesión". No hay reclamo automático por correo coincidente. |
| Recién registrado sin contraseña | Que no pueda entrar al panel | El registro devuelve un token `signup` de un uso (5 min) y la página entra con el proveedor `signup`; el correo se confirma después con el código de siempre. Si se sale, entra con código al correo. |
| El admin tecleó mal el correo | Un enlace de acceso a ese buzón le daría la tienda a un desconocido | Enlaces de entrar y recuperar **solo a correos verificados**. Sin verificar: solo contraseña, como hoy. |
| Dos registros al mismo tiempo con el mismo slug o correo | Duplicado o error 500 | Índice único + conversión a 409. |
| `Juan@x.com` y `juan@x.com` | Dos cuentas del mismo buzón | Comparación sin mayúsculas al registrar y al entrar. |
| El usuario confirma dos veces la misma propuesta de Tapi | Productos duplicados | Cada "crear" lleva `requestId` derivado de la propuesta; el motor de herramientas devuelve lo ya creado. Probado: 2 productos, no 4. |
| Alguien cambia la propuesta en el navegador (precio, tienda) | Ejecutar algo distinto a lo mostrado | Propuesta firmada con HMAC (`JWT_SECRET`); al confirmar se verifica la firma, la tienda y el usuario de la sesión. Probado: firma alterada → rechazada. |
| Un correo que "abre" enlaces solo (antivirus de Outlook) | Gastar el enlace antes que el usuario | `/login/enlace` no usa el token al cargar; se usa hasta que el usuario toca "Entrar". |
| Ollama apagado o la red caída | El panel se traba | Tapi responde "Ahorita no puedo pensar bien…" y todo lo manual sigue igual. Sin `OLLAMA_URL`, la bolita ni aparece. |

## Qué hay que configurar antes de subir

Variables nuevas (en el `.env` de producción, que no se lee desde aquí):

| Variable | Para qué | Ejemplo |
|---|---|---|
| `RESEND_API_KEY` | Mandar correos | `re_…` (de resend.com) |
| `EMAIL_FROM` | Remitente; el dominio debe estar verificado en Resend | `TiendaTap <hola@tiendatap.com>` |
| `OLLAMA_URL` | Dónde está Ollama, por IP de la red local | `http://192.168.1.X:11434` |
| `OLLAMA_MODEL` | Opcional; por defecto `qwen3.5-9b-64k` | |

- **Resend**: crear cuenta, agregar `tiendatap.com` y poner en el DNS los registros que da (SPF, DKIM)
  para no caer en spam. Sin `RESEND_API_KEY`, en local el correo se imprime en la consola del servidor;
  en producción no se manda y queda registrado el error.
- **Ollama**: reservar la IP del ai-server en el módem (que no cambie) y que Ollama acepte conexiones
  solo de server-gatuno. Nunca exponerlo a internet: no tiene contraseña.
- **Migración**: `npm run migrations:run` (`db/migrations/20261222-autoservicio.js`). Solo agrega
  columnas y una tabla; se revierte con `migrations:revert`. Probada ida y vuelta en local.

### Ajustes del modelo
El `qwen3.5-9b-64k` trae `presence_penalty 1.5`, que lo hacía inventar productos y precios. TiendaTap
manda `presence_penalty: 0` y `temperature: 0.3` en cada llamada (sin cambiar el modelo). No manda
`num_ctx`: si fuera distinto al del modelo, Ollama lo recargaría y sacaría de memoria al que ya está.

## Archivos

- Base de datos: `db/migrations/20261222-autoservicio.js`, `db/models/authToken.js`, campos nuevos en `user.js` y `vendor.js`.
- Acceso: `lib/auth/tokens.js` (códigos y enlaces de un uso, solo el hash), `lib/services/accountService.js`,
  `lib/email/` (Resend + plantillas), `app/api/auth/{register,slug,verify-email,login-link,password}`,
  `app/login/{page,enlace,recuperar}`, `app/register/page.js`, `app/components/store-editor/VerifyEmailScreen.js`.
- Primeros pasos: `lib/services/onboardingService.js`, `app/api/onboarding`, `app/components/onboarding/`.
- Tapi: `lib/assistant/` (Ollama, herramientas reducidas, propuestas firmadas, turno), `app/api/assistant/{chat,confirm,settings,upload}`,
  `app/components/tapi/` (`TapiAvatar`, `TapiDock` = bolita, `TapiPanel` = ventana; se descarga al abrir).
- Tapi 3D: `public/tapi/<color>-<ropa>[-fijo].webp`, generados con `~/Documents/videos/tapi-web` (mismo modelo de los videos).
- Perfil: `app/components/store-editor/AccountCard*.js` (correo, Tapi, primeros pasos).

## Pruebas hechas en local (2026-12-22)

- Registro: contraseña corta rechazada; `plan:max` ignorado (queda Free, `self`, `pending`); correo repetido en otras mayúsculas rechazado.
- Login con el correo en otras mayúsculas: entra.
- Verificación: código incorrecto → "Ese código no es"; correcto → entra al panel. Se encontró y corrigió un error mío (el código se gastaba sin verificar el correo).
- Enlace para entrar: funciona una vez; la segunda, rechazado; a un correo sin verificar no se manda nada.
- Recuperar contraseña: el enlace cambia la contraseña y luego deja de servir.
- Cuenta del admin y cuenta anterior sin verificar: entran directo al panel, sin pantalla de código ni primeros pasos; Perfil muestra "Sin confirmar" con botón opcional.
- Tapi con Qwen real (por Tailscale desde la Mac): "vendo pastel de chocolate a 350 y galletas a 80" → propone los 2 productos con su precio; confirmar los crea; confirmar otra vez no duplica; firma alterada y sin sesión, rechazadas; queda en `api_audit` como `agent` / `tapi:<usuario>`.
- Capturas: registro, código (oscuro), primeros pasos, Tapi en celular (hoja) y escritorio (pantalla partida), editor de Tapi (oscuro), accesorios, Perfil.
- Segunda vuelta (Tapi 3D, fotos y guía): crear 2 productos → aparecen sus botones "Subir foto"; subir funciona, la 3.ª foto se rechaza, el producto de otra tienda da "no encontrado" y sin sesión, 401; logo desde el chat; frase: propone 3 según lo que vende y "la 2" la propone para confirmar; plan Free + pedidos → explica que Go los trae; nombre/color/ropita se guardan.
- `next build` sin errores.

## Cómo probarlo mañana en local

1. `docker start catalogo_devcontainer-db-1` y `npm run migrations:run`.
2. `OLLAMA_URL=http://100.91.226.88:11434 npm run dev` (por Tailscale desde la Mac; en producción será la IP local).
3. Registrarse en `/register`: el código sale en la terminal del servidor (`[correo de prueba]`).
4. Elegir "Con Tapi" y pedirle productos; o "Yo solo" y seguir la lista.
5. Entrar con una tienda vieja o creada por el admin: no debe cambiar nada.

Datos de prueba que quedaron en la BD local: tiendas `prueba-auto` y `dulce-tentacion-prueba`
(cuentas `prueba-auto@example.com` / `nueva12345` y `prueba-verifica@example.com` / `12345678`).
Se pueden borrar al terminar de revisar.

## Memoria de Tapi (interna)

- **Lo que sabe de la tienda** se arma en cada mensaje desde la base de datos (nombre, frase, logo, plan, productos con/sin foto, pasos pendientes).
- **La plática** se guarda por tienda en `assistant_conversations` (últimos 40 mensajes, solo campos conocidos) para seguirla en otro dispositivo; el navegador guarda una copia para pintar al instante.
- **Notas de la tienda** (`vendors.assistantNotes`, máx. 600 letras): después de cada mensaje que habla del negocio, una consulta corta aparte al modelo saca el dato duradero (giro, a quién le vende, tono) y lo guarda; Tapi no decide guardarlo. Se ven y corrigen en la ventana de personalizar a Tapi. Se usan en el chat y al proponer frases.
- Nada de esto va al cerebro ni a servicios externos.

## Pendiente

- Configurar Resend y `OLLAMA_URL` en producción (ver arriba).
- **Cobro desde el panel** (Mercado Pago): siguiente fase, para que la gente contrate y pague sola.
- Correos de seguimiento con Resend en el tono de Tapi ("¡Vamos con tu primer producto!", recordar fotos o frase pendientes) para quien no terminó los primeros pasos.
- Invitación por correo desde el admin (opcional, hoy el admin pasa las credenciales).
- Que Tapi *vea* la foto y proponga nombre y descripción (el Qwen tiene visión) y plantillas por giro.
- Combinar modelos (no reemplazar): cada tarea con el que mejor la haga (chat rápido, frases/visión con otro). Todo lo que habla con el modelo vive en `lib/assistant/ollama.js`.
- El límite de peticiones vive en memoria (como el resto de la app): se reinicia al desplegar.

## Entrar con código (2026-12-23)

- **Registro sin contraseña:** nombre, dirección, WhatsApp y correo. La cuenta guarda una contraseña al azar
  que nadie conoce; quien quiera una la crea con "¿La olvidaste o no tienes?" (`/login/recuperar`).
- **Iniciar sesión:** lo principal es un código de 6 números al correo (`/api/auth/login-code`, proveedor
  `email-code`, propósito `login_code`, vence en 15 minutos, 5 intentos). La contraseña sigue como opción y
  el enlace al correo de antes sigue funcionando en `/login/enlace`.
- **A quién se manda código:** correos confirmados, o tiendas de registro propio (el correo lo escribió el
  dueño). A las cuentas que creó el admin sin confirmar no se les manda nada, igual que el enlace.
- Escribir el código bien confirma el correo. El campo se llama `otp` porque NextAuth reserva `code`.
- Límites: 6 códigos por IP y 3 por correo cada 10 minutos.

