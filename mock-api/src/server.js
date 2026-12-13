import { createServer } from 'node:http';
import { problem } from './http.js';
import { getUsers, login } from './routes/auth.js';
import { getCategories, getSuppliers } from './routes/catalog.js';
import { createProduct, getProduct, listProducts, updateProduct } from './routes/products.js';
import { createQr, getQr, simulateQr } from './routes/payments.js';
import { bulkUpdatePrices } from './routes/prices.js';
import { getQuickSale, resetQuickSale, saveQuickSale } from './routes/quick-sale.js';
import { createSale } from './routes/sales.js';
import { getStore } from './routes/store.js';

const PORT = Number(process.env.PORT ?? 3000);
/** Demora artificial en ms para ver estados de carga: MOCK_DELAY=1500 npm start */
const DELAY = Number(process.env.MOCK_DELAY ?? 300);

/**
 * Para agregar un endpoint: sumá una línea acá y su handler en src/routes/.
 * Los segmentos `:nombre` se reciben en `ctx.params`; la query string en `ctx.query`.
 */
const routes = [
  ['GET', '/api/health', (_req, res) => res.end('ok')],
  ['GET', '/api/store', getStore],
  ['GET', '/api/auth/users', getUsers],
  ['POST', '/api/auth/login', login],
  ['GET', '/api/categories', getCategories],
  ['GET', '/api/suppliers', getSuppliers],
  ['GET', '/api/products', listProducts],
  ['GET', '/api/products/:id', getProduct],
  ['POST', '/api/products', createProduct],
  ['PUT', '/api/products/:id', updateProduct],
  ['POST', '/api/prices/bulk-update', bulkUpdatePrices],
  ['GET', '/api/quick-sale', getQuickSale],
  ['PUT', '/api/quick-sale', saveQuickSale],
  ['DELETE', '/api/quick-sale', resetQuickSale],
  ['POST', '/api/sales', createSale],
  ['POST', '/api/payments/qr', createQr],
  ['GET', '/api/payments/qr/:id', getQr],
  ['POST', '/api/payments/qr/:id/simulate', simulateQr],
].map(([method, pattern, handler]) => ({ method, pattern, handler, match: compile(pattern) }));

function compile(pattern) {
  const keys = [];
  const regex = new RegExp(
    '^' + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '/?$',
  );
  return (path) => {
    const m = regex.exec(path);
    return m && Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
  };
}

const server = createServer(async (req, res) => {
  const started = Date.now();
  const url = new URL(req.url ?? '/', 'http://localhost');
  const path = url.pathname;

  res.on('finish', () =>
    console.log(`${req.method} ${path} → ${res.statusCode} (${Date.now() - started} ms)`),
  );

  try {
    if (DELAY > 0) await new Promise((r) => setTimeout(r, DELAY));
    for (const route of routes) {
      if (route.method !== req.method) continue;
      const params = route.match(path);
      if (params) return await route.handler(req, res, { params, query: url.searchParams });
    }
    problem(res, 404, 'No encontrado', `${req.method} ${path} no existe en el mock.`);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) problem(res, err.status ?? 500, 'Error del mock', err.message);
  }
});

server.listen(PORT, () => {
  console.log(`Mock API en http://localhost:${PORT} (demora ${DELAY} ms)`);
  console.log(routes.map((r) => `  ${r.method.padEnd(5)} ${r.pattern}`).join('\n'));
});
