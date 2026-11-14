> **Documento de diseño original del sistema de reservas.** La implementación real es Astro (no Next.js); ver
> `src/lib/booking/` y `CLAUDE.md`. Se conserva como referencia de producto (fases, flujo y modelo de datos).

# SPEC — Sistema de Reservas · María Kokulina
### Especificación de construcción para Claude Code

> **Cómo usar este documento:** guárdalo en la raíz del repo como `SPEC.md`. Construye **por fases** (sección 11), no todo de golpe. Prompt inicial sugerido para Claude Code al final (sección 14).

---

## 0. Objetivo

Sistema de reservas web para una fotógrafa basada en la Costa del Sol, multilingüe (ES / EN / RU), **mobile-first** (la mayoría del tráfico llega desde el link de la bio de Instagram). Sustituye el formulario de contacto manual por un flujo de auto-reserva, y enruta automáticamente según el tipo de sesión.

Dos públicos, dos lógicas:
- **Sesiones transaccionales** (familia, embarazo, retrato, mini sesión, comercial pequeño): reserva self-service y pago en ~3 minutos.
- **Bodas (consultiva):** reserva + **llamada de conexión** que María ofrece automáticamente al reservar, para conocerse antes del día. Con opción de "hablar antes de reservar" para leads más fríos.

---

## 1. Principios de arquitectura (qué construir vs qué delegar)

**Construir a medida** (esto es lo que da control de diseño y experiencia):
- Las pantallas del flujo de reserva (UX).
- La capa de orquestación: enrutado por tipo de sesión, estados de la reserva, disparo de automatizaciones.
- Panel de administración mínimo para María.

**Delegar (NO reconstruir desde cero):**
- **Pagos / SCA / 3DS / IVA** → Stripe.
- **Disponibilidad, calendario, generación de link de vídeo** → Cal.com.
- **Firma de contrato** → Documenso (open source) o pad de firma + PDF (MVP).
- **Galerías de entrega** → Pixieset / Pic-Time (integración o handoff, no se construye).

Regla de oro: si es regulado o es infraestructura comoditizada, se integra. Lo único propietario es la experiencia.

---

## 2. Stack tecnológico

| Capa | Elección | Notas |
|---|---|---|
| Framework | **Next.js (App Router) + React + TypeScript** | SSR para SEO de la landing; API routes para webhooks. |
| Estilos | **Tailwind CSS** | Reproduce el look de la maqueta (ver sección 4.0). |
| DB + backend | **Supabase** (Postgres + Auth + Storage + Edge Functions) | Storage para PDFs de contratos firmados. Alternativa: Prisma + Postgres. |
| Agenda / disponibilidad | **Cal.com** (`@calcom/embed-react` o API v2) | Para sesiones **y** llamadas de conexión. Genera link de vídeo automático. |
| Pagos | **Stripe** (Checkout o Payment Intents + webhooks) | Stripe Tax / Invoicing para IVA (sección 9). |
| Firma | **Documenso** (API) · o `signature_pad` + `pdf-lib` (MVP) | |
| Email | **Resend** + React Email | Confirmaciones, recordatorios, reseñas, propuestas. |
| WhatsApp (fase 2) | **Twilio** o **WhatsApp Cloud API** | María ya opera por WhatsApp. |
| i18n | **next-intl** | ES (default) / EN / RU. |

---

## 3. Las dos rutas (routing por tipo de sesión)

El enrutado lo decide `session_type.category`:

- **`transactional`** → Ruta A (sección 4.1). Self-service de 6 pasos, termina en depósito + confirmación automática.
- **`consultative`** → Ruta B (sección 4.2). Reserva + llamada de conexión automática. Más una entrada paralela de "agenda una llamada primero".

El usuario nunca elige "ruta": elige una sesión, y el sistema aplica la lógica correcta.

---

## 4. Flujo detallado, pantalla por pantalla

