import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, within } from '@/test-utils';
import PublicDocumentView from './PublicDocumentView';
import { usePublicDocument } from '../_hooks/usePublicDocument';
import { DocumentStatus, SignatureType } from '@/lib/enums/document';
import type {
  PublicDocumentView as PublicDocumentViewData,
  PublicSigner,
} from '../_requests';
import { CanonicalXmlDownloadError } from '../_utils/download-canonical-xml';
import { AuditXmlDownloadError } from '../_utils/download-audit-xml';

jest.mock('../_hooks/usePublicDocument');
/**
 * El parámetro `firma` de la URL es lo único que esta pantalla toma del router, y es lo que el QR
 * de una firma avanzada usa para señalar a su firmante.
 */
let searchParams = new URLSearchParams();
jest.mock('next/navigation', () => ({
  useSearchParams: () => searchParams,
}));
jest.mock('./PublicPdfViewer', () => ({
  __esModule: true,
  default: ({ file }: { file: string }) => (
    <div>PublicPdfViewer file={file}</div>
  ),
}));
// La mecánica de decodificar Base64 y disparar la descarga (atob, Blob, URL.createObjectURL) se
// prueba aparte en download-base64-evidence.spec.ts; acá solo importa que el botón la invoque con
// el contenido y el nombre de archivo correctos.
jest.mock('../_utils/download-base64-evidence', () => ({
  downloadBase64Evidence: jest.fn(),
}));
/**
 * Igual que con el Base64: la mecánica de traer el XML, validarlo y guardarlo se prueba en
 * `download-canonical-xml.spec.ts`. `CanonicalXmlDownloadError` se conserva real porque el
 * componente decide por su tipo qué mensaje mostrar.
 */
jest.mock('../_utils/download-canonical-xml', () => ({
  ...jest.requireActual('../_utils/download-canonical-xml'),
  downloadCanonicalXml: jest.fn(),
}));
/**
 * El XML de auditoría se pide igual que el canónico: la mecánica (fetch, comprobación del estatus
 * y guardado del blob) se prueba en `download-audit-xml.spec.ts`. `AuditXmlDownloadError` se
 * conserva real porque el componente decide por su tipo qué mensaje mostrar.
 */
jest.mock('../_utils/download-audit-xml', () => ({
  ...jest.requireActual('../_utils/download-audit-xml'),
  downloadAuditXml: jest.fn(),
}));
jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { error: jest.fn(), success: jest.fn() },
}));

const mockedUsePublicDocument = usePublicDocument as jest.Mock;

// jsdom no implementa `scrollIntoView`; la tarjeta resaltada lo llama al montarse.
Element.prototype.scrollIntoView = jest.fn();
const mockedDownloadBase64Evidence = jest.requireMock(
  '../_utils/download-base64-evidence',
).downloadBase64Evidence as jest.Mock;
const mockedDownloadCanonicalXml = jest.requireMock(
  '../_utils/download-canonical-xml',
).downloadCanonicalXml as jest.Mock;
const mockedDownloadAuditXml = jest.requireMock('../_utils/download-audit-xml')
  .downloadAuditXml as jest.Mock;
const mockedToastError = jest.requireMock('react-hot-toast').default
  .error as jest.Mock;

function buildSigner(overrides: Partial<PublicSigner> = {}): PublicSigner {
  return {
    id: 'collab-1',
    name: 'Isaay Sosa',
    signatureType: SignatureType.Simple,
    signatureTypeLabel: 'Digital Simple',
    legalBacking:
      'Firma Electrónica Simple (Arts. 89, 90 y 93 del Código de Comercio)',
    ipAddress: '187.190.12.4',
    signedAt: '2026-03-15T23:55:00.000Z',
    otpCode: '482915',
    certificateSerialNumber: null,
    electronicSignature: null,
    ...overrides,
  };
}

/** Documento pendiente: el backend manda solo nombres, todo lo demás en null. */
function buildPending(
  overrides: Partial<PublicDocumentViewData> = {},
): PublicDocumentViewData {
  return {
    id: 'doc-1',
    fileName: 'contrato.pdf',
    status: DocumentStatus.PendingSignature,
    isCompleted: false,
    sealingPending: false,
    secureUrl: null,
    expiresIn: null,
    hash: null,
    totalPages: null,
    createdBy: null,
    conservationRecord: null,
    signers: [
      {
        id: 'collab-1',
        name: 'Isaay Sosa',
        signatureType: null,
        signatureTypeLabel: '',
        legalBacking: '',
        ipAddress: '',
        signedAt: null,
        otpCode: null,
        certificateSerialNumber: null,
        electronicSignature: null,
      },
      {
        id: 'collab-2',
        name: 'María López',
        signatureType: null,
        signatureTypeLabel: '',
        legalBacking: '',
        ipAddress: '',
        signedAt: null,
        otpCode: null,
        certificateSerialNumber: null,
        electronicSignature: null,
      },
    ],
    downloads: { nom151: false, timestamp: false, canonical: false },
    sealEvidence: { timestampFileBase64: null, integrityFileBase64: null },
    integrityTsaCertificate: null,
    ...overrides,
  };
}

