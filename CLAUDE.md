# CLAUDE.md — POS Maxikiosco y Librería

Contexto del proyecto para Claude Code. Leelo antes de cada tarea.

## Qué es

App de punto de venta (POS) para un **maxikiosco con librería** en El Palomar, Buenos Aires (Argentina).
Local chico: 1–2 cajas, dueño + 2 empleados. Se usa con **lector de código de barras + teclado** en la PC de caja,
y el dueño consulta desde el **celular**.

Vende golosinas, bebidas, cigarrillos, almacén y librería (útiles sueltos y en pack), más **servicios**:
fotocopias, impresiones, anillados, plastificados. Pico de ventas en temporada escolar (feb–mar) con **listas escolares**.

### Prioridades de producto (en orden)
1. **Velocidad en el mostrador**: pocos clics, todo usable con teclado, números grandes.
2. **Precios al día**: inflación → aumentos masivos por proveedor/categoría/marca son críticos.
3. **Funcionar sin internet** (PWA offline) y sincronizar después.
4. **No perder plata**: arqueo de caja, stock como libro de movimientos, fiado controlado.

## Stack

- **Frontend:** Angular 21 (standalone components + signals), **PrimeNG 21** (preset Aura), PWA (`@angular/pwa`), **Dexie.js** (IndexedDB), **MiniSearch** (búsqueda difusa en el cliente).
- **Backend:** ASP.NET Core (.NET 8/9) Web API, **monolito modular**, EF Core.
- **DB:** SQL Server (Azure SQL Serverless en prod, LocalDB/Express en dev).
- **Jobs:** Hangfire o Azure Function (facturación ARCA, aumentos programados, backups).
- **Auth:** ASP.NET Identity + JWT. Roles: `Dueño`, `Cajero`.
- **Deploy:** Azure App Service (API) + Azure Static Web Apps (front). CI/CD con Azure DevOps Pipelines.
- **Impresión:** v1 `window.print()` con CSS 80 mm; v2 Worker Service .NET local (`localhost:5050`) para ESC/POS y cajón.

## Estructura de la solución

```
/backend
  Kiosco.sln
  Kiosco.Api            → Controllers / Minimal APIs, auth, Swagger
  Kiosco.Application    → Casos de uso, DTOs, validaciones (FluentValidation), carpetas por módulo
  Kiosco.Domain         → Entidades y reglas de negocio
  Kiosco.Infrastructure → EF Core, SQL, integración ARCA, jobs
  Kiosco.Tests
/frontend
  src/app/
    core/        → auth, guards, interceptors (JWT), layout (AppShell), catalog (CatalogService + búsqueda),
                   config (StoreService), sync.service, db (Dexie), hotkey.service
    shared/      → componentes UI genéricos, pipes (money)
    features/
      register/ (caja)  checkout/ (cobro)  products/  pricing/  inventory/ (stock)
      cash-closing/ (cierre de caja)  customers/  school-lists/  dashboard/  login/
      → nombres de features, carpetas y rutas en inglés; textos de UI en español
/mock-api       → API falsa en Node (sin dependencias) para desarrollar el front sin el backend.
                  Mismas rutas que Kiosco.Api; datos en mock-api/data/*.json. El front llega vía proxy (/api).
```
Nada de datos hardcodeados en el frontend: si falta un endpoint, agregarlo al mock-api.

### Frontend ↔ API: DTOs y adapters
El frontend nunca usa la forma de la API directamente (`core/api/adapter.ts`):
```
API ──► XxxDto ──Adapter.adapt()──► Modelo ──► servicios y pantallas
API ◄── XxxRequestDto ◄──RequestAdapter.toRequest()── Modelo
```
- **DTO** (`*.dto.ts`): lo que manda o recibe la API, tal cual; campos opcionales donde el backend puede omitirlos.
- **Adapter** (`*.adapters.ts`): clase `@Injectable` que implementa `Adapter<TDto, TModel>` (`adapt`) o
  `RequestAdapter<TModel, TDto>` (`toRequest`). Completa valores por defecto, normaliza valores desconocidos
  con `oneOf()` y convierte unidades. Listas con `adaptList()`.
- **Regla:** ningún servicio hace `http.get<Modelo>()`; siempre `http.get<XxxDto>()` + adapter.
  Si cambia la API (un nombre, pesos decimales en vez de centavos, un campo que falta), se tocan **solo** el DTO
  y su adapter. Cada adapter tiene tests.
