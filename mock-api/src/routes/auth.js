import { problem, readData, readJsonBody, send } from '../http.js';

const TOKEN_HOURS = 12;

const publicUser = ({ id, name, role }) => ({ id, name, role });

/** GET /api/auth/users — usuarios habilitados para ingresar (sin PIN). */
export async function getUsers(_req, res) {
  const users = await readData('users.json');
  send(res, 200, users.filter((u) => u.active).map(publicUser));
}

/** POST /api/auth/login — { userId, pin, register, shift } → { token, expiresAt, user }. */
export async function login(req, res) {
  const { userId, pin, register, shift } = await readJsonBody(req);
  const [users, store] = await Promise.all([readData('users.json'), readData('store.json')]);

  if (!userId || !pin || register == null || !shift) {
    return problem(res, 400, 'Datos incompletos', 'Faltan userId, pin, register o shift.');
  }
  if (!store.registers.includes(register)) {
    return problem(res, 400, 'Caja inválida', `La caja ${register} no existe.`);
  }
  if (!store.shifts.some((s) => s.value === shift)) {
    return problem(res, 400, 'Turno inválido', `El turno "${shift}" no existe.`);
  }

  const user = users.find((u) => u.id === userId && u.active);
  if (!user || user.pin !== pin) {
    return problem(res, 401, 'PIN incorrecto', 'El usuario o el PIN no coinciden.');
  }

  const expiresAt = new Date(Date.now() + TOKEN_HOURS * 3600_000).toISOString();
  send(res, 200, { token: fakeJwt(user, expiresAt), expiresAt, user: publicUser(user) });
}

/** JWT sin firma válida: alcanza para probar el interceptor y leer los claims. */
function fakeJwt(user, expiresAt) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const header = b64({ alg: 'none', typ: 'JWT' });
  const payload = b64({
    sub: user.id,
    name: user.name,
    role: user.role,
    exp: Math.floor(new Date(expiresAt).getTime() / 1000),
  });
  return `${header}.${payload}.mock`;
}
