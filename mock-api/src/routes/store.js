import { readData, send } from '../http.js';

/** GET /api/store — datos del local, cajas y turnos. */
export async function getStore(_req, res) {
  send(res, 200, await readData('store.json'));
}