- Ante un valor desconocido, el adapter elige la opción **segura**: rol desconocido → `Cajero`;
  estado de QR desconocido → `pending` (nunca se da por cobrado).

Módulos del backend: **Catálogo, Precios, Stock, Ventas, Caja, Compras, Clientes, Facturación, Reportes**.

## Reglas de dominio (NO romper)

- **Stock = kardex.** Cada venta, compra, ajuste, rotura o vencimiento es un `MovimientoStock`.
  El stock actual es la suma de movimientos (se puede cachear en una columna, pero el movimiento es la fuente de verdad).
- **Ventas inmutables.** Nunca se editan ni se borran: se anulan con una operación inversa.
- **IDs GUID generados en el cliente** para ventas → idempotencia en la sincronización offline
  (si llega dos veces, la API responde "ya existe" y no duplica).
- **Precio = costo × (1 + margen)**, con redondeo configurable ($10 / $50 / $100). Todo cambio queda en `PreciosHistorial`.
  El redondeo se define **por categoría** (`roundTo`) y va al **múltiplo más cercano** ($ 952 → $ 950).
  La API calcula el precio final; el front lo muestra en vivo con la misma regla (`shared/utils/pricing.ts`).
- **Una venta puede tener varios pagos** (`VentaPagos`): efectivo, débito, crédito, QR Mercado Pago, transferencia, fiado.
- **Facturación ARCA desacoplada:** la venta se registra al instante; un job emite la factura con reintentos.
  Integrar vía un servicio intermediario con API REST, no directo a los WS SOAP.
- **Fiado (cuenta corriente)** con límite por cliente; los pagos parciales son movimientos.
- **Caja:** apertura con fondo inicial, ingresos/egresos, cierre con arqueo por denominación. La diferencia exige motivo si supera un umbral.
- **Permisos:** el cajero no cambia precios, no anula ventas, no borra nada.
- **Servicios** (fotocopias, anillado) son productos sin stock.

## Tablas principales

`Productos`, `Variantes`, `Categorias`, `Proveedores`, `PreciosHistorial`, `MovimientosStock`,
`Ventas`, `VentaItems`, `VentaPagos`, `Cajas`, `TurnosCaja`, `MovimientosCaja`,
`Clientes`, `CuentaCorriente`, `Compras`, `CompraItems`, `Facturas`, `ListasEscolares`, `ListaEscolarItems`, `Usuarios`.

## Flujo offline de una venta

1. Se guarda en IndexedDB con estado `pendiente`.
2. `SyncService` la envía a la API cuando hay conexión.
3. La API responde OK o "ya existe" → se marca `sincronizada`.
4. Cada X minutos se baja el catálogo actualizado (precios y stock).
La UI siempre muestra el estado de conexión y la cantidad de ventas pendientes.

## Búsqueda de productos

- **En el cliente, no en el servidor.** `CatalogService` (`core/catalog/`) baja el catálogo una vez, lo indexa
  con **MiniSearch** y busca en memoria: instantáneo y funciona sin internet. **No usar Elasticsearch** ni buscar
  contra la API en cada tecla. En el paso offline, el catálogo se persiste en Dexie y se carga desde ahí.
- **Reglas** (`core/catalog/product-search.ts`, con tests):
  - Tolera errores de tipeo **también mientras se tipea**: "afa", "afaj", "afajor" → Alfajor.
    Para eso cada palabra se indexa junto con sus comienzos ("alf", "alfa", "alfaj"…) y la tolerancia
    compara contra ellos. Errores: 1 de 3 a 5 letras, 2 desde 6 letras.
  - Busca por prefijo exacto ("alf"), ignora acentos y mayúsculas, exige todas las palabras.
    Lo tipeado exacto aparece antes que lo aproximado.
  - Campos: nombre (peso 3), código de barras (peso 2), categoría, proveedor.
  - Los números y los términos de 1–2 letras **no** admiten errores ("500" no trae "550").
  - Verificar siempre letra por letra, no solo con la palabra completa.
- **Lector de código de barras:** usar `findByBarcode()` (coincidencia exacta), no la búsqueda difusa.
- Al crear o editar un producto, `CatalogService.upsert()` actualiza la lista y el índice sin volver a bajar todo.
- Toda pantalla que busque productos (Caja, Productos, Stock, Listas escolares) usa `CatalogService`.

