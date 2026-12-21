import { translate } from '@/lib/i18n/global-translator';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, type AxiosResponse } from 'axios';
import { FileStatus } from 'filepond';

import { verifyDocumentRequest } from '../_requests';
import type { DocumentVerificationResult } from '../_schemas';
import { VerifyDocumentView } from './VerifyDocumentView';
import {
  getPublicDocumentRequest,
  type PublicDocumentView,
} from '../../public/documents/[id]/_requests';
import {
  CONSERVATION_NOT_ISSUED_MESSAGE as CONSERVATION_NOT_ISSUED_MESSAGE_KEY,
  CONSERVATION_PENDING_MESSAGE as CONSERVATION_PENDING_MESSAGE_KEY,
} from '@/app/(public)/_components/ConservationRecordSection';
import { CONSERVATION_UNAVAILABLE_MESSAGE as CONSERVATION_UNAVAILABLE_MESSAGE_KEY } from './VerifiedDocumentDetails';

const CONSERVATION_NOT_ISSUED_MESSAGE = translate(CONSERVATION_NOT_ISSUED_MESSAGE_KEY);
const CONSERVATION_PENDING_MESSAGE = translate(CONSERVATION_PENDING_MESSAGE_KEY);
const CONSERVATION_UNAVAILABLE_MESSAGE = translate(CONSERVATION_UNAVAILABLE_MESSAGE_KEY);

jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: jest.fn(), push: jest.fn(), replace: jest.fn() }),
}));
jest.mock('../_requests', () => ({ verifyDocumentRequest: jest.fn() }));
jest.mock('../../public/documents/[id]/_requests', () => ({
  getPublicDocumentRequest: jest.fn(),
}));

const XML = new File(['<documentAudit />'], 'auditoria-doc-1.xml', {
  type: 'application/xml',
});
const PDF = new File(['%PDF-1.7'], 'contrato-final.pdf', {
  type: 'application/pdf',
});
const DOCX = new File(['PK'], 'contrato.docx', {
  type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
});
let mockFilePondId = 0;

/**
 * FilePond necesita APIs que jsdom no tiene: se reemplaza por botones que disparan sus callbacks
 * con la secuencia real (cargando → IDLE). No aplica la validación de tipo de FilePond, así que el
 * Word llega al componente y prueba la validación propia (`verificationFileSchema`).
 */
jest.mock('react-filepond', () => ({
  registerPlugin: jest.fn(),
  FilePond: (props: {
    onupdatefiles: (items: { id: string; status: number; file: File }[]) => void;
    onaddfile: (error: unknown, item: unknown) => void;
  }) => {
    const add = (file: File) => {
      const id = String(++mockFilePondId);
      props.onupdatefiles([{ id, status: FileStatus.LOADING, file }]);
      props.onupdatefiles([{ id, status: FileStatus.IDLE, file }]);
      props.onaddfile(null, { file });
    };
    return (
      <>
        <button type="button" onClick={() => add(XML)}>
          Cargar XML
        </button>
        <button type="button" onClick={() => add(PDF)}>
          Cargar PDF
        </button>
        <button type="button" onClick={() => add(DOCX)}>
          Cargar Word
        </button>
        <button type="button" onClick={() => props.onupdatefiles([])}>
          Quitar archivo
        </button>
      </>
    );
  },
}));
jest.mock('filepond', () => ({ FileStatus: { IDLE: 2, LOADING: 7 } }));
jest.mock('filepond-plugin-file-validate-type', () => ({}));
jest.mock('filepond-plugin-file-validate-size', () => ({}));
jest.mock('filepond/dist/filepond.min.css', () => ({}));

const verifyMock = verifyDocumentRequest as jest.MockedFunction<
  typeof verifyDocumentRequest
>;
const publicDocumentMock = getPublicDocumentRequest as jest.MockedFunction<
  typeof getPublicDocumentRequest
>;

/** La vista pública del documento verificado, como la devuelve `GET /document/public/:id`. */
const PUBLIC_DOCUMENT = {
  id: 'doc-1',
  fileName: 'contrato.pdf',
  status: 'SIGNED',
  isCompleted: true,
  secureUrl: null,
  expiresIn: null,
  hash: 'c'.repeat(64),
  totalPages: 3,
  createdBy: 'Ana López',
  sealingPending: false,
  conservationRecord: {
    tsaCertificate: null,
    serialNumber: null,
    issuedAt: '2026-11-19T12:05:00.000Z',
  },
  signers: [],
  downloads: {},
  sealEvidence: {},
  integrityTsaCertificate: null,
} as unknown as PublicDocumentView;