function buildCompleted(
  overrides: Partial<PublicDocumentViewData> = {},
): PublicDocumentViewData {
  return {
    id: 'doc-1',
    fileName: 'contrato.pdf',
    status: DocumentStatus.Completed,
    isCompleted: true,
    sealingPending: false,
    secureUrl: 'https://minio/finalized-documents/doc-1',
    expiresIn: 86400,
    hash: 'hash-firmado-abc123',
    totalPages: 12,
    createdBy: 'creador@correo.com',
    conservationRecord: {
      tsaCertificate: null,
      serialNumber: null,
      issuedAt: '2026-03-15T23:55:00.000Z',
    },
    signers: [buildSigner()],
    downloads: { nom151: true, timestamp: true, canonical: true },
    sealEvidence: {
      timestampFileBase64: 'dHNyLWVuLWJhc2U2NA==',
      integrityFileBase64: 'bm9tMTUxLWVuLWJhc2U2NA==',
    },
    integrityTsaCertificate: {
      serialNumber: '4A1B2C3D',
      issuedAt: '2026-08-27T18:06:37.000Z',
    },
    ...overrides,
  };
}

function mockData(data: PublicDocumentViewData | undefined) {
  mockedUsePublicDocument.mockReturnValue({
    data,
    isLoading: false,
    isError: false,
  });
}