## Diseño de UI

**Mockups de todas las pantallas:** https://claude.ai/artifact/EH54M3KdQN2Re8rSRkmHms
(Caja, Caja vacía/offline, Cobro, Cobro con error, Productos, Aumento masivo, Cierre de caja,
Apertura de caja, Stock, Clientes/fiado, Listas escolares, Login, Dashboard móvil).
Si una pantalla no está clara, pedile al usuario una captura del canvas.

### Paleta (Flat UI)
| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| grapefruit | `#ED5565` | `#DA4453` | errores, rechazos |
| bittersweet | `#FC6E51` | `#E9573F` | fiado |
| sunflower | `#FFCE54` | `#F6BB42` | servicios, advertencias, offline, **vuelto** |
| grass | `#A0D468` | `#8CC152` | cobrar, confirmar, en línea, efectivo |
| mint | `#48CFAD` | `#37BC9B` | transferencia |
| aqua | `#4FC1E9` | `#3BAFDA` | bebidas, QR |
| blue-jeans | `#5D9CEC` | `#4A89DC` | primario, foco, débito |
| lavander | `#AC92EC` | `#967ADC` | librería, crédito |
| pink-rose | `#EC87C0` | `#D770AD` | golosinas |
| light-gray | `#F5F7FA` | `#E6E9ED` | fondos |
| medium-gray | `#CCD1D9` | `#AAB2BD` | bordes |
| dark-gray | `#656D78` | `#434A54` | texto secundario, header, cigarrillos |

Texto principal `#2B3038`. Tonos derivados para texto chico sobre blanco: azul `#2F6DB8`, rojo `#8A1C28`,
verde `#2E5A0C`, ámbar `#5C4300`, violeta `#4E3594`.

**Contraste:** sobre grass, sunflower, aqua y blue-jeans claro va **texto oscuro**, no blanco.
Para texto blanco usar grapefruit, `#2F6DB8` o dark-gray. Definir todo como variables CSS en el tema de PrimeNG.

### Tipografía y formato
- Fuente **Inter**, con `font-variant-numeric: tabular-nums` en importes.
- Moneda: `$ 1.234,50` (locale `es-AR`). Textos en español rioplatense.
- Caja diseñada para 1366×768 mínimo; dashboard del dueño mobile-first (390 px).

### Atajos de teclado
| Pantalla | Teclas |
|---|---|
| Caja | F1 cobrar · F2 buscar · F3 cantidad · F4 descuento · F6 cliente/fiado · F8 quitar ítem · F9 en espera / retomar · F10 ingreso/egreso · F12 lista escolar · Esc cancelar · Alt+1..9 venta rápida · ↑↓ mover línea resaltada · + / − cantidad (con el lector vacío) |
| Cobro | F1 efectivo · F2 débito · F3 crédito · F4 QR · F5 transferencia · F6 fiado · Enter confirmar · Esc volver |
| Productos | F7 nuevo · Ctrl+S guardar |
| Lector | `2*código` = cantidad 2; el input de código está **siempre enfocado** |

Centralizar en un `HotkeyService`; nada de listeners globales sueltos por componente.
Con modificadores (Alt, Ctrl) el servicio usa la tecla física (`e.code`): en Mac, Option+1 escribe "¡".

### Caja (comportamiento)
- **Un solo campo** para lector y búsqueda: código exacto → `findByBarcode()`; si no, sugerencias de
  `CatalogService.search()` (↑↓ + Enter). Acepta `N*` o `Nx` como cantidad (`shared/utils/scan-input.ts`).
- El foco **vuelve solo al lector** después de cada acción y si se hace clic en una zona vacía.
- Antes de agregar se confirma con una barra (Enter / Esc): **variante** (teclas 1..9) y **stock insuficiente**
  (se permite vender igual; el stock queda negativo hasta revisarlo).
- La venta en curso vive en `CartService` (`core/sales/`), con id GUID generado al crearla, y se guarda en
  localStorage (sobrevive a F5). Mismo producto + variante suma a la misma línea. Precio congelado al agregar.
