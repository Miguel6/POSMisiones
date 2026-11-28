import { readData, send } from '../http.js';

/** GET /api/quick-sale — botones de venta rápida de la caja (Alt+1..9), en orden. */
export async function getQuickSale(_req, res) {
  send(res, 200, await readData('quick-sale.json'));
}
