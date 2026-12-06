import { readFileSync } from 'node:fs';
import { currentUser } from '../auth-token.js';
import { db } from '../db.js';
import { problem, readData, readJsonBody, send } from '../http.js';

const MAX_SLOTS = 9;
const MAX_LABEL = 24;

/** Botones propios de cada usuario (en memoria; arranca con data/quick-sale-users.json). */
const byUser = new Map(
  Object.entries(JSON.parse(readFileSync(new URL('../../data/quick-sale-users.json', import.meta.url), 'utf8'))),
);

/** La configuración del usuario, o la predeterminada del local si no tiene una propia. */
async function configFor(user) {
  const own = user && byUser.get(user.id);
  return own ? { items: own, isDefault: false } : { items: await readData('quick-sale.json'), isDefault: true };
}

/** GET /api/quick-sale — botones de venta rápida (Alt+1..9) del usuario logueado. */
export async function getQuickSale(req, res) {
  send(res, 200, await configFor(currentUser(req)));
}

/** PUT /api/quick-sale  { items: [{ productId, label }] } — guarda los botones del usuario logueado. */
export async function saveQuickSale(req, res) {
  const user = currentUser(req);
  if (!user) return problem(res, 401, 'Sin sesión', 'Ingresá de nuevo.');

  const { items } = await readJsonBody(req);
  if (!Array.isArray(items)) return problem(res, 400, 'Datos inválidos', 'Falta la lista de botones.');
  if (items.length > MAX_SLOTS) return problem(res, 400, 'Demasiados botones', `Máximo ${MAX_SLOTS}.`);

  const ids = new Set();
  for (const item of items) {
    const product = db.products.find((p) => p.id === item.productId && p.active);
    if (!product) return problem(res, 400, 'Producto inválido', `El producto ${item.productId} no existe.`);
    if (ids.has(item.productId)) return problem(res, 400, 'Producto repetido', `"${product.name}" está dos veces.`);
    ids.add(item.productId);
  }

  byUser.set(
    user.id,
    items.map((i) => ({ productId: i.productId, label: String(i.label ?? '').trim().slice(0, MAX_LABEL) })),
  );
  send(res, 200, await configFor(user));
}

/** DELETE /api/quick-sale — el usuario vuelve a los botones predeterminados del local. */
export async function resetQuickSale(req, res) {
  const user = currentUser(req);
  if (!user) return problem(res, 401, 'Sin sesión', 'Ingresá de nuevo.');
  byUser.delete(user.id);
  send(res, 200, await configFor(user));
}
