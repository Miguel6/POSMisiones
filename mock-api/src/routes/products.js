import { currentUser } from '../auth-token.js';
import { db, newId } from '../db.js';
import { problem, readData, readJsonBody, send } from '../http.js';
import { calcPriceCents } from '../pricing.js';

/** Estado de stock para filtrar y mostrar: ok | low | out | service. */
function stockStatus(p) {
  if (p.isService) return 'service';
  if (p.stock <= 0) return 'out';
  if (p.stock <= p.minStock) return 'low';
  return 'ok';
}

const normalize = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * GET /api/products?search=&categoryId=&supplierId=&stock=all|ok|low|out|service&sort=bestsellers|name|price
 * → { items, total, activeCount }
 */
export async function listProducts(req, res, { query }) {
  const search = normalize(query.get('search') ?? '');
  const categoryId = query.get('categoryId');
  const supplierId = query.get('supplierId');
  const stock = query.get('stock') ?? 'all';
  const sort = query.get('sort') ?? 'bestsellers';
  const suppliers = await readData('suppliers.json');
  const supplierName = Object.fromEntries(suppliers.map((s) => [s.id, s.name]));

  let items = db.products.filter((p) => p.active);
  if (search) {
    items = items.filter((p) =>
      normalize(`${p.name} ${p.barcode} ${supplierName[p.supplierId] ?? ''}`).includes(search),
    );
  }
  if (categoryId) items = items.filter((p) => p.categoryId === categoryId);
  if (supplierId) items = items.filter((p) => p.supplierId === supplierId);
  if (stock !== 'all') items = items.filter((p) => stockStatus(p) === stock);

  const sorters = {
    bestsellers: (a, b) => a.salesRank - b.salesRank,
    name: (a, b) => a.name.localeCompare(b.name, 'es'),
    price: (a, b) => b.priceCents - a.priceCents,
  };
  items = [...items].sort(sorters[sort] ?? sorters.bestsellers);

  send(res, 200, {
    items: items.map(withStatus),
    total: items.length,
    activeCount: db.products.filter((p) => p.active).length,
  });
}

/** GET /api/products/:id */
export async function getProduct(_req, res, { params }) {
  const product = db.products.find((p) => p.id === params.id);
  if (!product) return problem(res, 404, 'No encontrado', 'El producto no existe.');
  send(res, 200, withStatus(product));
}

/** POST /api/products */
export async function createProduct(req, res) {
  const user = currentUser(req);
  if (!user) return problem(res, 401, 'Sin sesión', 'Ingresá de nuevo.');
  if (user.role !== 'Dueño') {
    return problem(res, 403, 'Sin permiso', 'Solo el dueño puede crear productos.');
  }

  const input = await readJsonBody(req);
  const error = await validate(input, null);
  if (error) return problem(res, error.status, error.title, error.detail);

  const priceCents = await priceFor(input);
  const product = {
    id: newId('p'),
    ...pickEditable(input),
    priceCents,
    variants: input.isService ? [] : input.variants.map((v) => ({ id: newId('v'), name: v.name, stock: 0 })),
    stock: input.isService ? null : 0,
    salesRank: 999,
    active: true,
    lastPriceChange: null,
  };
  db.products.push(product);
  db.priceHistory.push({ productId: product.id, at: new Date().toISOString(), oldCents: null, newCents: priceCents, userId: user.id });
  send(res, 201, withStatus(product));
}