- **Ventas en espera (F9):** con productos, F9 la guarda al instante. Con la caja vacía, F9 abre la lista
  (`HeldSalesPickerComponent`, la más reciente primero): 1–9 o ↑↓ + Enter retoman; **F9 + Enter = la última**.
  Descartar pide confirmación (foco en "Volver") y **no se permite si la venta tiene pagos aprobados**
  (`hasApprovedPayments`): hay que retomarla y cobrarla.
  Se guardan en la PC (hoy localStorage; en el paso offline, Dexie). **No usar Redis.** Si hace falta verlas desde
  otra caja, sincronizarlas a una tabla SQL de borradores (`VentasEnEspera`), **separada de `Ventas`**
  (una venta en espera no es una venta). El cierre de caja debería avisar si quedan ventas en espera.
- Venta rápida: **cada usuario configura sus propios 9 botones** ("Editar" en la tarjeta → modal con
  `QuickSaleEditorComponent`: buscar, texto corto, reordenar, quitar). La API identifica al usuario por el token:
  `GET/PUT/DELETE /api/quick-sale`. Sin configuración propia se ven los predeterminados del local
  (`isDefault: true`); "Restaurar predeterminados" borra la propia. Al cambiar de usuario se vuelven a pedir.

### Cobro (reglas de plata)
- Cálculo en `core/sales/payment-math.ts` (con tests): débito, crédito, QR y transferencia **no dan vuelto**
  (no pueden superar lo que falta); el **efectivo cubre el resto** y el excedente es vuelto.
  Los pagos pendientes (QR esperando) y rechazados no cuentan.
- Un medio electrónico nuevo va por lo que el efectivo ya ingresado no cubre. Si el efectivo **ya cubría todo**,
  el medio nuevo **reemplaza** al efectivo (se quita y se avisa): el efectivo nunca se convierte en "vuelto"
  por agregar una tarjeta (`planElectronicPayment`).
- Confirmar solo con "Falta cobrar" en $ 0 y ningún QR pendiente.
- A la API el efectivo va con lo **aplicado** (`amountCents`), más `tenderedCents` y `changeCents`:
  la suma de pagos es exactamente el total (`buildSalePayload`).
- Los pagos viven en la venta del `CartService`: Esc vuelve a la Caja sin perderlos.
- `POST /api/sales` es idempotente por el GUID de la venta y descuenta stock como movimientos.
- QR Mercado Pago: hoy simulado por el mock (`/api/payments/qr`, aprueba a los 6 s, vence a los 2 min;
  en desarrollo hay botones "Simular"). La integración real va en el backend.
- Al confirmar se vuelve a la Caja con "Venta registrada · Vuelto $ X" (vuelto en sunflower).

### Precios (cambio masivo: subir o bajar)
- Aplicar a **proveedor, categoría, marca** (`Product.brand`) o **selección a mano**.
  "A mano": el buscador muestra **sugerencias** y lo elegido se agrega a **la lista de la derecha** (sin chips
  en el panel izquierdo). Las sugerencias **no repiten** lo que ya está en la lista. En todos los modos las filas
  arrancan tildadas y se destildan las que no van. El pie de la tabla (abajo a la derecha) muestra
  "N productos en la lista" y, en "A mano", "Limpiar".
- Layout: el panel derecho ocupa el alto de la pantalla; la lista se desplaza por dentro (encabezado fijo) y
  los botones Cancelar / Aplicar quedan fijos abajo a la derecha.
- Dos modos (`bulkPriceChange` en `shared/utils/pricing.ts`, misma regla en el mock):
  **sube el costo** → el precio se recalcula con el margen de cada producto (lista nueva del proveedor);
  **sube solo el precio** → el costo queda igual y el margen se recalcula.
- **% o $ (monto fijo):** "3 · Cuánto" elige porcentaje o un monto en pesos (`amountCents` con signo).
  Con monto al **costo**, el precio cambia monto × (1 + margen). Si algo queda en **$ 0 o menos**
  (flag `non-positive`), no se puede aplicar hasta destildarlo; la API también lo rechaza.
- **Subir / Bajar:** selector junto al valor; el número se escribe sin signo (`signedPercent`,
  `percentError`: subir hasta 500 %, bajar hasta 90 %). Los textos, los botones rápidos y los indicadores
  se adaptan a la dirección. Si algún precio queda **debajo del costo**, la confirmación lo avisa en rojo.
