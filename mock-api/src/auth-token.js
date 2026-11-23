/** Lee los claims del token falso que emite /api/auth/login. Devuelve null si no hay token. */
export function currentUser(req) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (claims.exp * 1000 < Date.now()) return null;
    return { id: claims.sub, name: claims.name, role: claims.role };
  } catch {
    return null;
  }
}
