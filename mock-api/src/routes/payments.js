import { db, newId } from '../db.js';
import { problem, readJsonBody, send } from '../http.js';

/** El QR vence si no se paga en este tiempo (como Mercado Pago). */
const EXPIRES_MS = 2 * 60_000;
/** En el mock, el "cliente" paga solo después de este tiempo. 0 = nunca (usar /simulate). */
const AUTO_APPROVE_MS = Number(process.env.MOCK_QR_AUTO_APPROVE_MS ?? 6000);

/**
 * Estado actual de un cobro QR. Se resuelve al consultarlo:
 * aprobado si pasó AUTO_APPROVE_MS, vencido si pasó EXPIRES_MS.
 */
function resolve(qr) {
  if (qr.status !== 'pending') return qr;
  const elapsed = Date.now() - qr.createdAtMs;
  if (AUTO_APPROVE_MS > 0 && elapsed >= AUTO_APPROVE_MS) {
    Object.assign(qr, approved());
  } else if (elapsed >= EXPIRES_MS) {
    Object.assign(qr, { status: 'rejected', message: 'El QR venció sin pago (2 min). No se cobró nada al cliente.' });
  }
  return qr;
}

const approved = () => ({
  status: 'approved',
  operationId: String(Math.floor(10_000_000 + Math.random() * 89_999_999)),
  approvedAt: new Date().toISOString(),
  message: null,
});

const view = ({ createdAtMs, ...qr }) => qr;

/** POST /api/payments/qr  { saleId, amountCents } → cobro pendiente */
export async function createQr(req, res) {
  const { saleId, amountCents } = await readJsonBody(req);
  if (!saleId || !Number.isInteger(amountCents) || amountCents <= 0) {
    return problem(res, 400, 'Datos inválidos', 'Faltan saleId o amountCents.');
  }
  const qr = {
    id: newId('qr'),
    saleId,
    amountCents,
    status: 'pending',
    createdAtMs: Date.now(),
    expiresAt: new Date(Date.now() + EXPIRES_MS).toISOString(),
    operationId: null,
    message: null,
  };
  db.qrPayments.set(qr.id, qr);
  send(res, 201, view(qr));
}

/** GET /api/payments/qr/:id */
export async function getQr(_req, res, { params }) {
  const qr = db.qrPayments.get(params.id);
  if (!qr) return problem(res, 404, 'No encontrado', 'El cobro QR no existe.');
  send(res, 200, view(resolve(qr)));
}

/** POST /api/payments/qr/:id/simulate  { status: 'approved' | 'rejected' } — solo desarrollo. */
export async function simulateQr(req, res, { params }) {
  const qr = db.qrPayments.get(params.id);
  if (!qr) return problem(res, 404, 'No encontrado', 'El cobro QR no existe.');
  const { status } = await readJsonBody(req);
  if (status === 'approved') Object.assign(qr, approved());
  else if (status === 'rejected') {
    Object.assign(qr, { status: 'rejected', message: 'El cliente canceló el pago. No se cobró nada.' });
  } else return problem(res, 400, 'Estado inválido', 'Usá approved o rejected.');
  send(res, 200, view(qr));
}