### 4.0 Dirección de diseño (para que coincida con la maqueta aprobada)
- Mobile-first, una sola columna, máximo ~400px de ancho de contenido en móvil.
- Acento cálido terracota (`#D85A30`); fondos neutros; estética editorial y limpia.
- Tarjetas de paquete con miniatura, duración y **precio visible** (no "consultar precio").
- Sellos de confianza en el paso de pago: pago seguro · contrato incluido · confirmación al instante.
- Soporte de modo claro/oscuro.

### 4.1 Ruta A — Transaccional (6 pasos)

**Paso 1 · Elige tu sesión.** Lista de `session_types` con `category = transactional` como tarjetas (icono, nombre, duración, precio "desde €X"). Selección resalta la tarjeta. Las mini sesiones muestran **escasez** (`slots_remaining` + "plazas limitadas") y, si aplica, fecha del evento.

**Paso 2 · Fecha y hora.** Calendario con disponibilidad **en tiempo real** desde Cal.com (huecos no disponibles aparecen deshabilitados). Al elegir día, se muestran los slots de hora. Selección de slot avanza.

**Paso 3 · Tus datos + cuestionario.** Campos: nombre, email, WhatsApp, idioma. Cuestionario corto por tipo de sesión (ej. nº de personas, estilo preferido, ubicación deseada). Se guarda en `questionnaire_responses`.

**Paso 4 · Contrato.** Render del contrato (plantilla por tipo de sesión, con datos rellenados). Firma (Documenso embed o `signature_pad`). Checkbox "He leído y acepto". Se genera PDF y se guarda en Storage → `contracts`.

**Paso 5 · Depósito.** Resumen del pedido (sesión · fecha · hora · "señal hoy €X" · "resto el día €Y"). Pago de la señal vía Stripe. **La fecha NO se bloquea hasta que el webhook de Stripe confirma el pago.**

**Paso 6 · Confirmación.** Pantalla de éxito + se disparan las automatizaciones de la sección 7 (email, evento en calendario, galería, recordatorios).

### 4.2 Ruta B — Consultiva / Boda

La página de boda ofrece **dos llamadas a la acción** en paralelo:

**CTA principal · "Reservar fecha"** (para parejas que llegan convencidas por portfolio + reseñas):
1. Selección de fecha de boda (consulta disponibilidad en Cal.com).
2. Datos de contacto + cuestionario de boda (lugar, estilo, qué les importa).
3. Contrato de boda + firma.
4. **Retainer** (señal de boda) vía Stripe.
5. Confirmación → y **automáticamente** se ofrece la "llamada para conocernos": el email/pantalla de confirmación incluye un enlace **"Elige hueco para nuestra videollamada"** (Cal.com event type de "Llamada de conexión", que genera link de vídeo + recordatorio). María solo aparece a la llamada.

**CTA secundario · "¿Prefieres que hablemos antes? Agenda una llamada"** (para leads más fríos o presupuestos altos):
1. Mini-cuestionario de cualificación (fecha de la boda, lugar, presupuesto orientativo) — evita gastar llamadas en fechas ocupadas o fuera de rango.
2. Agenda directa de la videollamada (Cal.com).
3. Tras la llamada → María envía propuesta personalizada + contrato + enlace de retainer (puede ser semi-manual; el sistema provee la plantilla y el enlace de pago).

> **Importante:** la llamada de conexión es el único punto que **no** se automatiza — el toque humano es el producto. Todo lo que la rodea (agendado, link de vídeo, recordatorios, propuesta posterior) sí se automatiza.

Precio en bodas: mostrar "colecciones desde €X" para filtrar, no el menú completo (decisión de negocio, configurable por `session_type`).

---

## 5. Modelo de datos

