# Mock API

API falsa para desarrollar el frontend sin el backend .NET. Imita las rutas de `Kiosco.Api`,
así el frontend no cambia cuando llegue la API real.

```bash
cd mock-api
npm start          # http://localhost:3000, se reinicia solo al cambiar src/ o data/
npm run start:slow # con 1,5 s de demora, para ver estados de carga
```

Sin dependencias: solo Node 22+.

El frontend (`npm start` en `/frontend`) redirige `/api/*` a este servidor vía `proxy.conf.json`.

## Datos

Los JSON de `data/` se leen en cada request: editalos y se ven al recargar.

| Archivo | Contenido |
|---|---|
| `store.json` | nombre del local, cajas, turnos (con hora de inicio) |
| `users.json` | usuarios con PIN y rol (`active: false` los oculta) |
| `categories.json` | categorías con color de la paleta y redondeo de precio (`roundTo` en pesos) |
| `suppliers.json` | proveedores |
| `products.json` | productos iniciales |

Los productos se cargan **en memoria** al arrancar: lo que crees o edites desde la app se pierde
al reiniciar el mock (o al tocar un archivo de `src/` o `data/`, que lo reinicia solo).

PINs de prueba: Lucía `1234` · Tomás `2345` · Dueño `9999`.

## Endpoints

| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/api/health` | `ok` |
| GET | `/api/store` | datos del local |
| GET | `/api/auth/users` | usuarios activos, sin PIN |
| POST | `/api/auth/login` | `{ token, expiresAt, user }` · 401 si el PIN no coincide |
| GET | `/api/categories` | categorías |
| GET | `/api/suppliers` | proveedores |
| GET | `/api/products?search=&categoryId=&supplierId=&stock=&sort=` | `{ items, total, activeCount }` |
| GET | `/api/products/:id` | un producto |
| POST | `/api/products` | crea (solo Dueño) · el precio lo calcula la API |
| PUT | `/api/products/:id` | edita · 403 si un Cajero cambia el precio · 409 si el código se repite |

Los endpoints de productos piden el token (`Authorization: Bearer …`) para crear y editar.

Los errores usan el formato ProblemDetails de ASP.NET (`{ status, title, detail }`).

Para agregar un endpoint: un handler en `src/routes/` y una línea en la lista `routes` de `src/server.js`
(los segmentos `:id` llegan en `ctx.params`).
