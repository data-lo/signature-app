import {
  MAX_VERIFICATION_PDF_SIZE,
  MAX_VERIFICATION_XML_SIZE,
  UNSUPPORTED_VERIFICATION_FILE_MESSAGE,
  documentVerificationResultSchema,
  validateVerificationFile,
} from './_schemas';

function fileOf(name: string, type: string, content: BlobPart = 'x') {
  return new File([content], name, { type });
}

describe('validateVerificationFile', () => {
  it.each([
    ['PDF sin tipo MIME', fileOf('contrato.pdf', '')],
    ['PDF final', fileOf('contrato.pdf', 'application/pdf')],
    ['extensión en mayúsculas', fileOf('CONTRATO.PDF', 'application/pdf')],
    ['XML de auditoría', fileOf('auditoria.xml', 'application/xml')],
    ['XML informado como text/xml', fileOf('auditoria.xml', 'text/xml')],
    ['XML sin tipo MIME', fileOf('AUDITORIA.XML', '')],
  ])('acepta %s', (_, file) => {
    expect(validateVerificationFile(file)).toBeNull();
  });

  it.each([
    [
      'un Word',
      fileOf(
        'contrato.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ),
    ],
    ['una imagen', fileOf('foto.png', 'image/png')],
    ['un .xml con tipo de imagen', fileOf('auditoria.xml', 'image/png')],
    ['un PDF sin extensión', fileOf('contrato', 'application/pdf')],
    ['un .pdf con tipo XML', fileOf('contrato.pdf', 'application/xml')],
  ])('rechaza %s', (_, file) => {
    expect(validateVerificationFile(file)).toBe(
      UNSUPPORTED_VERIFICATION_FILE_MESSAGE,
    );
  });

  it('rechaza un archivo vacío', () => {
    expect(
      validateVerificationFile(fileOf('a.pdf', 'application/pdf', '')),
    ).toMatch(/vacío/);
  });

  /** Cada tipo con el tope del backend: el XML lleva imágenes en base64 y puede ser grande. */
  it.each([
    ['un PDF', 'a.pdf', 'application/pdf', MAX_VERIFICATION_PDF_SIZE, /25 MB/],
    ['un XML', 'a.xml', 'text/xml', MAX_VERIFICATION_XML_SIZE, /128 MB/],
  ])('rechaza %s que supera su tope', (_, name, type, max, message) => {
    const file = fileOf(name, type);
    Object.defineProperty(file, 'size', { value: max + 1 });

    expect(validateVerificationFile(file)).toMatch(message);
  });

  it.each([
    ['un XML de 30 MB', 'a.xml', 'text/xml', 30 * 1024 * 1024],
    [
      'un PDF de 25 MB exactos',
      'a.pdf',
      'application/pdf',
      MAX_VERIFICATION_PDF_SIZE,
    ],
  ])('acepta %s', (_, name, type, size) => {
    const file = fileOf(name, type);
    Object.defineProperty(file, 'size', { value: size });

    expect(validateVerificationFile(file)).toBeNull();
  });

  it('sin archivo no hay mensaje', () => {
    expect(validateVerificationFile(null)).toBeNull();
  });
});

describe('documentVerificationResultSchema', () => {
  it('acepta un resultado mínimo, sólo con el estado', () => {
    expect(
      documentVerificationResultSchema.parse({ status: 'NOT_FOUND' }),
    ).toEqual({
      status: 'NOT_FOUND',
    });
  });

  it.each([
    'VALID',
    'COMPROMISED',
    'NOT_FOUND',
    'UNSUPPORTED_FILE',
    'INVALID_FILE',
  ])('acepta el estado %s del backend', (status) => {
    expect(documentVerificationResultSchema.parse({ status }).status).toBe(
      status,
    );
  });

  it('acepta la respuesta VALID completa del backend', () => {
    const response = {
      status: 'VALID',
      artifactType: 'AUDIT_XML',
      message: 'El archivo corresponde a un documento verificable.',
      document: {
        id: 'doc-1',
        fileName: 'contrato.pdf',
        signedAt: '2026-09-12T01:17:32.888Z',
      },
    };

    expect(documentVerificationResultSchema.parse(response)).toEqual(response);
  });

  it('rechaza un estado desconocido', () => {
    expect(() =>
      documentVerificationResultSchema.parse({ status: 'MAYBE' }),
    ).toThrow();
  });
});
