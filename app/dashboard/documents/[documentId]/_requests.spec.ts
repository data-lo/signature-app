import apiClient from '@/lib/axios';
import {
  getDocumentDetailRequest,
  rejectDocumentRequest,
  signDocumentRequest,
} from './_requests';

jest.mock('@/lib/axios', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
}));

const mockedGet = apiClient.get as jest.Mock;
const mockedPost = apiClient.post as jest.Mock;
const mockedPatch = apiClient.patch as jest.Mock;

const DOCUMENT_ID = 'doc-1';
const GEOLOCATION = { latitude: 19.4326, longitude: -99.1332, accuracy: 15 };

/**
 * Historia "Renombrar endpoints del flujo de firma": consultar, firmar y rechazar van contra
 * `/signing-workflows/:workflowId`, cuyo id es el del documento. Sólo cambian la ruta y el verbo;
 * el cuerpo y la respuesta son los de siempre.
 */
describe('requests del flujo de firma', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('consulta el detalle con GET /signing-workflows/:workflowId', async () => {
    mockedGet.mockResolvedValue({ data: { data: { id: DOCUMENT_ID } } });

    await expect(getDocumentDetailRequest(DOCUMENT_ID)).resolves.toEqual({
      id: DOCUMENT_ID,
    });
    expect(mockedGet).toHaveBeenCalledWith(
      `/api/v1/signing-workflows/${DOCUMENT_ID}`,
    );
  });

  it('firma con POST /signing-workflows/:workflowId/sign y el mismo multipart', async () => {
    mockedPost.mockResolvedValue({
      data: { data: { id: DOCUMENT_ID, documentCompleted: false } },
    });
    const keyFile = new File(['key'], 'llave.key');
    const cerFile = new File(['cer'], 'certificado.cer');

    await expect(
      signDocumentRequest(DOCUMENT_ID, {
        geolocation: GEOLOCATION,
        advancedSignature: { password: 'secreta', keyFile, cerFile },
      }),
    ).resolves.toEqual({ id: DOCUMENT_ID, documentCompleted: false });

    const [url, formData] = mockedPost.mock.calls[0];
    expect(url).toBe(`/api/v1/signing-workflows/${DOCUMENT_ID}/sign`);
    expect((formData as FormData).get('geolocation')).toBe(
      JSON.stringify(GEOLOCATION),
    );
    expect((formData as FormData).get('password')).toBe('secreta');
    expect((formData as FormData).get('key')).toBeInstanceOf(File);
    expect((formData as FormData).get('cer')).toBeInstanceOf(File);
    expect(mockedPatch).not.toHaveBeenCalled();
  });

  it('rechaza con POST /signing-workflows/:workflowId/decline y el motivo', async () => {
    mockedPost.mockResolvedValue({ data: {} });

    await rejectDocumentRequest(DOCUMENT_ID, 'Los montos no coinciden');

    expect(mockedPost).toHaveBeenCalledWith(
      `/api/v1/signing-workflows/${DOCUMENT_ID}/decline`,
      { reason: 'Los montos no coinciden' },
    );
    expect(mockedPatch).not.toHaveBeenCalled();
  });
});