describe('PublicDocumentView', () => {
  beforeEach(() => {
    // Sin parámetro salvo que la prueba lo ponga: es el caso de quien entra por el enlace normal.
    searchParams = new URLSearchParams();
  });

  it('muestra un indicador de carga mientras isLoading es true', () => {
    mockedUsePublicDocument.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
    });

    renderWithProviders(<PublicDocumentView documentId="doc-1" />);

    expect(screen.queryByText(/contrato\.pdf/i)).not.toBeInTheDocument();
  });

  it('muestra "Documento no encontrado" si la petición falla (404 / id inválido)', () => {
    mockedUsePublicDocument.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    });

    renderWithProviders(<PublicDocumentView documentId="missing" />);

    expect(screen.getByText(/documento no encontrado/i)).toBeInTheDocument();
  });

  /**
   * Documento a medio firmar: aviso, nombre del documento y nombres de los firmantes. Nada más —
   * ni estatus individual, ni evidencia, ni constancia, ni descargas. Esta URL no pide sesión, así
   * que lo que NO se muestra es tan parte de la historia como lo que sí.
   */
  describe('documento pendiente de firmas', () => {
    it('muestra el estado de vista previa y permite actualizarlo sin iconos', async () => {
      const refresh = jest.fn();
      mockedUsePublicDocument.mockReturnValue({ data: buildPending(), isLoading: false, isError: false, isFetching: false, refetch: refresh });
      renderWithProviders(<PublicDocumentView documentId="doc-1" />);
      const preview = screen.getByRole('main');
      expect(within(preview).getByRole('heading', { name: 'Vista previa no disponible aún' })).toBeInTheDocument();
      expect(within(preview).getByText('El documento sigue en proceso. Podrás visualizarlo aquí en cuanto finalicen las firmas pendientes.')).toBeInTheDocument();
      expect(preview.querySelector('svg')?.closest('.invisible')).toBeInTheDocument();
      expect(preview).toHaveClass('min-h-dvh');
      expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
      await userEvent.click(within(preview).getByRole('button', { name: 'Actualizar vista' }));
      expect(refresh).toHaveBeenCalledTimes(1);
    });

    it('deshabilita la actualización mientras consulta y muestra errores sin perder la vista', () => {
      mockedUsePublicDocument.mockReturnValue({ data: buildPending(), isLoading: false, isError: true, isRefetchError: true, isFetching: true, refetch: jest.fn() });
      renderWithProviders(<PublicDocumentView documentId="doc-1" />);
      expect(screen.getByRole('button', { name: 'Actualizando' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Actualizando' }).querySelector('svg.animate-spin')).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent('No se pudo actualizar la vista');
      expect(screen.getByRole('heading', { name: 'Vista previa no disponible aún' })).toBeInTheDocument();
    });

    it('muestra el documento al recibir la respuesta completada', async () => {
      mockedUsePublicDocument.mockReturnValue({ data: buildPending(), isLoading: false, isError: false, isFetching: false, refetch: jest.fn() });
      const view = renderWithProviders(<PublicDocumentView documentId="doc-1" />);
      expect(screen.getByRole('heading', { name: 'Vista previa no disponible aún' })).toBeInTheDocument();
      mockData(buildCompleted());
      view.rerender(<PublicDocumentView documentId="doc-1" />);
      expect(screen.queryByRole('heading', { name: 'Vista previa no disponible aún' })).not.toBeInTheDocument();
      expect(await screen.findByText('PublicPdfViewer file=https://minio/finalized-documents/doc-1')).toBeInTheDocument();
    });

    it('muestra los firmantes sin título ni aviso de estado', () => {
      mockData(buildPending({ secureUrl: 'https://example.test/document.pdf' }));

      renderWithProviders(<PublicDocumentView documentId="doc-1" />);

      expect(screen.queryByRole('heading', { name: 'Información de verificación' })).not.toBeInTheDocument();
      expect(screen.queryByText('Firmas incompletas')).not.toBeInTheDocument();
      expect(screen.queryByText('Este documento aún no cuenta con todas las firmas requeridas.')).not.toBeInTheDocument();
      expect(screen.getByText('Isaay Sosa')).toBeInTheDocument();
      expect(screen.getByText('María López')).toBeInTheDocument();
      // Por rol y no por texto: los títulos de sección tienen que ser encabezados de verdad.
      // Es una pantalla de consulta que se abre desde el teléfono tras escanear un QR, y sin
      // encabezados un lector de pantalla no puede saltar entre secciones.
      expect(
        screen.getByRole('heading', { name: 'Firmantes (2)' }),
      ).toBeInTheDocument();
    });

    it('no muestra evidencia, información de PSC, descargas ni el visor', () => {
      mockData(buildPending());

      renderWithProviders(<PublicDocumentView documentId="doc-1" />);

      expect(screen.queryByText(/^hash$/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/^ip$/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/^sustentada$/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/nom-151/i)).not.toBeInTheDocument();
      expect(
        screen.queryByRole('link', { name: /constancia nom-151/i }),
      ).not.toBeInTheDocument();
      expect(screen.queryByText(/PublicPdfViewer/)).not.toBeInTheDocument();
      // El XML de auditoría sólo se ofrece para documentos firmados: mientras la firma no se
      // completa no hay expediente que auditar, y esta URL no pide sesión.
      expect(
        screen.queryByRole('button', { name: /xml de auditoría/i }),
      ).not.toBeInTheDocument();
    });

    it.each([DocumentStatus.Rejected, DocumentStatus.Cancelled, DocumentStatus.Expired])(
      'no muestra avisos de estado para %s',
      (status) => {
        mockData(buildPending({ status }));
        renderWithProviders(<PublicDocumentView documentId="doc-1" />);
        expect(screen.queryByText(/lo rechazó|fue cancelado|venció su fecha límite/i)).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Actualizar vista' })).not.toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Firmantes (2)' })).toBeInTheDocument();
      },
    );

  });

  describe('firmantes pendientes', () => {
    it('usa la tarjeta de participantes sin atribuir estatus individuales', () => {
      mockData(buildPending({ secureUrl: 'https://example.test/document.pdf' }));
      renderWithProviders(<PublicDocumentView documentId="doc-1" />);
      const card = screen.getByRole('region', { name: 'Participantes' });
      expect(within(card).getByRole('heading', { name: 'Firmantes (2)' })).toBeInTheDocument();
      for (const row of card.querySelectorAll('[data-slot="participant"]')) {
        expect(row).not.toHaveTextContent(/pendiente|firmado|firmó|rechaz/i);
        expect(row.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
      }
      expect(within(card).queryByRole('button', { name: /detalles/i })).not.toBeInTheDocument();
    });

    it('muestra todos los firmantes y el estado vacío', () => {
      mockData(buildPending({ signers: [], secureUrl: 'https://example.test/document.pdf' }));
      renderWithProviders(<PublicDocumentView documentId="doc-1" />);
      expect(screen.getByText('Este documento no tiene firmantes registrados.')).toBeInTheDocument();
    });
  });

  describe('documento completado', () => {
    it('muestra la información sin título ni aviso de documento firmado', () => {
      mockData(buildCompleted());

      renderWithProviders(<PublicDocumentView documentId="doc-1" />);

      expect(screen.queryByText('Este documento ha sido firmado por todos sus participantes.')).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Información de verificación' })).not.toBeInTheDocument();
      // Mismo criterio que en el panel de pendiente: las cinco secciones son encabezados.
      for (const titulo of [
        /^constancia de conservación$/i,
        /^firmantes \(1\)$/i,
      ]) {
        expect(
          screen.getByRole('heading', { name: titulo }),
        ).toBeInTheDocument();
      }
      expect(screen.getByText('doc-1')).toBeInTheDocument();
      expect(screen.getByText('12 páginas')).toBeInTheDocument();
      expect(screen.getByText('creador@correo.com')).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Información del documento' })).not.toBeInTheDocument();
      expect(screen.getByTitle('hash-firmado-abc123')).toHaveTextContent('hash-fir…');
      expect(screen.queryByRole('button', { name: 'Compartir' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Descargar' })).not.toBeInTheDocument();
    });

    it('copia el hash completo desde el encabezado', async () => {
      const user = userEvent.setup();
      mockData(buildCompleted());
      renderWithProviders(<PublicDocumentView documentId="doc-1" />);
      await user.click(screen.getByRole('button', { name: 'Copiar hash' }));
      expect(await navigator.clipboard.readText()).toBe('hash-firmado-abc123');
    });

    // `findByText`: el visor se carga con `dynamic(..., { ssr: false })` —react-pdf necesita el
    // DOM y con un import estático reventaba el SSR de la página—, así que aparece un tick después
    // del primer render.
    it('renderiza el visor con la secureUrl devuelta por el backend', async () => {
      mockData(buildCompleted());

      renderWithProviders(<PublicDocumentView documentId="doc-1" />);

      expect(
        await screen.findByText(
          'PublicPdfViewer file=https://minio/finalized-documents/doc-1',
        ),
      ).toBeInTheDocument();
      const viewer = screen.getByRole('region', { name: 'Documento firmado' });
      const information = screen.getByRole('complementary', { name: 'Información de verificación' });
      expect(viewer.compareDocumentPosition(information) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('bug de datos inconsistentes: completado pero sin secureUrl no renderiza el visor', () => {
      mockData(buildCompleted({ secureUrl: null }));

      renderWithProviders(<PublicDocumentView documentId="doc-1" />);

      expect(screen.queryByText(/PublicPdfViewer/)).not.toBeInTheDocument();
    });

    describe('constancia de conservación (NOM-151)', () => {
      it('usa fecha corta y hora tanto para la constancia como para el certificado', () => {
        const issuedAt = new Date(2026, 11, 9, 15, 52).toISOString();
        const certificateDate = new Date(2026, 4, 7, 18, 0).toISOString();
        mockData(buildCompleted({
          conservationRecord: { issuedAt, tsaCertificate: null, serialNumber: null },
          integrityTsaCertificate: { issuedAt: certificateDate, serialNumber: '00E4' },
        }));
        renderWithProviders(<PublicDocumentView documentId="doc-1" />);
        expect(screen.getByText(/Emitida 9 dic 2026 · 3:52\s*p\.\s*m\./i)).toBeInTheDocument();
        expect(screen.getByText(/7 may 2026 · 6:00\s*p\.\s*m\./i)).toBeInTheDocument();
      });

      it('muestra la fecha de emisión y omite los renglones que el PSC no expone', () => {
        mockData(buildCompleted());

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        // "Emitido" y "Número de Serie": las mismas etiquetas que la tabla NOM-151 de la hoja
        // anexada al PDF, para que se reconozcan como el mismo renglón.
        expect(screen.getByText(/^Emitida /i)).toBeInTheDocument();
        expect(screen.getByText('NOM-151')).toHaveClass('border');
        expect(screen.getByText('NOM-151').querySelector('svg')).toBeNull();
        // tsaCertificate y serialNumber (los del token RFC 3161) llegan en null: ese renglón
        // exacto no se pinta — distinto de "Serie/Emisión del certificado (TSA)", que sí se
        // pintan porque vienen de integrityTsaCertificate (ver el describe de más abajo).
        expect(
          screen.queryByText(/^certificado \(tsa\)$/i),
        ).not.toBeInTheDocument();
        expect(
          screen.queryByText(/^número de serie$/i),
        ).not.toBeInTheDocument();
      });

      /**
       * Distinto de "no le corresponde": aquí la constancia SÍ va a llegar. Se firmó mientras el
       * servicio del SAT no respondía, así que la comprobación de revocación quedó pendiente y
       * con ella el sellado. Decirlo evita que el usuario lea un hueco como un fallo definitivo.
       */
      it('con las firmas completas y el sellado pendiente muestra el mensaje de constancia no generada', () => {
        mockData(
          buildCompleted({ status: DocumentStatus.CertificationPending, conservationRecord: null, sealingPending: true }),
        );

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        expect(
          screen.getByText(
            /aún no se ha generado la constancia/i,
          ),
        ).toBeInTheDocument();
        // No debe leerse como que el documento no tiene constancia y punto.
        expect(
          screen.queryByText(/no cuenta con una constancia/i),
        ).not.toBeInTheDocument();
      });

      it('sin constancia: lo dice en vez de dejar la sección vacía', () => {
        mockData(buildCompleted({ conservationRecord: null }));

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        expect(
          screen.getByText(
            /aún no se ha generado la constancia/i,
          ),
        ).toBeInTheDocument();
      });

      it.each([DocumentStatus.Completed, DocumentStatus.CertificationPending, DocumentStatus.CertificationFailed])(
        'sin constancia, oculta las descargas aunque el estado sea %s',
        (status) => {
          mockData(buildCompleted({ status, conservationRecord: null }));
          renderWithProviders(<PublicDocumentView documentId="doc-1" />);
          expect(screen.getByText('Aún no se ha generado la constancia. Estará disponible cuando se completen todas las firmas.')).toBeInTheDocument();
          expect(screen.queryByRole('button', { name: 'XML de auditoría' })).not.toBeInTheDocument();
          expect(screen.queryByRole('button', { name: 'Más archivos' })).not.toBeInTheDocument();
        },
      );

      describe('certificado TSA de la evidencia NOM-151', () => {
        it('muestra la serie y la fecha de emisión del certificado cuando el backend las extrajo', () => {
          mockData(buildCompleted());

          renderWithProviders(<PublicDocumentView documentId="doc-1" />);

          expect(
            screen.getByText(/serie del certificado \(tsa\)/i),
          ).toBeInTheDocument();
          expect(screen.getByText('4A1B2C3D')).toBeInTheDocument();
          expect(
            screen.getByText(/emisión del certificado \(tsa\)/i),
          ).toBeInTheDocument();
        });

        it('no muestra el componente si el backend no pudo extraer el certificado', () => {
          mockData(buildCompleted({ integrityTsaCertificate: null }));

          renderWithProviders(<PublicDocumentView documentId="doc-1" />);

          expect(
            screen.queryByText(/serie del certificado \(tsa\)/i),
          ).not.toBeInTheDocument();
          expect(
            screen.queryByText(/emisión del certificado \(tsa\)/i),
          ).not.toBeInTheDocument();
        });
      });
    });

    describe('fecha de firma', () => {
      /**
       * El mismo número que imprime la hoja de firmas anexada al PDF (ver `formatSheetTimestamp`
       * en signature-server): las dos salen del mismo `signedAt`, así que quien contrasta la
       * pantalla contra el documento compara dos valores idénticos. Antes cada una se rendía en
       * la zona horaria de quien la miraba y mostraban horas distintas del mismo instante.
       */
      it('se muestra como marca Unix en milisegundos, sólo dígitos', async () => {
        mockData(buildCompleted({ signers: [buildSigner()] }));

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        await userEvent.click(screen.getByRole('button', { name: 'Detalles de Isaay Sosa' }));
        const evidence = within(screen.getByRole('dialog', { name: 'Información del firmante' }));

        expect(
          evidence.getByText(
            String(new Date('2026-03-15T23:55:00.000Z').getTime()),
          ),
        ).toBeInTheDocument();
      });

      /** Lo que esta prueba impide es volver a un formato legible o ISO en la constancia. */
      it('no muestra la fecha localizada ni en ISO', async () => {
        mockData(buildCompleted({ signers: [buildSigner()] }));

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        await userEvent.click(screen.getByRole('button', { name: 'Detalles de Isaay Sosa' }));
        const evidence = within(screen.getByRole('dialog', { name: 'Información del firmante' }));

        expect(evidence.queryByText(/de marzo/i)).not.toBeInTheDocument();
        expect(evidence.queryByText(/T23:55/)).not.toBeInTheDocument();
      });

      /**
       * Un firmante sin fecha registrada no estampa un renglón vacío: en una constancia, "Fecha
       * de firma: —" afirma que el dato se conoce y está en blanco.
       */
      it('omite el renglón cuando el firmante no tiene fecha', async () => {
        mockData(buildCompleted({ signers: [buildSigner({ signedAt: null })] }));

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        await userEvent.click(screen.getByRole('button', { name: 'Detalles de Isaay Sosa' }));
        const evidence = within(screen.getByRole('dialog', { name: 'Información del firmante' }));

        expect(evidence.queryByText(/fecha de firma/i)).not.toBeInTheDocument();
      });
    });

    describe('evidencia según el tipo de firma', () => {
      it('firma simple: muestra OTP y oculta los campos de la firma avanzada', async () => {
        mockData(buildCompleted({ signers: [buildSigner()] }));

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        await userEvent.click(screen.getByRole('button', { name: 'Detalles de Isaay Sosa' }));
        const evidence = within(screen.getByRole('dialog', { name: 'Información del firmante' }));

        expect(evidence.getByText('Digital Simple')).toBeInTheDocument();
        expect(evidence.getByText(/código otp/i)).toBeInTheDocument();
        expect(evidence.getByText('482915')).toBeInTheDocument();
        expect(evidence.getByText(/arts\. 89, 90 y 93/i)).toBeInTheDocument();

        expect(
          evidence.queryByText(/número de serie del certificado/i),
        ).not.toBeInTheDocument();
        expect(
          evidence.queryByText(/^firma electrónica$/i),
        ).not.toBeInTheDocument();
      });

      /**
       * La ubicación desde la que firmó una persona no se publica en una pantalla que abre
       * cualquiera con el id del documento, sin sesión. Se sigue capturando como evidencia y la
       * hoja de firmas del PDF la imprime; lo que no puede es viajar por esta ruta.
       */
      it('ninguna tarjeta muestra la geolocalización del firmante', () => {
        mockData(
          buildCompleted({
            signers: [
              buildSigner(),
              buildSigner({ id: 'collab-2', name: 'María López' }),
            ],
          }),
        );

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        expect(screen.queryByText(/geolocalizaci/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/19\.4326/)).not.toBeInTheDocument();
      });

      it('firma avanzada: muestra certificado y firma electrónica, y oculta el OTP', async () => {
        mockData(
          buildCompleted({
            signers: [
              buildSigner({
                id: 'collab-2',
                name: 'MANUEL BALDERRAMA CHAVEZ',
                signatureType: SignatureType.Fiel,
                signatureTypeLabel: 'Firma Electronica Avanzada',
                legalBacking:
                  'Certificado emitido por el Sistema de Administración Tributaria PSC (Art. 97 del Código de Comercio)',
                otpCode: null,
                certificateSerialNumber: '00001000000512345678',
                electronicSignature: 'MEUCIQDf-firma-base64',
              }),
            ],
          }),
        );

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        await userEvent.click(screen.getByRole('button', { name: 'Detalles de MANUEL BALDERRAMA CHAVEZ' }));
        const evidence = within(screen.getByRole('dialog', { name: 'Información del firmante' }));

        expect(
          evidence.getByText('Firma Electronica Avanzada'),
        ).toBeInTheDocument();
        expect(evidence.getByText('00001000000512345678')).toBeInTheDocument();
        expect(evidence.getByText('MEUCIQDf-firma-base64')).toBeInTheDocument();
        expect(evidence.getByText(/art\. 97/i)).toBeInTheDocument();

        expect(evidence.queryByText(/código otp/i)).not.toBeInTheDocument();
      });

      it('con varios firmantes de distinto tipo, cada modal muestra su evidencia', async () => {
        mockData(
          buildCompleted({
            signers: [
              buildSigner(),
              buildSigner({
                id: 'collab-2',
                name: 'María López',
                signatureType: SignatureType.Fiel,
                signatureTypeLabel: 'Firma Electronica Avanzada',
                otpCode: null,
                certificateSerialNumber: '00001000000598765432',
                electronicSignature: 'otra-firma-base64',
              }),
            ],
          }),
        );

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        await userEvent.click(screen.getByRole('button', { name: 'Detalles de Isaay Sosa' }));
        expect(screen.getByText('482915')).toBeInTheDocument();
        await userEvent.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Cerrar' })[0]);
        await userEvent.click(screen.getByRole('button', { name: 'Detalles de María López' }));
        expect(screen.getByText('00001000000598765432')).toBeInTheDocument();
      });
    });

    describe('descargas disponibles', () => {
      it('ofrece el XML de auditoría en un documento completado', () => {
        mockData(buildCompleted());

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        expect(
          screen.getByRole('button', { name: /^xml de auditoría$/i }),
        ).toHaveAttribute('data-size', 'md');
        expect(screen.getByRole('button', { name: 'Más archivos' })).toHaveAttribute('data-size', 'md');
      });

      it('pide el XML de auditoría al backend al hacer clic', async () => {
        const user = userEvent.setup();
        mockData(buildCompleted());

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        await user.click(
          screen.getByRole('button', { name: /^xml de auditoría$/i }),
        );

        expect(mockedDownloadAuditXml).toHaveBeenCalledWith(
          '/api/api/v1/document/public/doc-1/audit-xml',
          'auditoria-doc-1.xml',
        );
      });

      /**
       * El expediente se arma con evidencia que puede faltar (un PDF ilegible en su bucket): si el
       * backend responde un error controlado, se avisa y no se guarda un archivo a medias.
       */
      it('avisa y no descarga nada si el XML de auditoría no se puede generar', async () => {
        const user = userEvent.setup();
        mockedDownloadAuditXml.mockRejectedValueOnce(
          new AuditXmlDownloadError(
            'Este documento no tiene XML de auditoría disponible.',
          ),
        );
        mockData(buildCompleted());

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        await user.click(
          screen.getByRole('button', { name: /^xml de auditoría$/i }),
        );

        expect(mockedToastError).toHaveBeenCalledWith(
          'Este documento no tiene XML de auditoría disponible.',
        );
      });

      it('oculta ambas descargas si el documento completado no tiene constancia', () => {
        mockData(
          buildCompleted({
            conservationRecord: null,
            downloads: { nom151: false, timestamp: false, canonical: false },
            sealEvidence: {
              timestampFileBase64: null,
              integrityFileBase64: null,
            },
          }),
        );

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        expect(
          screen.queryByRole('button', { name: /^xml de auditoría$/i }),
        ).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Más archivos' })).not.toBeInTheDocument();
      });

      it('ofrece los tres artefactos habilitados', async () => {
        mockData(buildCompleted());

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);
        screen.getByRole('button', { name: 'Más archivos' }).focus();
        await userEvent.keyboard('{ArrowDown}');

        expect(
          screen.getByRole('menuitem', { name: /constancia nom-151/i }),
        ).toBeEnabled();
        expect(
          screen.getByRole('menuitem', { name: /sello de tiempo/i }),
        ).toBeEnabled();
        expect(
          screen.getByRole('menuitem', { name: /xml canónico/i }),
        ).toBeEnabled();
      });

      it('descarga el XML canónico consultando el sello al hacer clic', async () => {
        const user = userEvent.setup();
        mockData(buildCompleted());

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);
        screen.getByRole('button', { name: 'Más archivos' }).focus();
        await userEvent.keyboard('{ArrowDown}');

        await user.click(screen.getByRole('menuitem', { name: /xml canónico/i }));

        expect(mockedDownloadCanonicalXml).toHaveBeenCalledWith(
          '/api/api/v1/document/public/doc-1/seal/canonical',
          'cadena-canonica-doc-1.xml',
        );
      });

      /**
       * El criterio de aceptación que motiva no usar un enlace directo: si la descarga falla, se
       * avisa y NO se guarda nada. Un `<a href download>` habría guardado el cuerpo del error.
       */
      it('avisa y no descarga nada si el XML canónico no se puede obtener', async () => {
        const user = userEvent.setup();
        mockedDownloadCanonicalXml.mockRejectedValueOnce(
          new CanonicalXmlDownloadError(
            'Este documento no tiene XML canónico disponible.',
          ),
        );
        mockData(buildCompleted());

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);
        screen.getByRole('button', { name: 'Más archivos' }).focus();
        await userEvent.keyboard('{ArrowDown}');

        await user.click(screen.getByRole('menuitem', { name: /xml canónico/i }));

        expect(mockedToastError).toHaveBeenCalledWith(
          'Este documento no tiene XML canónico disponible.',
        );
      });

      it('decodifica el Base64 de cada evidencia en el navegador al hacer clic en su botón', async () => {
        const user = userEvent.setup();
        mockData(buildCompleted());

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);
        screen.getByRole('button', { name: 'Más archivos' }).focus();
        await userEvent.keyboard('{ArrowDown}');

        await user.click(
          screen.getByRole('menuitem', { name: /constancia nom-151/i }),
        );
        expect(mockedDownloadBase64Evidence).toHaveBeenCalledWith(
          'bm9tMTUxLWVuLWJhc2U2NA==',
          'nom151-doc-1.der',
        );

        screen.getByRole('button', { name: 'Más archivos' }).focus();
        await user.keyboard('{ArrowDown}');
        await user.click(
          screen.getByRole('menuitem', { name: /sello de tiempo/i }),
        );
        expect(mockedDownloadBase64Evidence).toHaveBeenCalledWith(
          'dHNyLWVuLWJhc2U2NA==',
          'sello-de-tiempo-doc-1.tsr',
        );

        // El XML canónico no se decodifica de Base64: se pide al backend ya envuelto en XML.
        expect(mockedDownloadBase64Evidence).toHaveBeenCalledTimes(2);
      });

      it('deshabilita el botón de una evidencia que el documento no tiene, sin ocultar las demás', async () => {
        mockData(
          buildCompleted({
            downloads: { nom151: false, timestamp: true, canonical: false },
            sealEvidence: {
              timestampFileBase64: 'dHNyLWVuLWJhc2U2NA==',
              integrityFileBase64: null,
            },
          }),
        );

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);
        screen.getByRole('button', { name: 'Más archivos' }).focus();
        await userEvent.keyboard('{ArrowDown}');

        expect(
          screen.getByRole('menuitem', { name: /sello de tiempo/i }),
        ).toBeEnabled();
        expect(
          screen.getByRole('menuitem', { name: /constancia nom-151/i }),
        ).toHaveAttribute('aria-disabled', 'true');
        // Se deshabilita, no se oculta: mismo criterio que las otras dos evidencias.
        expect(
          screen.getByRole('menuitem', { name: /xml canónico/i }),
        ).toHaveAttribute('aria-disabled', 'true');
      });

      it('sin ningún artefacto, lo dice en vez de dejar la sección vacía', () => {
        mockData(
          buildCompleted({
            downloads: { nom151: false, timestamp: false, canonical: false },
            sealEvidence: {
              timestampFileBase64: null,
              integrityFileBase64: null,
            },
          }),
        );

        renderWithProviders(<PublicDocumentView documentId="doc-1" />);

        expect(screen.queryByRole('button', { name: 'Más archivos' })).not.toBeInTheDocument();
      });
    });
  });

  /**
   * Historia "Redirigir QR de firma avanzada a la vista pública y resaltar al firmante".
   *
   * El QR estampado junto a una firma avanzada abre esta pantalla con `?firma=<id>`. Un documento
   * puede llevar varias firmas y la lista puede quedar larga: sin señalarla, quien escanea el
   * código de UNA firma aterriza aquí y tiene que buscar cuál era.
   */
  describe('firma señalada por el QR escaneado', () => {
    /** El firmante resaltado, o null. Se identifica por el atributo que pone la tarjeta. */
    function highlighted(): HTMLElement | null {
      return document.querySelector<HTMLElement>('[data-highlighted="true"]');
    }

    it('resalta al firmante que señala el parámetro', () => {
      searchParams = new URLSearchParams({ firma: 'collab-2' });
      mockData(
        buildCompleted({
          signers: [
            buildSigner({ id: 'collab-1', name: 'Isaay Sosa' }),
            buildSigner({ id: 'collab-2', name: 'María López' }),
          ],
        }),
      );

      renderWithProviders(<PublicDocumentView documentId="doc-1" />);

      expect(highlighted()).toHaveTextContent('María López');
      expect(highlighted()).not.toHaveTextContent('Isaay Sosa');
    });

    /** La lista puede ser larga y el firmante señalado quedar fuera de pantalla. */
    it('trae a la vista la tarjeta resaltada', () => {
      searchParams = new URLSearchParams({ firma: 'collab-1' });
      mockData(buildCompleted({ signers: [buildSigner({ id: 'collab-1' })] }));

      renderWithProviders(<PublicDocumentView documentId="doc-1" />);

      expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    });

    /**
     * Criterio "si el parámetro no existe, es inválido o la firma no pertenece al documento, la
     * vista pública carga normalmente sin resaltar información incorrecta". El caso peligroso es
     * el último: resaltar por posición, o pintar la tarjeta equivocada, sería peor que no
     * resaltar nada.
     */
    it.each([
      ['no viene el parámetro', undefined],
      ['el parámetro viene vacío', ''],
      ['el id no es de este documento', 'collab-de-otro-documento'],
      ['el id es basura', '../../etc/passwd'],
    ])('carga normalmente y no resalta a nadie cuando %s', (_caso, firma) => {
      searchParams =
        firma === undefined
          ? new URLSearchParams()
          : new URLSearchParams({ firma });
      mockData(
        buildCompleted({
          signers: [
            buildSigner({ id: 'collab-1', name: 'Isaay Sosa' }),
            buildSigner({ id: 'collab-2', name: 'María López' }),
          ],
        }),
      );

      renderWithProviders(<PublicDocumentView documentId="doc-1" />);

      // La pantalla se ve entera, sólo que sin nadie señalado.
      expect(screen.getByText('Isaay Sosa')).toBeInTheDocument();
      expect(screen.getByText('María López')).toBeInTheDocument();
      expect(highlighted()).toBeNull();
    });

    /**
     * El QR se estampa en cuanto un firmante avanzado firma, así que puede escanearse mientras el
     * documento sigue esperando a los demás. Ahí la pantalla sólo publica nombres, pero señalar
     * cuál es sigue teniendo sentido.
     */
    it('también resalta en un documento todavía pendiente de firmas', () => {
      searchParams = new URLSearchParams({ firma: 'collab-2' });
      mockData(buildPending({ secureUrl: 'https://example.test/document.pdf' }));

      renderWithProviders(<PublicDocumentView documentId="doc-1" />);

      expect(highlighted()).toHaveTextContent('María López');
    });
  });
});
