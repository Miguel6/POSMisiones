import { readFile } from 'node:fs/promises';

const DATA_DIR = new URL('../data/', import.meta.url);

/** Lee un archivo de /data en cada request: editás el JSON y el cambio se ve al instante. */
export async function readData(name) {
  return JSON.parse(await readFile(new URL(name, DATA_DIR), 'utf8'));
}

export function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

/** Error con el formato ProblemDetails de ASP.NET Core. */
export function problem(res, status, title, detail) {
  res.writeHead(status, { 'Content-Type': 'application/problem+json; charset=utf-8' });
  res.end(JSON.stringify({ status, title, detail }));
}

export async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error('JSON inválido'), { status: 400 });
  }
}
