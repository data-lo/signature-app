/**
 * @jest-environment node
 */
import { POST } from './route';

const fetchMock = jest.fn();

/**
 * Petición multipart como la manda el navegador.
 *
 * @param headers - Cabeceras extra (p. ej. un `content-length` declarado).
 * @returns La petición.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * await POST(multipartRequest());
 * ```
 */
function multipartRequest(headers: Record<string, string> = {}): Request {
  const form = new FormData();
  form.append('file', new File(['<documentAudit/>'], 'auditoria.xml'));
  const request = new Request('http://localhost/api/verify-document', {
    method: 'POST',
    body: form,
  });
  const merged = new Headers(request.headers);
  Object.entries(headers).forEach(([key, value]) => merged.set(key, value));
  return new Request(request, {
    headers: merged,
    duplex: 'half',
  } as RequestInit);
}

describe('POST /api/verify-document', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock;
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('reenvía el cuerpo EN FLUJO al endpoint del backend, con su boundary', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ data: { status: 'VALID' } }, { status: 200 }),
    );
    const request = multipartRequest({ 'x-forwarded-for': '203.0.113.7' });

    const response = await POST(request);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      data: { status: 'VALID' },
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/document\/public\/verify$/);
    expect(init.method).toBe('POST');
    expect(init.duplex).toBe('half');
    // El mismo stream, no una copia en memoria: así no hay tope de 25 MB.
    expect(init.body).toBeInstanceOf(ReadableStream);
    expect(init.headers.get('content-type')).toMatch(
      /^multipart\/form-data; boundary=/,
    );
    expect(init.headers.get('x-forwarded-for')).toBe('203.0.113.7');
  });

  it('devuelve tal cual el código del backend (p. ej. 429 por límite de consultas)', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ message: 'ThrottlerException' }, { status: 429 }),
    );

    const response = await POST(multipartRequest());

    expect(response.status).toBe(429);
  });

  it('rechaza con 413 un cuerpo declarado mayor que el tope, sin llamar al backend', async () => {
    const response = await POST(
      multipartRequest({ 'content-length': String(200 * 1024 * 1024) }),
    );

    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('responde 502 si no puede contactar al backend', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    const response = await POST(multipartRequest());

    expect(response.status).toBe(502);
  });

  it('responde 504 si el backend no contesta a tiempo', async () => {
    fetchMock.mockRejectedValue(
      new DOMException(
        'The operation was aborted due to timeout',
        'TimeoutError',
      ),
    );

    const response = await POST(multipartRequest());

    expect(response.status).toBe(504);
  });
});