function renderView() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <VerifyDocumentView />
    </QueryClientProvider>,
  );
}

const verifyButton = () =>
  screen.getByRole('button', { name: /^verificar$|verificando/i });

function httpError(status: number) {
  return new AxiosError(
    'Request failed',
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      status,
      data: { message: 'detalle interno' },
    } as AxiosResponse,
  );
}

const VALID_RESULT: DocumentVerificationResult = {
  status: 'VALID',
  fileType: 'FINAL_PDF',
  document: {
    id: 'doc-1',
    fileName: 'contrato.pdf',
    signedAt: '2026-11-19T12:00:00.000Z',
  },
  evidence: {
    verificationRecordDigest: 'a'.repeat(64),
    signedHash: 'b'.repeat(64),
    sealedAt: '2026-11-19T12:05:00.000Z',
  },
};

describe('VerifyDocumentView', () => {
  beforeEach(() => {
    verifyMock.mockReset();
    publicDocumentMock.mockReset();
    publicDocumentMock.mockResolvedValue(PUBLIC_DOCUMENT);
  });

  it('muestra el encabezado público y el botón deshabilitado sin archivo', () => {
    renderView();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Verifica la integridad de un documento',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Consulta pública')).toBeInTheDocument();
    expect(screen.getByText('Por ahora, solo aceptamos el archivo PDF final firmado.')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Cómo funciona' }),
    ).toBeInTheDocument();
    expect(verifyButton()).toBeDisabled();
  });

  /** La marca es el isotipo de Firmalo, no el recuadro genérico con la «F». */
  it('muestra el logo de Firmalo con texto alternativo y sin repetir el nombre a lectores', () => {
    renderView();

    const logo = screen.getByRole('img', { name: 'Firmalo' });
    expect(logo.getAttribute('src')).toContain('isotipo-firmalo.svg');
    expect(logo).toHaveClass('size-9', 'sm:size-10');
    expect(screen.queryByText('F', { exact: true })).not.toBeInTheDocument();
    // El texto junto al isotipo es visual: el nombre accesible ya lo da el `alt`.
    expect(screen.getByText('Firmalo', { selector: 'span' })).toHaveAttribute(
      'aria-hidden',
    );
  });

  it('verifica un PDF final: carga, envía sólo ese archivo y muestra el resultado', async () => {
    let resolve!: (value: DocumentVerificationResult) => void;
    verifyMock.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    renderView();

    await userEvent.click(screen.getByRole('button', { name: 'Cargar PDF' }));
    expect(verifyButton()).toBeEnabled();
    expect(verifyButton()).toBeEnabled();

    await userEvent.click(verifyButton());

    expect(verifyMock).toHaveBeenCalledTimes(1);
    expect(verifyMock.mock.calls[0][0]).toBe(PDF);
    expect(screen.queryByText('Procesando el archivo…')).not.toBeInTheDocument();
    expect(verifyButton()).toBeDisabled();
    expect(verifyButton()).toHaveTextContent('Verificando…');

    resolve(VALID_RESULT);

    const result = await screen.findByRole('region', {
      name: 'Resultado de la verificación',
    });
    expect(
      within(result).getByText('Documento verificado'),
    ).toBeInTheDocument();
    expect(within(result).getByText('contrato.pdf')).toBeInTheDocument();
    expect(within(result).getByText('PDF final')).toBeInTheDocument();
    expect(within(result).getByText('a'.repeat(64))).toBeInTheDocument();
    expect(
      within(result).getByRole('link', {
        name: /información pública del documento/i,
      }),
    ).toHaveAttribute('href', '/public/documents/doc-1');
    expect(
      screen.queryByText('Procesando el archivo…'),
    ).not.toBeInTheDocument();
    // Sigue en la misma página: el formulario continúa ahí.
    expect(
      screen.getByRole('heading', { name: 'Archivo a verificar' }),
    ).toBeInTheDocument();
  });

  it('verifica un PDF final', async () => {
    verifyMock.mockResolvedValue({
      ...VALID_RESULT,
      fileType: 'FINAL_PDF',
    });
    renderView();

    await userEvent.click(screen.getByRole('button', { name: 'Cargar PDF' }));
    await userEvent.click(verifyButton());

    expect(verifyMock.mock.calls[0][0]).toBe(PDF);
    expect(await screen.findByText('PDF final')).toBeInTheDocument();
  });

  it('rechaza XML y muestra que solo se acepta el PDF final firmado', async () => {
    renderView();
    await userEvent.click(screen.getByRole('button', { name: 'Cargar XML' }));
    expect(screen.getByText('Solo se acepta el PDF final firmado (.pdf).')).toBeInTheDocument();
    expect(verifyButton()).toBeDisabled();
    expect(verifyMock).not.toHaveBeenCalled();
  });

  it('rechaza un formato no permitido y mantiene el botón deshabilitado', async () => {
    renderView();

    await userEvent.click(screen.getByRole('button', { name: 'Cargar Word' }));

    expect(
      screen.getByText(
        'Solo se acepta el PDF final firmado (.pdf).',
      ),
    ).toBeInTheDocument();
    expect(verifyButton()).toBeDisabled();
    expect(
      screen.queryByText('Archivo listo para validar'),
    ).not.toBeInTheDocument();
    expect(verifyMock).not.toHaveBeenCalled();
  });

  it('vuelve a deshabilitar el botón al quitar el archivo', async () => {
    renderView();

    await userEvent.click(screen.getByRole('button', { name: 'Cargar PDF' }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Quitar archivo' }),
    );

    expect(verifyButton()).toBeDisabled();
  });

  it('avisa del error de red con un mensaje claro', async () => {
    verifyMock.mockRejectedValue(
      new AxiosError('Network Error', 'ERR_NETWORK'),
    );
    renderView();

    await userEvent.click(screen.getByRole('button', { name: 'Cargar PDF' }));
    await userEvent.click(verifyButton());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No pudimos conectar con el servicio');
    expect(alert).toHaveTextContent(/revisa tu conexión/i);
    // Se puede reintentar.
    expect(verifyButton()).toBeEnabled();
  });

  it.each([
    [422, 'No pudimos leer el archivo'],
    [404, 'No encontramos evidencia para este archivo'],
    [413, 'El archivo es demasiado grande'],
    [500, 'No pudimos verificar el archivo'],
  ])(
    'HTTP %i muestra "%s" sin el detalle del backend',
    async (status, title) => {
      verifyMock.mockRejectedValue(httpError(status));
      renderView();

      await userEvent.click(screen.getByRole('button', { name: 'Cargar PDF' }));
      await userEvent.click(verifyButton());

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(title);
      expect(alert).not.toHaveTextContent('detalle interno');
    },
  );

  it.each([
    ['VALID', 'success', 'Documento verificado'],
    ['INVALID', 'error', 'No se pudo comprobar la integridad'],
    ['NOT_FOUND', 'warning', 'Sin evidencia registrada'],
    ['PENDING', 'warning', 'Evidencia pendiente'],
    ['ERROR', 'error', 'No se pudo procesar el archivo'],
  ] as const)('estado %s: aviso %s "%s"', async (status, variant, title) => {
    verifyMock.mockResolvedValue({ status });
    renderView();

    await userEvent.click(screen.getByRole('button', { name: 'Cargar PDF' }));
    await userEvent.click(verifyButton());

    const result = await screen.findByRole('region', {
      name: 'Resultado de la verificación',
    });
    expect(result).toHaveAttribute('data-status', status);
    const alert = within(result).getByRole('status');
    expect(alert).toHaveAttribute('data-variant', variant);
    expect(alert).toHaveTextContent(title);
    // Sin documento ni evidencia, no se pintan tarjetas vacías.
    expect(
      within(result).queryByText('Información del documento'),
    ).not.toBeInTheDocument();
    expect(
      within(result).queryByText('Detalle de la verificación'),
    ).not.toBeInTheDocument();
    expect(
      within(result).queryByText('Evidencia disponible'),
    ).not.toBeInTheDocument();
  });

  it('VALID: no repite el mensaje genérico del servidor', async () => {
    verifyMock.mockResolvedValue({ status: 'VALID', message: 'El archivo corresponde a un documento verificable.' });
    renderView();
    await userEvent.click(screen.getByRole('button', { name: 'Cargar PDF' }));
    await userEvent.click(verifyButton());
    const result = await screen.findByRole('region', { name: 'Resultado de la verificación' });
    expect(within(result).getByRole('status')).toHaveTextContent('El archivo corresponde a un documento firmado en Firmalo que no ha sufrido alteraciones y cuenta con evidencia verificable.');
    expect(within(result).getByRole('status')).not.toHaveTextContent('El archivo corresponde a un documento verificable.');
  });

  it('NOT_FOUND: un solo mensaje, sin "Firmalo" ni el detalle redundante del backend', async () => {
    verifyMock.mockResolvedValue({
      status: 'NOT_FOUND',
      message: 'No existe un documento verificable asociado a este archivo.',
    });
    renderView();

    await userEvent.click(screen.getByRole('button', { name: 'Cargar PDF' }));
    await userEvent.click(verifyButton());

    const result = await screen.findByRole('region', {
      name: 'Resultado de la verificación',
    });
    const alert = within(result).getByRole('status');
    expect(alert).toHaveAttribute('data-variant', 'warning');
    expect(alert).toHaveTextContent(
      'Sin evidencia registrada' +
        'No se encontró evidencia en nuestra plataforma que permita verificar la autenticidad de este archivo.',
    );
    expect(alert).not.toHaveTextContent('No existe un documento verificable');
    expect(alert).not.toHaveTextContent('Firmalo');
  });

  it('muestra el detalle del backend como complemento del estado', async () => {
    verifyMock.mockResolvedValue({
      status: 'PENDING',
      message: 'El sellado sigue en proceso.',
    });
    renderView();

    await userEvent.click(screen.getByRole('button', { name: 'Cargar PDF' }));
    await userEvent.click(verifyButton());

    expect(
      await screen.findByText('El sellado sigue en proceso.'),
    ).toBeInTheDocument();
  });

  it('elegir otro archivo descarta el resultado anterior', async () => {
    verifyMock.mockResolvedValue(VALID_RESULT);
    renderView();

    await userEvent.click(screen.getByRole('button', { name: 'Cargar PDF' }));
    await userEvent.click(verifyButton());
    await screen.findByText('Documento verificado');

    await userEvent.click(screen.getByRole('button', { name: 'Cargar PDF' }));

    await waitFor(() =>
      expect(
        screen.queryByText('Documento verificado'),
      ).not.toBeInTheDocument(),
    );
    expect(verifyButton()).toBeEnabled();
  });

  it('no registra el archivo en la consola', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map(
      (method) =>
        jest.spyOn(console, method).mockImplementation(() => undefined),
    );
    verifyMock.mockRejectedValue(httpError(422));
    renderView();

    await userEvent.click(screen.getByRole('button', { name: 'Cargar PDF' }));
    await userEvent.click(verifyButton());
    await screen.findByRole('alert');

    for (const spy of spies) {
      for (const args of spy.mock.calls) {
        expect(args).not.toContain(XML);
        expect(JSON.stringify(args.map(String))).not.toContain(
          'auditoria-doc-1.xml',
        );
      }
      spy.mockRestore();
    }
  });

  /**
   * Un documento verificado muestra «Información del documento» y «Constancia de conservación» con
   * las secciones compartidas de la vista pública, alimentadas por el mismo recurso público.
   */
  describe('información del documento y constancia', () => {
    async function verifyValidPdf() {
      verifyMock.mockResolvedValue(VALID_RESULT);
      renderView();
      await userEvent.click(screen.getByRole('button', { name: 'Cargar PDF' }));
      await userEvent.click(verifyButton());
      return screen.findByRole('region', {
        name: 'Resultado de la verificación',
      });
    }

    function section(result: HTMLElement, title: string) {
      return within(
        within(result)
          .getByRole('heading', { name: title })
          .closest('section, [data-slot="card"]') as HTMLElement,
      );
    }

    it('muestra la información del documento y la constancia con los datos de la vista pública', async () => {
      const result = await verifyValidPdf();

      await within(result).findByText('Ana López');
      expect(publicDocumentMock).toHaveBeenCalledWith('doc-1');
      const info = section(result, 'Información del documento');
      expect(info.getByText('doc-1')).toBeInTheDocument();
      expect(info.getByText('contrato.pdf')).toBeInTheDocument();
      expect(info.getByText('c'.repeat(64))).toBeInTheDocument();
      expect(info.getByText('3')).toBeInTheDocument();
      expect(info.getByText('Creado por')).toBeInTheDocument();

      const record = section(result, 'Constancia de conservación (NOM-151)');
      expect(record.getByText('Emitido')).toBeInTheDocument();
      expect(
        record.queryByText(CONSERVATION_PENDING_MESSAGE),
      ).not.toBeInTheDocument();

      expect(
        within(result).getByRole('link', {
          name: /información pública del documento/i,
        }),
      ).toHaveAttribute('href', '/public/documents/doc-1');
      expect(
        within(result).getByText('Documento verificado'),
      ).toBeInTheDocument();
    });

    it('con la constancia pendiente lo dice sin presentar la verificación como fallida', async () => {
      publicDocumentMock.mockResolvedValue({
        ...PUBLIC_DOCUMENT,
        conservationRecord: null,
        sealingPending: true,
      });

      const result = await verifyValidPdf();

      expect(
        await within(result).findByText(CONSERVATION_PENDING_MESSAGE),
      ).toBeInTheDocument();
      expect(
        within(result).getByText('Documento verificado'),
      ).toBeInTheDocument();
      expect(result).toHaveAttribute('data-status', 'VALID');
    });

    it('sin constancia emitida muestra su estado y la verificación sigue siendo válida', async () => {
      publicDocumentMock.mockResolvedValue({
        ...PUBLIC_DOCUMENT,
        conservationRecord: null,
        sealingPending: false,
      });

      const result = await verifyValidPdf();

      expect(
        await within(result).findByText(CONSERVATION_NOT_ISSUED_MESSAGE),
      ).toBeInTheDocument();
      expect(
        within(result).getByText('Documento verificado'),
      ).toBeInTheDocument();
    });

    it('si no se puede consultar la constancia, avisa sin dar la verificación por fallida', async () => {
      publicDocumentMock.mockRejectedValue(httpError(500));

      const result = await verifyValidPdf();

      expect(
        await within(result).findByText(CONSERVATION_UNAVAILABLE_MESSAGE),
      ).toBeInTheDocument();
      // La información del documento se pinta con lo que trajo la verificación.
      const info = section(result, 'Información del documento');
      expect(info.getByText('doc-1')).toBeInTheDocument();
      expect(info.getByText('contrato.pdf')).toBeInTheDocument();
      expect(
        within(result).getByText('Documento verificado'),
      ).toBeInTheDocument();
    });

    it('mientras consulta la constancia lo indica', async () => {
      publicDocumentMock.mockReturnValue(new Promise(() => {}));

      const result = await verifyValidPdf();

      expect(
        within(result).getByText('Consultando la constancia de conservación…'),
      ).toBeInTheDocument();
    });

    it('no consulta el documento si la verificación no es válida', async () => {
      verifyMock.mockResolvedValue({ status: 'NOT_FOUND' });
      renderView();

      await userEvent.click(screen.getByRole('button', { name: 'Cargar PDF' }));
      await userEvent.click(verifyButton());
      await screen.findByRole('region', {
        name: 'Resultado de la verificación',
      });

      expect(publicDocumentMock).not.toHaveBeenCalled();
      expect(
        screen.queryByText('Información del documento'),
      ).not.toBeInTheDocument();
    });

    it.each([
      [
        'un archivo sin evidencia',
        () => verifyMock.mockResolvedValueOnce({ status: 'NOT_FOUND' }),
      ],
      [
        'un error de consulta',
        () => verifyMock.mockRejectedValueOnce(httpError(500)),
      ],
    ])(
      'tras una verificación válida, %s no deja datos de la anterior',
      async (_case, nextOutcome) => {
        const result = await verifyValidPdf();
        await within(result).findByText('Ana López');

        nextOutcome();
        await userEvent.click(
          screen.getByRole('button', { name: 'Cargar PDF' }),
        );
        await userEvent.click(verifyButton());

        await waitFor(() =>
          expect(screen.queryByText('Ana López')).not.toBeInTheDocument(),
        );
        expect(
          screen.queryByText('Información del documento'),
        ).not.toBeInTheDocument();
        expect(
          screen.queryByText('Constancia de conservación (NOM-151)'),
        ).not.toBeInTheDocument();
      },
    );
  });
});