/** PUT /api/products/:id */
export async function updateProduct(req, res, { params }) {
  const user = currentUser(req);
  if (!user) return problem(res, 401, 'Sin sesión', 'Ingresá de nuevo.');

  const product = db.products.find((p) => p.id === params.id);
  if (!product) return problem(res, 404, 'No encontrado', 'El producto no existe.');

  const input = await readJsonBody(req);
  const error = await validate(input, product);
  if (error) return problem(res, error.status, error.title, error.detail);

  const priceCents = await priceFor(input);
  if (user.role !== 'Dueño' && priceCents !== product.priceCents) {
    return problem(res, 403, 'Sin permiso', 'Solo el dueño puede cambiar precios.');
  }

  if (priceCents !== product.priceCents) {
    const pct = Math.round(((priceCents - product.priceCents) / product.priceCents) * 100);
    product.lastPriceChange = { at: new Date().toISOString(), pct };
    db.priceHistory.push({ productId: product.id, at: product.lastPriceChange.at, oldCents: product.priceCents, newCents: priceCents, userId: user.id });
  }

  Object.assign(product, pickEditable(input), { priceCents });
  if (product.isService) {
    product.variants = [];
    product.stock = null;
  } else {
    product.variants = mergeVariants(product.variants, input.variants);
    if (product.variants.length) product.stock = product.variants.reduce((s, v) => s + v.stock, 0);
    product.stock ??= 0;
  }
  send(res, 200, withStatus(product));
}

function withStatus(p) {
  return { ...p, stockStatus: stockStatus(p) };
}

function pickEditable(input) {
  return {
    name: input.name.trim(),
    brand: String(input.brand ?? '').trim(),
    barcode: (input.barcode ?? '').trim(),
    categoryId: input.categoryId,
    supplierId: input.supplierId ?? null,
    costCents: input.costCents,
    marginPct: input.marginPct,
    isService: !!input.isService,
    sellBy: input.sellBy,
    minStock: input.isService ? 0 : input.minStock,
    tracksExpiration: !!input.tracksExpiration,
  };
}

async function priceFor(input) {
  const categories = await readData('categories.json');
  const roundTo = categories.find((c) => c.id === input.categoryId)?.roundTo ?? 10;
  return calcPriceCents(input.costCents, input.marginPct, roundTo);
}

/** Las variantes existentes conservan su stock: el stock solo cambia con movimientos. */
function mergeVariants(current, incoming = []) {
  return incoming.map((v) => {
    const existing = v.id && current.find((c) => c.id === v.id);
    return existing ? { ...existing, name: v.name } : { id: newId('v'), name: v.name, stock: 0 };
  });
}

async function validate(input, existing) {
  const bad = (detail) => ({ status: 400, title: 'Datos inválidos', detail });
  if (!input.name?.trim()) return bad('El nombre es obligatorio.');
  const categories = await readData('categories.json');
  if (!categories.some((c) => c.id === input.categoryId)) return bad('La categoría no existe.');
  if (!Number.isInteger(input.costCents) || input.costCents < 0) return bad('El costo no es válido.');
  if (typeof input.marginPct !== 'number' || input.marginPct < 0) return bad('El margen no es válido.');
  if (!['unit', 'unit-and-pack'].includes(input.sellBy)) return bad('"Se vende por" no es válido.');
  if (!input.isService && (!Number.isInteger(input.minStock) || input.minStock < 0)) {
    return bad('El stock mínimo no es válido.');
  }
  if (!Array.isArray(input.variants ?? [])) return bad('Las variantes no son válidas.');
  if ((input.variants ?? []).some((v) => !v.name?.trim())) return bad('Hay una variante sin nombre.');

  const barcode = (input.barcode ?? '').trim();
  if (barcode && db.products.some((p) => p.barcode === barcode && p.id !== existing?.id)) {
    return { status: 409, title: 'Código repetido', detail: `El código ${barcode} ya está en otro producto.` };
  }

  if (existing) {
    const keptIds = new Set((input.variants ?? []).map((v) => v.id).filter(Boolean));
    const removedWithStock = existing.variants.find((v) => !keptIds.has(v.id) && v.stock > 0);
    if (removedWithStock) {
      return {
        status: 409,
        title: 'Variante con stock',
        detail: `"${removedWithStock.name}" tiene ${removedWithStock.stock} u. Ajustá el stock antes de quitarla.`,
      };
    }
  }
  return null;
}