- Redondeo **por categoría** por defecto (regla de dominio) o forzado a $ 10 / $ 50 / $ 100 / sin redondeo.
- Vista previa en vivo (`buildPreview`, con tests): variación real con el redondeo y **"para revisar"**
  (el redondeo deja el precio igual, va en sentido contrario o queda debajo del costo); esas filas van primero.
  Cada fila se puede excluir.
- Aplicar: confirmación con `DialogService` → `POST /api/prices/bulk-update` (solo Dueño; la API recalcula y
  deja cada cambio en `PreciosHistorial` con un `batchId`) → `CatalogService.upsert()` de lo que devuelve.
  El cajero ve la pantalla en modo lectura.
- Pendiente: programar para el cierre del día (job del backend), etiquetas de góndola (paso 5), deshacer un lote.

## Componentes Angular reutilizables

- **Layout/estado:** `AppShellComponent`, `ConnectionStatusComponent`, `OfflineBannerComponent`, `ShortcutBarComponent` + directiva `appHotkey`.
- **Venta:** `BarcodeInputComponent`, `CartTableComponent`, `CartRowComponent`, `QuantityStepperComponent`, `TotalDisplayComponent`,
  `QuickSaleGridComponent`, `QuickSaleTileComponent`, `PaymentMethodPickerComponent`, `PaymentLineComponent`,
  `CashTenderComponent`, `ReceiptTypeSelectorComponent`, `CustomerSelectorComponent`.
- **Modales:** `DialogService` (`shared/components/dialog/`) con builder encadenable; `<app-dialog-host />` en `app.html`.
  `dialogs.create<T>().addTitle().addDescription().setTone().addDetail().addHighlight().addComponent()
  .addCancel().addAction({ label, value, variant, hint, autofocus }).open()` → `Promise<T | undefined>`.
  Usa `<dialog>` nativo (foco atrapado, Esc). Mientras hay un modal abierto, `HotkeyService` queda en pausa.
  Un componente puesto con `addComponent()` cierra el modal y devuelve un valor inyectando `DialogRef`
  (`inject(DialogRef).close(valor)`). En acciones destructivas, el `autofocus` va en el botón seguro.
  Todo cierre pasa por `DialogComponent.finish()`: primero cierra el `<dialog>` nativo y después resuelve
  `open()`. Si no, el código que espera el resultado hace `focus()` sobre una página todavía inerte y falla.
  Para tirar una venta sin registrarla (cancelar con Esc o descartar una en espera) se usa `confirmDropSale()`.
  No usar `confirm()` / `alert()` del navegador.
- **Genéricos:** `MoneyPipe`, `MoneyInputComponent` (`p-inputNumber` es-AR), `StatusBadgeComponent` (ok/warning/danger/info/neutral),
  `KpiCardComponent`, `AlertGroupComponent`, `MovementLedgerComponent` (kardex y cuenta corriente),
  `SegmentedControlComponent`, `FilterBarComponent`, `EmptyStateComponent`, `ToastAlertComponent`.
- **Por pantalla:** `ProductFormComponent`, `PriceCalculatorComponent`, `BulkPriceWizardComponent`, `PricePreviewTableComponent`,
  `CashCountComponent`, `CreditLimitBarComponent`, `SchoolListItemComponent`, `PinPadComponent`, `UserPickerComponent`.

## Orden de construcción (roadmap)

1. Productos + precios con aumento masivo
2. Caja online (venta, múltiples medios de pago)
3. Apertura y cierre de caja
4. Modo offline (PWA + Dexie + sync)
5. Impresión de tickets
6. Fiado, compras, listas escolares, reportes
7. Facturación electrónica ARCA

## Convenciones

- C#: nullable habilitado, async en todo I/O, DTOs separados de entidades, validación con FluentValidation.
- Montos en `decimal(18,2)`, nunca `float`/`double`. En TypeScript, manejar montos en centavos (enteros) o con una lib decimal.
- Fechas en UTC en la base; mostrar en `America/Argentina/Buenos_Aires`.
- Migraciones EF Core versionadas; nunca editar una migración ya aplicada.
- Tests de dominio para: cálculo de precio y redondeo, arqueo, saldo de kardex, saldo de cuenta corriente, idempotencia de ventas.
- Commits chicos y descriptivos; PRs revisables.
