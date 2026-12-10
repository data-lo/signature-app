/**
 * Puente de la consulta pública `/verify` hacia `POST /api/v1/document/public/verify`.
 *
 * Bug corregido: "al cargar un XML de auditoría, Verify tarda demasiado y no muestra nada". La
 * consulta iba por el rewrite genérico `/api/*` de `next.config.ts`, y ese proxy reenvía el cuerpo
 * desde una copia que Next corta en `middlewareClientMaxBodySize` (25 MB). Con un XML más grande,
 * el backend recibía un multipart incompleto y se quedaba esperando bytes que nunca llegaban,
 * hasta que el proxy se rendía a los 2 minutos (`proxyTimeout`) con un 500 "socket hang up". El
 * backend en sí resuelve un XML de 130 MB en menos de un segundo: la demora era toda del proxy.
 *
 * Este handler gana al rewrite (las rutas del sistema de archivos van antes) y reenvía el cuerpo
 * EN FLUJO, sin copiarlo en memoria ni recortarlo. Subir el tope del rewrite habría resuelto lo
 * mismo, pero para todas las rutas de `/api/*` y guardando en memoria cada cuerpo entero, en un
 * endpoint público y sin sesión.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Base del backend vista desde el servidor de Next (ver `lib/server/backend-request.ts`). */
const BACKEND_URL = process.env.BACKEND_URL_RUNTIME ?? 'http://backend:4000';

/** Endpoint de verificación de signature-server. */
const BACKEND_VERIFY_PATH = '/api/v1/document/public/verify';

/**
 * Cuerpo más grande que se acepta reenviar: el tope del XML de auditoría en el backend
 * (`MAX_VERIFICATION_XML_BYTES`, 128 MiB) más 1 MiB para las cabeceras del multipart.
 */
const MAX_VERIFY_REQUEST_BYTES = 129 * 1024 * 1024;

/** Lo que el handler espera al backend antes de rendirse: igual que el `proxyTimeout` del rewrite. */
const UPSTREAM_TIMEOUT_MS = 120_000;

/**
 * Respuesta de error con la forma que ya devuelve el backend (`{ message }`), para que el cliente
 * la trate igual venga de donde venga.
 *
 * @param status - Código HTTP.
 * @param message - Explicación para el log; la pantalla usa su propio texto según el código.
 * @returns La respuesta JSON.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * return errorResponse(413, 'El archivo supera el tamaño máximo.');
 * ```
 */
function errorResponse(status: number, message: string): Response {
  return Response.json({ statusCode: status, message }, { status });
}

/**
 * Reenvía la verificación al backend sin pasar por el proxy genérico de `/api/*`.
 *
 * - Rechaza de entrada (413) un cuerpo declarado mayor que `MAX_VERIFY_REQUEST_BYTES`, sin leerlo:
 *   el backend lo descartaría igual y así no viaja.
 * - Conserva `Content-Type` (con el `boundary` del multipart) y `X-Forwarded-For`. El cuerpo va
 *   en flujo (chunked), así que `Content-Length` lo pone `fetch`, no se copia.
 * - Devuelve tal cual el código y el cuerpo del backend (200 con el resultado, 429 por límite de
 *   consultas, etc.).
 *
 * @param request - Petición multipart del navegador con el campo `file`.
 * @returns La respuesta del backend, o 413 / 502 / 504 generados aquí.
 *
 * @throws Nada: los fallos de red o de tiempo se convierten en 502 y 504.
 *
 * @example
 * ```ts
 * // Desde el navegador:
 * await fetch('/api/verify-document', { method: 'POST', body: formData });
 * ```
 */
export async function POST(request: Request): Promise<Response> {
  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (declaredLength > MAX_VERIFY_REQUEST_BYTES) {
    return errorResponse(413, 'El archivo supera el tamaño máximo permitido.');
  }
  if (!request.body) {
    return errorResponse(400, 'La petición no trae ningún archivo.');
  }

  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) headers.set('x-forwarded-for', forwardedFor);

  let upstream: Response;
  try {
    upstream = await fetch(`${BACKEND_URL}${BACKEND_VERIFY_PATH}`, {
      method: 'POST',
      headers,
      body: request.body,
      // Necesario para mandar un ReadableStream como cuerpo (undici); los tipos de DOM no lo
      // declaran todavía.
      duplex: 'half',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      cache: 'no-store',
    } as RequestInit & { duplex: 'half' });
  } catch (error) {
    const timedOut =
      error instanceof DOMException && error.name === 'TimeoutError';
    return timedOut
      ? errorResponse(504, 'El servicio de verificación no respondió a tiempo.')
      : errorResponse(502, 'No se pudo contactar al servicio de verificación.');
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'content-type':
        upstream.headers.get('content-type') ?? 'application/json',
      'cache-control': 'no-store',
    },
  });
}
