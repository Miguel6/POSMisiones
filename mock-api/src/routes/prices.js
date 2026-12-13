import { currentUser } from '../auth-token.js';
import { db } from '../db.js';
import { problem, readData, readJsonBody, send } from '../http.js';
import { bulkPriceChange } from '../pricing.js';

const ROUNDINGS = [0, 10, 50, 100];

/**
 * POST /api/prices/bulk-update — aumento masivo (solo Dueño).
 * { mode: 'cost' | 'price', pct, roundTo: null | 0 | 10 | 50 | 100, productIds }
 * roundTo null = el redondeo de la categoría de cada producto.
 * Cada precio que cambia queda en el historial. Responde los productos actualizados.
 */
export async function bulkUpdatePrices(req, res) {
  const user = currentUser(req);
  if (!user) return problem(res, 401, 'Sin sesión', 'Ingresá de nuevo.');
  if (user.role !== 'Dueño') return problem(res, 403, 'Sin permiso', 'Solo el dueño puede cambiar precios.');

  const { mode, pct, roundTo = null, productIds } = await readJsonBody(req);
  if (!['cost', 'price'].includes(mode)) return problem(res, 400, 'Datos inválidos', 'Modo inválido.');
  if (typeof pct !== 'number' || !Number.isFinite(pct) || pct === 0 || pct < -90 || pct > 500) {
    return problem(res, 400, 'Porcentaje inválido', 'Tiene que estar entre -90 % y 500 % y no ser 0.');
  }
  if (roundTo !== null && !ROUNDINGS.includes(roundTo)) return problem(res, 400, 'Datos inválidos', 'Redondeo inválido.');
  if (!Array.isArray(productIds) || !productIds.length) return problem(res, 400, 'Datos inválidos', 'No hay productos.');

  const products = productIds.map((id) => db.products.find((p) => p.id === id && p.active));
  if (products.some((p) => !p)) return problem(res, 400, 'Producto inválido', 'Algún producto no existe.');

  const categories = await readData('categories.json');
  const roundOf = Object.fromEntries(categories.map((c) => [c.id, c.roundTo]));
  const at = new Date().toISOString();
  const batchId = `bulk-${Date.now()}`;

  for (const product of products) {
    const next = bulkPriceChange(product, { mode, pct, roundTo: roundTo ?? roundOf[product.categoryId] ?? 10 });
    if (next.priceCents !== product.priceCents) {
      db.priceHistory.push({
        productId: product.id, at, oldCents: product.priceCents, newCents: next.priceCents,
        userId: user.id, reason: 'bulk', batchId,
      });
      product.lastPriceChange = { at, pct: Math.round(((next.priceCents - product.priceCents) / product.priceCents) * 100) };
    }
    Object.assign(product, next);
  }

  send(res, 200, { updated: products.length, batchId, items: products });
}
