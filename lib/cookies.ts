import Cookies from 'js-cookie';

export const TOKEN_COOKIE_NAME = 'token';

/**
 * Vigencia de la sesión que emite el backend: 4 horas (`ACCESS_TOKEN_TTL_SECONDS` en
 * signature-server). Sólo se usa como respaldo si el token no trae `exp`: lo normal es que la
 * cookie venza con el `exp` del propio JWT.
 */
export const SESSION_TTL_MS = 4 * 60 * 60 * 1000;

/**
 * Lee `exp` directamente del JWT en vez de asumir una duración fija — si
 * `JWT_EXPIRES_IN` cambia en el backend, la cookie deja de desincronizarse
 * de la vigencia real del token (la cookie sobreviviendo a un token ya
 * expirado, o viceversa, es justo lo que produce un /home -> /login
 * inesperado bastante tiempo después de iniciar sesión).
 */
function getTokenExpiry(token: string): Date | null {
  try {
    const payloadSegment = token.split('.')[1];
    if (!payloadSegment) return null;
    const base64 = payloadSegment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      '=',
    );
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    return typeof payload.exp === 'number' ? new Date(payload.exp * 1000) : null;
  } catch {
    return null;
  }
}

/**
 * Guarda el JWT de sesión en la cookie que leen el middleware y el cliente HTTP.
 *
 * La cookie vence exactamente con el `exp` del token (4 horas tras el login): así no sobrevive a
 * un token vencido ni desaparece antes. Si el token no trae `exp`, vence a las 4 horas
 * (`SESSION_TTL_MS`), la misma vigencia que emite el backend.
 *
 * @param token - JWT devuelto por el login o por la verificación del registro.
 * @returns Nada.
 *
 * @example
 * setAuthToken(data.token);
 */
export function setAuthToken(token: string): void {
  const isSecure = typeof window !== 'undefined' && window.location.protocol === 'https:';
  Cookies.set(TOKEN_COOKIE_NAME, token, {
    expires: getTokenExpiry(token) ?? new Date(Date.now() + SESSION_TTL_MS),
    sameSite: 'lax',
    secure: isSecure,
  });
}

export function getAuthToken(): string | undefined {
  return Cookies.get(TOKEN_COOKIE_NAME);
}

export function clearAuthToken(): void {
  Cookies.remove(TOKEN_COOKIE_NAME);
}