```
session_types
  id, slug, name_i18n (jsonb), category ('transactional'|'consultative'),
  duration_min, base_price, deposit_amount | deposit_pct,
  requires_connection_call (bool), slots_remaining (nullable, para minis),
  cal_event_type_id, contract_template_id, active

clients
  id, name, email, phone_whatsapp, language ('es'|'en'|'ru'), notes, created_at

bookings
  id, session_type_id, client_id,
  status ('inquiry'|'call_scheduled'|'reserved'|'deposit_paid'|'confirmed'|'completed'|'cancelled'),
  scheduled_at, location, created_at

questionnaire_responses
  id, booking_id, answers (jsonb)

payments
  id, booking_id, stripe_payment_intent_id, amount, currency,
  type ('deposit'|'retainer'|'balance'), status, created_at

contracts
  id, booking_id, template_id, status ('sent'|'signed'),
  signed_at, signature_ref, pdf_url

connection_calls
  id, booking_id, cal_booking_uid, scheduled_at, video_url,
  status ('offered'|'scheduled'|'completed'|'no_show')

notifications
  id, booking_id, type, channel ('email'|'whatsapp'), status, sent_at
```

---

## 6. Integraciones

**Stripe.** Checkout Session o PaymentIntent para señal/retainer. Webhook `payment_intent.succeeded` → marca `payments.status = paid`, `bookings.status = deposit_paid`, y dispara automatizaciones. La disponibilidad de la fecha se confirma **solo** tras el webhook.

**Cal.com.** Un event type por tipo de sesión (para disponibilidad real) y un event type "Llamada de conexión" para las videollamadas. Usar embed (`@calcom/embed-react`) o API v2. Cal.com genera el link de vídeo (Cal Video / Meet / Zoom) y los recordatorios.

**Firma (Documenso).** Crear documento desde plantilla, enviar a firmar embebido, recibir webhook de firmado → guardar PDF en Supabase Storage. MVP alternativo: `signature_pad` + `pdf-lib` para generar y almacenar el PDF localmente.

**Galerías.** En `confirmed`, crear galería vía API de Pixieset/Pic-Time si está disponible, o crear una tarea/notificación para María (handoff). No construir galería propia.

**Email (Resend).** Plantillas React Email en ES/EN/RU (sección 7).

---

## 7. Automatizaciones (disparadas por eventos)

| Evento | Acciones |
|---|---|
| `deposit_paid` / `retainer` pagado | Email de confirmación (idioma del cliente) · crear evento en Cal.com · crear/flag galería · programar recordatorio 48h antes · **(consultiva)** enviar enlace "agenda tu llamada para conocernos" |
| Llamada de conexión agendada | Email de confirmación + recordatorio con link de vídeo |
| 48h antes de la sesión | Recordatorio (qué llevar, ubicación, hora) |
| X días tras `completed` | Petición de reseña → luego invitación a referidos |
| Reserva iniciada sin pago en 48h | Email de follow-up con enlace de hold (recupera consultas abandonadas) |
| (Familia) 6–12 meses tras la sesión | Secuencia de re-booking (aniversario / siguiente etapa: embarazo→bebé→familia) |

---

## 8. i18n (ES / EN / RU)

- `next-intl`, ES como idioma por defecto.
- Todo el copy de UI, emails y plantillas de contrato en los tres idiomas.
- El idioma del cliente (`clients.language`) determina el idioma de todas las comunicaciones automáticas.
- Nombres de sesión y descripciones en `name_i18n` (jsonb).

---

## 9. IVA / facturación (España)

- Calcular IVA en los pagos (Stripe Tax) o emitir factura con IVA (Stripe Invoicing).
- Guardar facturas y asociarlas a `payments`.
- Tener en cuenta el régimen fiscal de María (autónoma / sociedad) — parametrizable, no hardcodear el tipo.

---

## 10. Variables de entorno

```
# Stripe
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=

# Cal.com
CALCOM_API_KEY=
NEXT_PUBLIC_CALCOM_EMBED_LINK=

# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Email
RESEND_API_KEY=

# Firma
DOCUMENSO_API_KEY=

# WhatsApp (fase 2)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
```

