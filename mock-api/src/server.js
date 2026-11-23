import { createServer } from 'node:http';
import { problem } from './http.js';
import { getUsers, login } from './routes/auth.js';
import { getStore } from './routes/store.js';

const PORT = Number(process.env.PORT ?? 3000);
/** Demora artificial en ms para ver estados de carga: MOCK_DELAY=1500 npm start */
const DELAY = Number(process.env.MOCK_DELAY ?? 300);

/** Para agregar un endpoint: sumá una línea acá y su handler en src/routes/. */
const routes = {
  'GET /api/health': (_req, res) => res.end('ok'),
  'GET /api/store': getStore,
  'GET /api/auth/users': getUsers,
  'POST /api/auth/login': login,
};

const server = createServer(async (req, res) => {
  const started = Date.now();
  const path = new URL(req.url ?? '/', 'http://localhost').pathname;
  const handler = routes[`${req.method} ${path}`];

  res.on('finish', () =>
    console.log(`${req.method} ${path} → ${res.statusCode} (${Date.now() - started} ms)`),
  );

  try {
    if (DELAY > 0) await new Promise((r) => setTimeout(r, DELAY));
    if (!handler) return problem(res, 404, 'No encontrado', `${req.method} ${path} no existe en el mock.`);
    await handler(req, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) problem(res, err.status ?? 500, 'Error del mock', err.message);
  }
});

server.listen(PORT, () => {
  console.log(`Mock API en http://localhost:${PORT} (demora ${DELAY} ms)`);
  console.log(Object.keys(routes).map((r) => `  ${r}`).join('\n'));
});
