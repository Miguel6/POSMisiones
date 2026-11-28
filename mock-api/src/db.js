import { readFileSync } from 'node:fs';

const seed = (name) =>
  JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8'));

/**
 * Colecciones que se pueden modificar desde la API. Viven en memoria:
 * al reiniciar el mock vuelven a los datos de /data.
 */
export const db = {
  products: seed('products.json'),
  priceHistory: [],
  /** Ventas confirmadas, por id (GUID del cliente). */
  sales: new Map(),
  /** Kardex: cada venta descuenta stock con un movimiento. */
  stockMovements: [],
  /** Cobros con QR de Mercado Pago (simulados). */
  qrPayments: new Map(),
};

export function newId(prefix) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
