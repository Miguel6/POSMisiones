import { currentUser } from '../auth-token.js';
import { db, newId } from '../db.js';
import { problem, readJsonBody, send } from '../http.js';

const METHODS = ['cash', 'debit', 'credit', 'qr', 'transfer', 'account'];
const RECEIPTS = ['ticket', 'invoice-b', 'invoice-a', 'none'];

/**
 * POST /api/sales — registra una venta confirmada.
 * Idempotente por id (GUID del cliente): si ya existe responde 200 con la misma venta y no duplica.
 */
export async function createSale(req, res) {
  const user = currentUser(req);
  if (!user) return problem(res, 401, 'Sin sesión', 'Ingresá de nuevo.');

  const sale = await readJsonBody(req);
  if (db.sales.has(sale.id)) {
    return send(res, 200, { status: 'exists', sale: db.sales.get(sale.id) });
  }

  const error = validate(sale);
  if (error) return problem(res, 400, 'Venta inválida', error);

  const stored = { ...sale, userId: user.id, receivedAt: new Date().toISOString() };
  db.sales.set(sale.id, stored);
  applyStock(stored);
  send(res, 201, { status: 'created', sale: stored });
}

function validate(sale) {
  if (!/^[0-9a-f-]{36}$/i.test(sale.id ?? '')) return 'Falta el id de la venta.';
  if (!Array.isArray(sale.lines) || !sale.lines.length) return 'La venta no tiene ítems.';
  if (!RECEIPTS.includes(sale.receiptType)) return 'Tipo de comprobante inválido.';

  const linesTotal = sale.lines.reduce((s, l) => s + l.unitPriceCents * l.qty, 0);
  if (linesTotal !== sale.totalCents) return 'El total no coincide con los ítems.';

  if (!Array.isArray(sale.payments) || !sale.payments.length) return 'La venta no tiene pagos.';
  if (sale.payments.some((p) => !METHODS.includes(p.method) || !Number.isInteger(p.amountCents) || p.amountCents <= 0)) {
    return 'Hay un pago inválido.';
  }
  const paid = sale.payments.reduce((s, p) => s + p.amountCents, 0);
  if (paid !== sale.totalCents) return `Los pagos (${paid}) no cubren el total (${sale.totalCents}).`;

  for (const p of sale.payments.filter((x) => x.method === 'qr')) {
    const qr = db.qrPayments.get(p.externalId);
    if (!qr || qr.status !== 'approved') return 'Hay un pago QR sin aprobar.';
  }
  return null;
}

/** Cada ítem con stock genera un movimiento de salida (kardex) y actualiza el stock cacheado. */
function applyStock(sale) {
  for (const line of sale.lines) {
    const product = db.products.find((p) => p.id === line.productId);
    if (!product || product.isService) continue;

    db.stockMovements.push({
      id: newId('mov'),
      type: 'sale',
      productId: product.id,
      variantId: line.variantId ?? null,
      qty: -line.qty,
      saleId: sale.id,
      at: sale.receivedAt,
    });

    const variant = product.variants.find((v) => v.id === line.variantId);
    if (variant) {
      variant.stock -= line.qty;
      product.stock = product.variants.reduce((s, v) => s + v.stock, 0);
    } else {
      product.stock -= line.qty;
    }
  }
}