---

## 11. Fases de construcción (milestones)

1. **MVP transaccional.** `session_types` + selección de paquete + datos + depósito Stripe + email de confirmación. (Fechas pueden ser estáticas al principio.)
2. **Disponibilidad real + contrato.** Integrar Cal.com (slots reales) + firma de contrato.
3. **Ruta consultiva / boda.** Reserva de boda + retainer + llamada de conexión automática + doble CTA (reservar / llamar antes).
4. **i18n.** ES / EN / RU en UI, emails y contratos.
5. **Automatizaciones completas.** Recordatorios, reseñas, referidos, re-booking, abandono + WhatsApp.
6. **IVA + galerías + panel admin.** Facturación, integración de galería, dashboard de reservas para María.

---

## 12. Criterios de aceptación

- Un cliente puede reservar una sesión de familia y pagar la señal en móvil en < 3 minutos, y la fecha solo se bloquea tras confirmarse el pago.
- Las mini sesiones muestran plazas restantes y se cierran al agotarse.
- Una pareja puede reservar boda y recibe automáticamente el enlace para agendar la videollamada de conexión.
- Una pareja puede, alternativamente, agendar una llamada **antes** de reservar.
- Toda comunicación automática sale en el idioma del cliente (ES/EN/RU).
- Cada reserva confirmada genera contrato firmado almacenado, pago registrado y evento en calendario.
- María dispone de un panel donde ve y gestiona las reservas.

---

## 13. Estructura de carpetas sugerida (Next.js App Router)

```
/app
  /[locale]
    /reservar/[sessionSlug]   → flujo transaccional (pasos 1–6)
    /bodas                    → ruta consultiva (doble CTA)
    /admin                    → panel de María
  /api
    /webhooks/stripe
    /webhooks/calcom
    /webhooks/documenso
    /bookings
/components
  /booking   (PackageCard, Calendar, Questionnaire, ContractStep, PaymentStep, Confirmation)
/lib
  stripe.ts · calcom.ts · documenso.ts · resend.ts · supabase.ts
/messages
  es.json · en.json · ru.json
/emails
  (plantillas React Email)
```

---

## 14. Prompt inicial sugerido para Claude Code

> "Lee `SPEC.md`. Vamos a construir el sistema de reservas por fases. Empieza por la **Fase 1 (MVP transaccional)**: scaffold de Next.js (App Router) + TypeScript + Tailwind + Supabase, el modelo de datos de la sección 5 (solo las tablas necesarias para la fase 1), las pantallas de los pasos 1, 3, 5 y 6 de la Ruta A según la sección 4, e integración de Stripe Checkout para la señal con su webhook. Usa el acento terracota `#D85A30` y diseño mobile-first. Antes de escribir código, propón el plan de archivos y confírmalo conmigo."

---

*Spec del Sistema de Reservas · María Kokulina · Multilingüe ES/EN/RU · Mobile-first · Construido sobre Stripe + Cal.com + Supabase*

---

## ANEXO (Claude) — Notas de implementación pendientes de decisión
- **Choque de stack:** el sitio de marketing actual es **Astro** (EN/RU/UK/ES), no Next.js. Decidir si el sistema de reservas se (a) integra en el Astro actual, (b) se construye como app Next.js separada, o (c) monorepo. La lógica/datos/integraciones de esta SPEC aplican igual en cualquier caso.
- **Idiomas:** la SPEC pide ES/EN/RU; el sitio actual tiene además UK (ucraniano). Confirmar si reservas necesita UK.
- **Reemplaza** el modal de reserva por WhatsApp actual del sitio Astro.
- **Acento:** la SPEC usa terracota `#D85A30`; el sitio acaba de adoptar CTA rosé `#A8544A`. Alinear (probablemente unificar al mismo acento de acción).
