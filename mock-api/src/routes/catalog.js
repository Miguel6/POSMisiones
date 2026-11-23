import { readData, send } from '../http.js';

/** GET /api/categories */
export async function getCategories(_req, res) {
  send(res, 200, await readData('categories.json'));
}

/** GET /api/suppliers */
export async function getSuppliers(_req, res) {
  send(res, 200, await readData('suppliers.json'));
}
