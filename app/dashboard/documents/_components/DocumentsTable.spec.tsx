import { translate } from '@/lib/i18n/global-translator';
import { useState, type ComponentProps } from 'react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor, within } from '@/test-utils';
import DocumentsTableBase, {
  documentDetailHref,
  documentRowIndex,
  EMPTY_DOCUMENTS_MESSAGE as EMPTY_DOCUMENTS_MESSAGE_KEY,
  type DocumentListItem,
} from './DocumentsTable';
import {
  DEFAULT_VISIBLE_DOCUMENT_COLUMNS,
  DOCUMENT_COLUMNS,
  type DocumentColumnId,
} from '../_config/columns';
import { useDownloadDocument } from '../_hooks/useDownloadDocument';
import { useArchiveCompletedDocument } from '../_hooks/useArchiveCompletedDocument';
import { useDocumentDetail } from '../[documentId]/_hooks/useDocumentDetail';
import {
  DocumentParticipation,
  DocumentStatus,
  ParticipantRole,
  ParticipantStatus,
  SignatureType,
} from '@/lib/enums/document';


const EMPTY_DOCUMENTS_MESSAGE = translate(EMPTY_DOCUMENTS_MESSAGE_KEY);

jest.mock('../_hooks/useDownloadDocument');
jest.mock('../_hooks/useArchiveCompletedDocument');
jest.mock('../[documentId]/_hooks/useDocumentDetail');
jest.mock('./PdfPreview', () => ({
  __esModule: true,
  default: () => <div>PDF preview</div>,
}));
jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
}));

/** Todas las columnas configurables, para las pruebas que miran columnas opcionales. */
const ALL_DOCUMENT_COLUMNS = DOCUMENT_COLUMNS.map((column) => column.id);

/**
 * La tabla con TODAS las columnas visibles salvo que la prueba pida otras. La vista
 * predeterminada (Documento, Estado, Última actividad) tiene sus propias pruebas en
 * "vista predeterminada de la bandeja"; el resto de este archivo ejercita también las columnas
 * opcionales (#, Participación, fechas, Tipo de firma).
 */
function DocumentsTable(props: ComponentProps<typeof DocumentsTableBase>) {
  return <DocumentsTableBase visibleColumns={ALL_DOCUMENT_COLUMNS} {...props} />;
}

const mockedUseDownloadDocument = useDownloadDocument as jest.Mock;
const mockedUseArchiveCompletedDocument =
  useArchiveCompletedDocument as jest.Mock;
const mockedUseDocumentDetail = useDocumentDetail as jest.Mock;

/** Detalle mínimo del documento: el modal de participantes solo lee `participants`. */
function buildDetail(participants: unknown[] = []) {
  return {
    data: { id: 'doc-1', participants },
    isLoading: false,
    isError: false,
  };
}

function buildParticipant(overrides: Record<string, unknown> = {}) {
  return {
    id: 'part-1',
    userId: null,
    email: 'juan.perez@empresa.com',
    name: 'Juan Pérez',
    role: ParticipantRole.Signer,
    status: ParticipantStatus.Pending,
    cancellationReason: null,
    ...overrides,
  };
}

function buildDoc(overrides: Partial<DocumentListItem> = {}): DocumentListItem {
  return {
    id: 'doc-1',
    fileName: 'contrato.pdf',
    fileType: 'application/pdf',
    signers: ['Juan Pérez'],
    witnesses: [],
    creator: 'Creador Uno',
    creatorTaxId: 'CRUN850315HN2',
    totalPages: 1,
    status: DocumentStatus.Completed,
    createdAt: new Date(2026, 2, 15, 23, 55).toISOString(),
    signedAt: new Date(2026, 4, 10, 9, 30).toISOString(),
    ...overrides,
  };
}

/**
 * Celda de la única fila renderizada que corresponde a la columna `header`, ubicada por la
 * posición de ese encabezado: así las aserciones siguen valiendo si el orden vuelve a cambiar.
 */
function dataCell(header: string): HTMLElement {
  const headers = screen.getAllByRole('columnheader');
  const columnIndex = headers.findIndex(
    (columnHeader) => columnHeader.textContent?.trim() === header,
  );
  expect(columnIndex).toBeGreaterThan(-1);

  const [row] = screen.getAllByRole('row').slice(1);
  return within(row).getAllByRole('cell')[columnIndex];
}

/** Abre el menú de tres puntos de la única fila renderizada y devuelve su contenido. */
async function openRowMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    screen.getByRole('button', { name: /^acciones de /i }),
  );
  return screen.findByRole('menu');
}

/**
 * Permisos de lectura con los que se ofrece "Archivar" (ver `ARCHIVE_DOCUMENT_PERMISSIONS`): los de
 * un OWNER o ADMIN de fábrica. Las pruebas que no los pasan renderizan sin permisos.
 */
const DOCUMENT_READER_PERMISSIONS = [
  'DOCUMENT.READ_OWN',
  'DOCUMENT.READ_ORGANIZATION',
] as const;

describe('DocumentsTable', () => {
  const downloadMutate = jest.fn();
  const archiveMutate = jest.fn();

  beforeEach(() => {
    downloadMutate.mockReset();
    archiveMutate.mockReset();
    mockedUseArchiveCompletedDocument.mockReturnValue({
      mutate: archiveMutate,
      isPending: false,
      variables: undefined,
    });
    mockedUseDownloadDocument.mockReturnValue({
      mutate: downloadMutate,
      isPending: false,
      variables: undefined,
    });
    mockedUseDocumentDetail.mockReturnValue(buildDetail([buildParticipant()]));
  });

  describe('estructura de la tabla', () => {
    it('renderiza las columnas configurables en orden', () => {
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      // Por nombre accesible: el de "Índice" se ve como "#", pero se anuncia como "Índice".
      const names = [
        'Índice',
        'Documento',
        'Participación',
        'Estado',
        'Última actividad',
        'Fecha de creación',
        'Fecha de firma',
        'Acciones',
      ];

      expect(screen.getAllByRole('columnheader')).toEqual(
        names.map((name) => screen.getByRole('columnheader', { name })),
      );
    });

    it('el encabezado del índice muestra "#", oculto a los lectores de pantalla, y se anuncia como "Índice"', () => {
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      const header = screen.getByRole('columnheader', { name: 'Índice' });
      expect(within(header).getByText('#')).toHaveAttribute(
        'aria-hidden',
        'true',
      );
      expect(within(header).getByText('Índice')).toHaveClass('sr-only');
      expect(screen.getAllByRole('columnheader')[0]).toBe(header);
    });

    /**
     * Historia "Ajustar columnas de la tabla de documentos": la columna Documento sólo lleva la
     * información del archivo. El estatus se sigue viendo, en su propia columna.
     */
    it('la columna Documento ya no muestra el punto de color del estatus', () => {
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc({ status: DocumentStatus.Rejected })]}
        />,
      );

      const documentCell = dataCell('Documento');
      expect(
        documentCell.querySelector('[data-slot="status-dot"]'),
      ).not.toBeInTheDocument();
      expect(documentCell).toHaveTextContent('contrato.pdf');
      expect(dataCell('Estado')).toHaveTextContent('Rechazado');
    });

    it('muestra el creador solo en Documento incluso con todas las columnas activas', () => {
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      expect(screen.queryByRole('columnheader', { name: 'Creado por' })).not.toBeInTheDocument();
      expect(dataCell('Documento')).toHaveTextContent('Creador Uno');
      expect(screen.getAllByText('Creador Uno')).toHaveLength(1);
    });
  });

  /**
   * Historia "Reordenar y ajustar datos en las tablas de documentos": las dos fechas se muestran
   * en DD/MM/YYYY, que es lo que se compara de un vistazo en un listado. El formato largo
   * ("Domingo 15 de marzo, 11:55 PM") sigue en las pantallas de detalle y evidencia.
   */
  describe('distribución según las columnas visibles', () => {
    const ALL_COLUMNS: DocumentColumnId[] = [
      'index',
      'document',
      'participation',
      'status',
      'lastActivityAt',
      'createdAt',
      'signedAt',
    ];

    /** Lo que define la grilla: qué columna va en cada `col`, con qué ancho y el mínimo. */
    function grid() {
      const table = screen.getByRole('table');
      return {
        minWidth: table.style.minWidth,
        columns: Array.from(table.querySelectorAll('col')).map((col) => [
          col.dataset.column,
          col.style.width,
        ]),
      };
    }

    it('mantiene fijo el ancho de Documento en la vista predeterminada', () => {
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} visibleColumns={DEFAULT_VISIBLE_DOCUMENT_COLUMNS} />);

      const { columns, minWidth } = grid();
      expect(minWidth).toBe('976px');
      expect(columns).toContainEqual(['document', '360px']);
      expect(columns).toContainEqual(['status', 'calc(50% - 224px)']);
      expect(columns).toContainEqual(['actions', '152px']);
    });

    it.each([
      ['todas las columnas', ALL_COLUMNS, '1568px'],
      ['pocas columnas', ['document'], '512px'],
      [
        'columnas intermedias',
        ['index', 'document', 'status', 'signedAt'],
        '992px',
      ],
    ] as [string, DocumentColumnId[], string][])(
      'con %s, el colgroup conserva fijo el ancho de Documento',
      (_, visibleColumns, minWidth) => {
        renderWithProviders(
          <DocumentsTable
            documents={[buildDoc()]}
            visibleColumns={visibleColumns}
          />,
        );

        const { columns, minWidth: tableMinWidth } = grid();
        expect(tableMinWidth).toBe(minWidth);
        expect(columns).toHaveLength(visibleColumns.length + 1);
        expect(columns).toHaveLength(
          screen.getAllByRole('columnheader').length,
        );
        expect(columns.map(([id]) => id)).toEqual([
          ...visibleColumns,
          'actions',
        ]);
        expect(columns).toContainEqual(['document', '360px']);
        expect(columns[columns.length - 1]).toEqual(['actions', visibleColumns.length === 1 ? '' : '152px']);
      },
    );

    it('redistribuye al ocultar una columna y la recupera al volver a mostrarla, sin remontar', async () => {
      const user = userEvent.setup();

      function TableWithColumnToggle() {
        const [statusVisible, setStatusVisible] = useState(true);
        return (
          <>
            <button onClick={() => setStatusVisible((visible) => !visible)}>
              Alternar estatus
            </button>
            <DocumentsTable
              documents={[buildDoc()]}
              visibleColumns={
                statusVisible
                  ? ALL_COLUMNS
                  : ALL_COLUMNS.filter((id) => id !== 'status')
              }
            />
          </>
        );
      }

      renderWithProviders(<TableWithColumnToggle />);
      const toggle = screen.getByRole('button', { name: 'Alternar estatus' });
      const original = grid();
      const table = screen.getByRole('table');

      await user.click(toggle);
      expect(grid().minWidth).toBe('1304px');
      expect(grid().columns.map(([id]) => id)).not.toContain('status');

      await user.click(toggle);
      expect(grid()).toEqual(original);
      expect(screen.getByRole('table')).toBe(table);
    });

    it.each([
      ['vacío', {}],
      ['de error', { errorMessage: 'Falló' }],
      ['de carga', { isLoading: true }],
    ] as const)(
      'el estado %s cubre sólo las columnas visibles',
      (_, stateProps) => {
        const { container } = renderWithProviders(
          <DocumentsTable
            documents={[]}
            visibleColumns={['index', 'document']}
            {...stateProps}
          />,
        );

        const cells = container.querySelectorAll('tbody td[colspan]');
        expect(cells.length).toBeGreaterThan(0);
        cells.forEach((cell) => {
          expect(cell).toHaveAttribute('colspan', '3');
        });
      },
    );
  });

  describe('fechas', () => {
    it('muestra la fecha de creación con el formato de última actividad', () => {
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      expect(dataCell('Fecha de creación')).toHaveTextContent('15 mar 2026');
    });

    it('muestra la fecha de firma con el formato de última actividad', () => {
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      expect(dataCell('Fecha de firma')).toHaveTextContent('10 may 2026');
    });

    it('muestra Hoy para las fechas de creación y firma del día actual', () => {
      const today = new Date().toISOString();
      renderWithProviders(<DocumentsTable documents={[buildDoc({ createdAt: today, signedAt: today })]} />);

      expect(dataCell('Fecha de creación')).toHaveTextContent('Hoy,');
      expect(dataCell('Fecha de firma')).toHaveTextContent('Hoy,');
    });

    it('rellena con cero los días de un solo dígito', () => {
      renderWithProviders(
        <DocumentsTable
          documents={[
            buildDoc({ createdAt: new Date(2026, 0, 2, 8, 5).toISOString() }),
          ]}
        />,
      );

      expect(dataCell('Fecha de creación')).toHaveTextContent('02 ene 2026');
    });

    it('muestra un guion en "Fecha de firma" mientras el documento no está firmado', () => {
      renderWithProviders(
        <DocumentsTable
          documents={[
            buildDoc({
              status: DocumentStatus.PendingSignature,
              signedAt: null,
            }),
          ]}
        />,
      );

      expect(dataCell('Fecha de firma')).toHaveTextContent('-');
    });

    /** Documentos del endpoint antiguo: la fila se ve completa igual, sin fecha inventada. */
    it('también muestra un guion si el backend no informa la fecha de firma', () => {
      renderWithProviders(
        <DocumentsTable documents={[buildDoc({ signedAt: undefined })]} />,
      );

      expect(dataCell('Fecha de firma')).toHaveTextContent('-');
    });

    /**
     * Historia "Mostrar fecha y hora completa con Tooltip": la fecha compacta se queda en la celda
     * y el detalle con hora de 24 horas aparece en el Tooltip de shadcn al pasar el cursor.
     */
    /**
     * Historia "Truncar el nombre del documento y mostrarlo completo en un tooltip": el nombre
     * ocupa una sola línea dentro de una columna de ancho fijo y el completo va en el Tooltip.
     * El detalle de cuándo abre (sólo si está recortado, también con el foco) lo cubre
     * `DocumentFileName.spec.tsx`.
     */
    describe('nombre del documento recortado', () => {
      const LONG_NAME =
        'Contrato de prestación de servicios profesionales 2026.pdf';

      afterEach(() => jest.restoreAllMocks());

      it('el nombre se recorta dentro de la columna y no se parte en varias líneas', () => {
        renderWithProviders(
          <DocumentsTable documents={[buildDoc({ fileName: LONG_NAME })]} />,
        );

        const cell = dataCell('Documento');
        expect(cell).not.toHaveClass('whitespace-normal');

        const name = within(cell).getByRole('link', { name: LONG_NAME });
        expect(name).toHaveClass('truncate');
        expect(name).not.toHaveClass('break-words');
      });

      it('un nombre recortado muestra el nombre completo en el tooltip al pasar el cursor', async () => {
        jest
          .spyOn(HTMLElement.prototype, 'scrollWidth', 'get')
          .mockReturnValue(480);
        jest
          .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
          .mockReturnValue(256);
        const user = userEvent.setup();
        renderWithProviders(
          <DocumentsTable documents={[buildDoc({ fileName: LONG_NAME })]} />,
        );

        await user.hover(
          within(dataCell('Documento')).getByRole('link', {
            name: LONG_NAME,
          }),
        );

        expect(
          await screen.findByText(LONG_NAME, {
            selector: '[data-slot="tooltip-content"]',
          }),
        ).toBeVisible();
      });
    });

    describe('tooltip con la fecha completa', () => {
      it('la fecha de creación muestra su fecha y hora completas al pasar el cursor', async () => {
        const user = userEvent.setup();
        renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

        const trigger = within(dataCell('Fecha de creación')).getByRole(
          'button',
        );
        expect(trigger).toHaveTextContent('15 mar 2026');

        await user.hover(trigger);

        const tooltip = await screen.findByText('DOMINGO 15 DE MARZO 23:55', {
          selector: '[data-slot="tooltip-content"]',
        });
        expect(tooltip).toBeVisible();
      });

      it('la fecha de firma muestra su fecha y hora completas al pasar el cursor', async () => {
        const user = userEvent.setup();
        renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

        await user.hover(
          within(dataCell('Fecha de firma')).getByRole('button'),
        );

        expect(
          await screen.findByText('DOMINGO 10 DE MAYO 09:30', {
            selector: '[data-slot="tooltip-content"]',
          }),
        ).toBeVisible();
      });

      /** Sin hover (teclado, lector de pantalla) el detalle sigue formando parte del nombre. */
      it('el disparador incluye la fecha completa en su nombre accesible', () => {
        renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

        expect(
          within(dataCell('Fecha de creación')).getByRole('button', {
            name: /^15 mar 2026\s*, DOMINGO 15 DE MARZO 23:55$/,
          }),
        ).toBeInTheDocument();
      });

      it.each([
        [
          'sin firmar',
          { status: DocumentStatus.PendingSignature, signedAt: null },
        ],
        ['sin fecha informada', { signedAt: undefined }],
        ['con fecha ilegible', { signedAt: 'no-es-fecha' }],
      ])(
        'un documento %s no tiene tooltip en "Fecha de firma"',
        async (_label, overrides) => {
          const user = userEvent.setup();
          renderWithProviders(
            <DocumentsTable documents={[buildDoc(overrides)]} />,
          );

          const cell = dataCell('Fecha de firma');
          expect(cell).toHaveTextContent('-');
          expect(within(cell).queryByRole('button')).not.toBeInTheDocument();

          await user.hover(within(cell).getByText('-'));

          expect(
            document.querySelector('[data-slot="tooltip-content"]'),
          ).toBeNull();
        },
      );

      /** La fecha sólo abre su tooltip: el detalle se abre únicamente desde el nombre. */
      it('la fecha no es un camino al detalle', () => {
        renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

        expect(
          within(dataCell('Fecha de creación')).queryByRole('link'),
        ).not.toBeInTheDocument();
      });
    });
  });

  /**
   * Historia "Actualizar tabla de documentos a fondo blanco": la tabla y su paginación viven en
   * una tarjeta `bg-card` (blanca en tema claro), y los estados sin documentos se dibujan dentro
   * de ella en vez de dejar un cuerpo vacío.
   */
  describe('tarjeta blanca y estados', () => {
    function card(): HTMLElement {
      const element = document.querySelector<HTMLElement>(
        '[data-slot="documents-table-card"]',
      );
      expect(element).not.toBeNull();
      return element!;
    }

    it('la tabla y la paginación van dentro de una tarjeta con fondo de tarjeta', () => {
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      expect(card()).toHaveClass('bg-card', 'border', 'rounded-[20px]');
      expect(card()).toContainElement(screen.getByRole('table'));
      expect(card()).toContainElement(
        document.querySelector<HTMLElement>(
          '[data-slot="documents-table-pagination"]',
        ),
      );
    });

    it('con información, muestra una fila por documento y resalta la fila en hover', () => {
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc(), buildDoc({ id: 'doc-2', fileName: 'b.pdf' })]}
        />,
      );

      const rows = screen.getAllByRole('row').slice(1);
      expect(rows).toHaveLength(2);
      expect(rows[0]).toHaveClass('hover:bg-[#fafbfc]');
      expect(screen.getByRole('table')).not.toHaveAttribute('aria-busy');
    });

    it('sin documentos, muestra el estado vacío en una fila de ancho completo', () => {
      renderWithProviders(<DocumentsTable documents={[]} />);

      const cell = screen.getByRole('cell', {
        name: '¡No se han encontrado documentos para mostrar!',
      });
      expect(cell).toHaveAttribute('colspan', String(ALL_DOCUMENT_COLUMNS.length + 1));
    });

    it('cargando, muestra el esqueleto, marca la tabla como ocupada y lo anuncia', () => {
      renderWithProviders(<DocumentsTable documents={[]} isLoading />);

      expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
      expect(screen.getByRole('status')).toHaveTextContent(
        'Cargando documentos',
      );
      expect(
        document.querySelectorAll('[data-slot="documents-loading-row"]'),
      ).toHaveLength(5);
      expect(
        screen.queryByText('¡No se han encontrado documentos para mostrar!'),
      ).not.toBeInTheDocument();
    });

    it('con error, muestra el mensaje en lugar de la lista, aunque haya datos o esté cargando', () => {
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc()]}
          isLoading
          errorMessage="No se pudieron cargar los documentos."
        />,
      );

      expect(screen.getByRole('alert')).toHaveTextContent(
        'No se pudieron cargar los documentos.',
      );
      expect(screen.queryByText('contrato.pdf')).not.toBeInTheDocument();
      expect(
        document.querySelector('[data-slot="documents-loading-row"]'),
      ).toBeNull();
    });

    it('la paginación sigue visible y funcional en todos los estados', async () => {
      const user = userEvent.setup();
      const onPageChange = jest.fn();
      renderWithProviders(
        <DocumentsTable
          documents={[]}
          page={1}
          totalPages={3}
          onPageChange={onPageChange}
          isLoading
        />,
      );

      const pagination = document.querySelector<HTMLElement>(
        '[data-slot="documents-table-pagination"]',
      )!;
      expect(pagination).toHaveTextContent('Documentos por página');

      const buttons = within(pagination).getAllByRole('button');
      await user.click(buttons[buttons.length - 2]);

      expect(onPageChange).toHaveBeenCalledWith(2);
    });
  });

  /**
   * Los controles se calculan con la página y el `totalPages` que recibe la tabla. El backend
   * numera desde 1 y responde `totalPages: 0` cuando no hay documentos.
   */
  describe('controles de paginación', () => {
    function renderPagination({
      page,
      totalPages,
    }: {
      page: number;
      totalPages: number;
    }) {
      const onPageChange = jest.fn();
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc()]}
          page={page}
          totalPages={totalPages}
          onPageChange={onPageChange}
        />,
      );
      return onPageChange;
    }

    function control(name: string) {
      return screen.getByRole('button', { name });
    }

    function indicator() {
      return document.querySelector(
        '[data-slot="documents-table-page-indicator"]',
      );
    }

    it('en la primera página deshabilita "Primera" y "Anterior"', () => {
      renderPagination({ page: 1, totalPages: 3 });

      expect(control('Primera página')).toBeDisabled();
      expect(control('Página anterior')).toBeDisabled();
      expect(control('Página siguiente')).toBeEnabled();
      expect(control('Última página')).toBeEnabled();
      expect(indicator()).toHaveTextContent('1 de 3');
    });

    it('en una página intermedia habilita todo y pide la vecina correcta', async () => {
      const user = userEvent.setup();
      const onPageChange = renderPagination({ page: 2, totalPages: 3 });

      for (const name of [
        'Primera página',
        'Página anterior',
        'Página siguiente',
        'Última página',
      ]) {
        expect(control(name)).toBeEnabled();
      }

      await user.click(control('Página anterior'));
      await user.click(control('Página siguiente'));
      await user.click(control('Primera página'));
      await user.click(control('Última página'));

      expect(onPageChange.mock.calls).toEqual([[1], [3], [1], [3]]);
    });

    it('en la última página deshabilita "Siguiente" y "Última"', () => {
      renderPagination({ page: 3, totalPages: 3 });

      expect(control('Página siguiente')).toBeDisabled();
      expect(control('Última página')).toBeDisabled();
      expect(control('Página anterior')).toBeEnabled();
      expect(indicator()).toHaveTextContent('3 de 3');
    });

    it('con una sola página deshabilita toda la navegación', () => {
      renderPagination({ page: 1, totalPages: 1 });

      for (const name of [
        'Primera página',
        'Página anterior',
        'Página siguiente',
        'Última página',
      ]) {
        expect(control(name)).toBeDisabled();
      }
      expect(indicator()).toHaveTextContent('1 de 1');
    });

    /** `totalPages: 0` no significa "página 0": la tabla está en la 1 de 1, vacía. */
    it('con total cero se queda en "1 de 1" y sin navegación', () => {
      const onPageChange = jest.fn();
      renderWithProviders(
        <DocumentsTable
          documents={[]}
          page={1}
          totalPages={0}
          onPageChange={onPageChange}
        />,
      );

      expect(screen.getByText(EMPTY_DOCUMENTS_MESSAGE)).toBeInTheDocument();
      expect(control('Última página')).toBeDisabled();
      expect(control('Página siguiente')).toBeDisabled();
      expect(indicator()).toHaveTextContent('1 de 1');
    });

    it('elegir otro tamaño de página lo notifica', async () => {
      const user = userEvent.setup();
      const onPageSizeChange = jest.fn();
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc()]}
          page={1}
          totalPages={2}
          onPageChange={jest.fn()}
          pageSize={25}
          onPageSizeChange={onPageSizeChange}
        />,
      );

      screen.getByRole('combobox', { name: 'Documentos por página' }).focus();
      await user.keyboard('{Enter}');
      await user.click(await screen.findByRole('option', { name: '50' }));

      expect(onPageSizeChange).toHaveBeenCalledWith(50);
    });
  });

  describe('menú de acciones', () => {
    /**
     * `buildDoc()` construye un documento ya firmado por todos, así que su menú incluye
     * "Archivar"; ver el `describe('archivar')` para cuándo aparece y cuándo no.
     */
    it.each([
      DocumentStatus.Completed,
      DocumentStatus.CertificationPending,
    ])('permite descargar directamente cuando el documento está firmado (%s)', async (status) => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsTable documents={[buildDoc({ status })]} />);

      await user.click(screen.getByRole('button', { name: 'Descargar: contrato.pdf' }));
      expect(downloadMutate).toHaveBeenCalledWith('doc-1');
    });

    it('no muestra descarga directa si está pendiente de aprobación', () => {
      renderWithProviders(<DocumentsTable documents={[buildDoc({ status: DocumentStatus.PendingApproval })]} />);

      expect(screen.queryByRole('button', { name: 'Descargar: contrato.pdf' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Acciones de contrato.pdf' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Ver' })).not.toBeInTheDocument();
    });

    it('ofrece aprobar solamente al revisor con decisión pendiente', () => {
      mockedUseDocumentDetail.mockReturnValue({ data: {
        status: DocumentStatus.PendingApproval,
        myRole: ParticipantRole.Reviewer,
        myStatus: ParticipantStatus.Pending,
      } });
      renderWithProviders(<DocumentsTable documents={[buildDoc({ status: DocumentStatus.PendingApproval })]} />);
      expect(screen.getByRole('button', { name: 'Aprobar' })).toHaveAttribute('href', '/dashboard/documents/doc-1');
    });

    it('no ofrece ver cuando el documento espera a otras personas', () => {
      renderWithProviders(<DocumentsTable documents={[buildDoc({ status: DocumentStatus.PendingSignature, participation: DocumentParticipation.CreatedByMe })]} />);
      expect(screen.queryByRole('button', { name: 'Ver' })).not.toBeInTheDocument();
    });

    it('concentra Descargar, Ver participantes, Compartir y Archivar en el menú de tres puntos', async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable documents={[buildDoc()]} />,
        { permissions: DOCUMENT_READER_PERMISSIONS },
      );

      const menu = await openRowMenu(user);

      expect(
        within(menu)
          .getAllByRole('menuitem')
          .map((item) => item.textContent?.trim()),
      ).toEqual(['Descargar', 'Ver participantes', 'Compartir', 'Archivar']);
    });

    it('bug corregido: "Descargar" de un documento firmado dispara la descarga en vez de no hacer nada', async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc({ status: DocumentStatus.Completed })]}
        />,
      );

      const menu = await openRowMenu(user);
      await user.click(
        within(menu).getByRole('menuitem', { name: /descargar/i }),
      );

      expect(downloadMutate).toHaveBeenCalledWith('doc-1');
    });

    it('muestra "Descargando..." y deshabilita la acción mientras la descarga de ese documento está en curso', async () => {
      mockedUseDownloadDocument.mockReturnValue({
        mutate: downloadMutate,
        isPending: true,
        variables: 'doc-1',
      });
      const user = userEvent.setup();
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      const menu = await openRowMenu(user);

      expect(
        within(menu).getByRole('menuitem', { name: /descargando/i }),
      ).toHaveAttribute('data-disabled');
    });

    it('no deshabilita la descarga de un documento distinto al que está en curso', async () => {
      mockedUseDownloadDocument.mockReturnValue({
        mutate: downloadMutate,
        isPending: true,
        variables: 'otro-doc',
      });
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable documents={[buildDoc({ id: 'doc-1' })]} />,
      );

      const menu = await openRowMenu(user);

      expect(
        within(menu).getByRole('menuitem', { name: /^descargar/i }),
      ).not.toHaveAttribute('data-disabled');
    });

    /**
     * "Ver detalle" no vuelve al menú: lo hace el enlace del nombre. "Firmar" sólo aparece cuando
     * la firma pendiente es del usuario (ver "menú según estado y participación"); en un documento
     * que espera a otros, no.
     */
    it.each([/^firmar$/i, /ver detalle/i])(
      'no ofrece %s en un documento que espera a otros',
      async (name) => {
        const user = userEvent.setup();
        renderWithProviders(
          <DocumentsTable
            documents={[buildDoc({ status: DocumentStatus.PendingSignature })]}
          />,
        );

        const menu = await openRowMenu(user);

        expect(
          within(menu).queryByRole('menuitem', { name }),
        ).not.toBeInTheDocument();
      },
    );

    it('tampoco ofrece firmar como botón de texto en la fila', () => {
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc({ status: DocumentStatus.PendingSignature })]}
        />,
      );

      expect(
        screen.queryByRole('button', { name: /^firmar$/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /^acciones de /i }),
      ).toBeInTheDocument();
    });
  });

  /**
   * Historia "Hacer seleccionables las filas en tablas de documentos": la fila entera es el
   * camino al detalle, y las acciones que quedan no deben dispararlo.
   */
  /**
   * Archivar es la única acción del menú que depende del documento y no sólo de la fila: se
   * ofrece sobre lo que ya está firmado por todos, y sobre nada más.
   *
   * Antes dependía además de la sección —vivía sólo en "Completados"—, pero con la lista
   * unificada la misma tabla muestra a la vez lo pendiente y lo firmado, así que el estatus de
   * cada documento es lo único que queda por consultar.
   */
  describe('archivar', () => {
    it.each([
      DocumentStatus.CertificationPending,
      DocumentStatus.CertificationFailed,
    ])('ofrece "Archivar" también con la certificación sin terminar (%s)', async (status) => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsTable documents={[buildDoc({ status })]} />, {
        permissions: DOCUMENT_READER_PERMISSIONS,
      });

      const menu = await openRowMenu(user);

      expect(
        within(menu).getByRole('menuitem', { name: 'Archivar' }),
      ).toBeInTheDocument();
    });

    it.each([
      [DocumentStatus.PendingSignature, 'Pendiente de firma'],
      [DocumentStatus.CertificationPending, 'Certificación en proceso'],
      [DocumentStatus.CertificationFailed, 'Observación en certificado'],
      [DocumentStatus.Completed, 'Completado'],
    ])('muestra la etiqueta de %s', (status, label) => {
      renderWithProviders(<DocumentsTable documents={[buildDoc({ status })]} />, {
        permissions: DOCUMENT_READER_PERMISSIONS,
      });

      expect(screen.getByText(label)).toBeInTheDocument();
    });

    it('ofrece "Archivar" en un documento firmado por todos', async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc({ status: DocumentStatus.Completed })]}
        />,
        { permissions: DOCUMENT_READER_PERMISSIONS },
      );

      const menu = await openRowMenu(user);

      expect(
        within(menu).getByRole('menuitem', { name: 'Archivar' }),
      ).toBeInTheDocument();
    });

    it('archiva el documento de esa fila', async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc({ id: 'doc-9', status: DocumentStatus.Completed })]}
        />,
        { permissions: DOCUMENT_READER_PERMISSIONS },
      );

      const menu = await openRowMenu(user);
      await user.click(
        within(menu).getByRole('menuitem', { name: 'Archivar' }),
      );

      expect(archiveMutate).toHaveBeenCalledWith('doc-9');
    });

    /**
     * El backend rechaza archivar cualquier cosa que no esté en `signed`, así que ofrecerlo sobre
     * un documento cancelado sólo produciría un error que el usuario no puede evitar.
     */
    it.each([
      DocumentStatus.PendingSignature,
      DocumentStatus.Cancelled,
      DocumentStatus.CancellationPending,
      DocumentStatus.Rejected,
    ])('no ofrece archivar un documento en estatus %s', async (status) => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable documents={[buildDoc({ status })]} />,
        { permissions: DOCUMENT_READER_PERMISSIONS },
      );

      const menu = await openRowMenu(user);

      expect(
        within(menu).queryByRole('menuitem', { name: /archivar/i }),
      ).not.toBeInTheDocument();
    });

    it('muestra "Archivando..." y deshabilita la acción mientras ese documento se archiva', async () => {
      mockedUseArchiveCompletedDocument.mockReturnValue({
        mutate: archiveMutate,
        isPending: true,
        variables: 'doc-1',
      });
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc({ status: DocumentStatus.Completed })]}
        />,
        { permissions: DOCUMENT_READER_PERMISSIONS },
      );

      const menu = await openRowMenu(user);

      expect(
        within(menu).getByRole('menuitem', { name: /archivando/i }),
      ).toHaveAttribute('data-disabled');
    });

    /**
     * El caso de la historia: el documento lo creó otra persona y quien mira no participa en
     * él, pero su rol ve los documentos de toda la organización. La opción depende del permiso,
     * no de quién creó el documento.
     */
    it('ofrece "Archivar" a quien no creó el documento si tiene DOCUMENT.READ_ORGANIZATION', async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable
          documents={[
            buildDoc({
              id: 'doc-ajeno',
              creator: 'Otra Persona',
              status: DocumentStatus.Completed,
            }),
          ]}
        />,
        { permissions: ['DOCUMENT.READ_ORGANIZATION'] },
      );

      const menu = await openRowMenu(user);
      await user.click(
        within(menu).getByRole('menuitem', { name: 'Archivar' }),
      );

      expect(archiveMutate).toHaveBeenCalledWith('doc-ajeno');
    });

    it('ofrece "Archivar" al creador con DOCUMENT.READ_OWN', async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc({ status: DocumentStatus.Completed })]}
        />,
        { permissions: ['DOCUMENT.READ_OWN'] },
      );

      const menu = await openRowMenu(user);

      expect(
        within(menu).getByRole('menuitem', { name: 'Archivar' }),
      ).toBeInTheDocument();
    });

    /** Sin permiso de lectura no se ofrece, aunque el documento esté firmado. */
    it('no ofrece "Archivar" sin permiso de lectura de documentos', async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc({ status: DocumentStatus.Completed })]}
        />,
        { permissions: ['DOCUMENT.CREATE'] },
      );

      const menu = await openRowMenu(user);

      expect(
        within(menu).queryByRole('menuitem', { name: /archivar/i }),
      ).not.toBeInTheDocument();
      expect(
        within(menu).getByRole('menuitem', { name: 'Descargar' }),
      ).toBeInTheDocument();
    });

    /** La vista de archivados apaga la acción: todo lo que lista ya está archivado. */
    it('con canArchiveRows en false no ofrece "Archivar" ni en un documento firmado', async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc({ status: DocumentStatus.Completed })]}
          canArchiveRows={false}
        />,
        { permissions: DOCUMENT_READER_PERMISSIONS },
      );

      const menu = await openRowMenu(user);

      expect(
        within(menu).queryByRole('menuitem', { name: /archivar/i }),
      ).not.toBeInTheDocument();
    });
  });

  describe('estado vacío', () => {
    it('pinta el estado vacío cuando la lista no trae documentos', () => {
      renderWithProviders(
        <DocumentsTable documents={[]} emptyState={<p>Nada por aquí</p>} />,
      );

      expect(screen.getByText('Nada por aquí')).toBeInTheDocument();
    });

    it('no lo pinta si hay documentos', () => {
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc()]}
          emptyState={<p>Nada por aquí</p>}
        />,
      );

      expect(screen.queryByText('Nada por aquí')).not.toBeInTheDocument();
    });
  });

  /**
   * Historia "Actualizar la bandeja de documentos": el nombre es un enlace al detalle y la fila
   * deja de ser clicable. Antes la fila entera navegaba y el nombre era un botón sin acción propia.
   */
  describe('acceso al documento por el nombre', () => {
    /** La única fila de datos renderizada (la primera de `getAllByRole('row')` es el encabezado). */
    function dataRow(): HTMLElement {
      return screen.getAllByRole('row')[1];
    }

    it('el nombre es un enlace al detalle de ese documento', () => {
      renderWithProviders(
        <DocumentsTable
          documents={[
            buildDoc({ id: 'doc-1', fileName: 'contrato.pdf' }),
            buildDoc({ id: 'doc-2', fileName: 'anexo.pdf' }),
          ]}
        />,
      );

      expect(screen.getByRole('link', { name: 'anexo.pdf' })).toHaveAttribute(
        'href',
        '/dashboard/documents/doc-2',
      );
      expect(documentDetailHref('doc-2')).toBe('/dashboard/documents/doc-2');
    });

    /** Clicar en otra parte de la fila no abre el documento: no hay manejador ni cursor de mano. */
    it('la fila no es clicable y el nombre es su único enlace', () => {
      renderWithProviders(
        <DocumentsTable documents={[buildDoc()]} visibleColumns={DEFAULT_VISIBLE_DOCUMENT_COLUMNS} />,
      );

      expect(dataRow()).not.toHaveClass('cursor-pointer');
      expect(dataRow()).not.toHaveAttribute('onclick');
      expect(within(dataRow()).getAllByRole('link')).toHaveLength(1);
      expect(
        within(dataRow()).queryByRole('button', { name: 'contrato.pdf' }),
      ).not.toBeInTheDocument();
    });

    it.each(['Estado', 'Última actividad'])(
      'la columna %s no contiene un camino al detalle',
      (header) => {
        renderWithProviders(
          <DocumentsTable
            documents={[buildDoc({ lastActivityAt: buildDoc().createdAt })]}
          />,
        );

        expect(within(dataCell(header)).queryByRole('link')).toBeNull();
      },
    );

    /** Con el teclado se llega al enlace con Tab, y Enter lo sigue como a cualquier enlace. */
    it('el enlace se alcanza con el teclado', async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc({ id: 'doc-9' })]}
          visibleColumns={DEFAULT_VISIBLE_DOCUMENT_COLUMNS}
        />,
      );

      // El primer Tab cae en el contenedor que desplaza la tabla; el segundo, en el enlace (sin
      // `onSortChange` los encabezados no son botones).
      await user.tab();
      await user.tab();
      expect(screen.getByRole('link', { name: 'contrato.pdf' })).toHaveFocus();
    });

    it('descargar desde el menú no navega ni deja de descargar', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      const menu = await openRowMenu(user);
      await user.click(
        within(menu).getByRole('menuitem', { name: /descargar/i }),
      );

      expect(downloadMutate).toHaveBeenCalledWith('doc-1');
    });

    it('compartir desde el menú abre su modal', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      const menu = await openRowMenu(user);
      await user.click(
        within(menu).getByRole('menuitem', { name: /compartir/i }),
      );

      expect(
        await screen.findByLabelText(/enlace público del documento/i),
      ).toBeInTheDocument();
    });

    it('ver participantes desde el menú abre su modal', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      const menu = await openRowMenu(user);
      await user.click(
        within(menu).getByRole('menuitem', { name: /ver participantes/i }),
      );

      expect(await screen.findByRole('dialog')).toBeInTheDocument();
    });
  });

  describe('tipo de firma bajo el nombre', () => {
    it('muestra "Simple" para un documento de firma simple', () => {
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc({ signatureType: SignatureType.Simple })]}
        />,
      );

      expect(dataCell('Documento')).toHaveTextContent('Simple · Creador Uno');
    });

    it('muestra "FIEL" para un documento de firma avanzada', () => {
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc({ signatureType: SignatureType.Fiel })]}
        />,
      );

      expect(dataCell('Documento')).toHaveTextContent('FIEL · Creador Uno');
    });

    it('no inventa un tipo cuando el documento no tiene uno registrado', () => {
      renderWithProviders(
        <DocumentsTable documents={[buildDoc({ signatureType: null })]} />,
      );

      expect(dataCell('Documento')).toHaveTextContent('Creador Uno');
      expect(dataCell('Documento')).not.toHaveTextContent(/Simple|FIEL|Biométrica|·/);
    });

    // Criterio "la nueva columna no afecta la visualización, filtros ni acciones existentes".
    it('no altera el resto de las columnas de la fila', () => {
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc({ signatureType: SignatureType.Fiel })]}
        />,
      );

      const [row] = screen.getAllByRole('row').slice(1);
      expect(within(row).getByText('contrato.pdf')).toBeInTheDocument();
      expect(within(dataCell('Documento')).getByText('Creador Uno')).toBeInTheDocument();
      expect(within(row).getByText('Completado')).toBeInTheDocument();
      expect(
        within(row).getByRole('button', { name: 'Acciones de contrato.pdf' }),
      ).toBeInTheDocument();
    });
  });

  /**
   * Historia "Consultar participantes desde las acciones del documento": la tabla solo abre el
   * modal con el documento de la fila; lo que se muestra dentro se prueba en
   * DocumentParticipantsDialog.spec.
   */
  describe('ver participantes', () => {
    it('abre el modal de participantes del documento de esa fila', async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable documents={[buildDoc({ id: 'doc-9' })]} />,
      );

      const menu = await openRowMenu(user);
      await user.click(
        within(menu).getByRole('menuitem', { name: /ver participantes/i }),
      );

      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText('Participantes')).toBeInTheDocument();
      expect(within(dialog).getByText('Juan Pérez')).toBeInTheDocument();
      expect(mockedUseDocumentDetail).toHaveBeenCalledWith(
        'doc-9',
        expect.objectContaining({ enabled: true }),
      );
    });

    /** Cerrado no consulta: el detalle solo se pide cuando alguien abre el modal. */
    it('no consulta el detalle mientras el modal está cerrado', () => {
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      expect(mockedUseDocumentDetail).toHaveBeenCalledWith(
        '',
        expect.objectContaining({ enabled: false }),
      );
    });
  });

  describe('compartir', () => {
    it('genera el enlace a la vista pública del documento y lo copia al portapapeles', async () => {
      // `userEvent.setup()` instala su propio stub de `navigator.clipboard`, así que la copia se
      // verifica leyendo de vuelta ese portapapeles en vez de espiar `writeText`.
      const user = userEvent.setup();
      const expectedUrl = `${window.location.origin}/public/documents/doc-1`;
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      const menu = await openRowMenu(user);
      await user.click(
        within(menu).getByRole('menuitem', { name: /compartir/i }),
      );

      const link = await screen.findByLabelText(
        /enlace público del documento/i,
      );
      expect(link).toHaveValue(expectedUrl);
      expect(screen.getByRole('link', { name: 'Abrir vista pública' })).toHaveAttribute('href', expectedUrl);
      expect(screen.getByText('Solo lectura')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /copiar enlace/i }));

      await waitFor(() =>
        expect(
          screen.getByRole('button', { name: /enlace copiado/i }),
        ).toBeInTheDocument(),
      );
      expect(await navigator.clipboard.readText()).toBe(expectedUrl);
    });
  });

  describe('desplazamiento horizontal', () => {
    /**
     * jsdom no calcula layout, así que no se puede comprobar que la tabla se desplace: se comprueba
     * el contrato que lo hace posible (contenedor enfocable y nombrado).
     */
    it('el contenedor que desplaza la tabla es una región enfocable con teclado', async () => {
      const user = userEvent.setup();
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      const region = screen.getByRole('region', { name: 'Tabla de documentos' });
      expect(region).toHaveAttribute('data-slot', 'table-container');
      expect(region).toHaveClass('overflow-x-auto');
      expect(region).toContainElement(screen.getByRole('table'));

      await user.tab();
      expect(region).toHaveFocus();
    });

    it('desplaza el índice y el documento junto con las demás columnas', () => {
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      const indexHead = screen.getByRole('columnheader', { name: 'Índice' });
      const documentHead = screen.getByRole('columnheader', { name: 'Documento' });
      const row = screen.getAllByRole('row')[1];
      const [indexCell, documentCell] = within(row).getAllByRole('cell');

      for (const element of [indexHead, indexCell]) {
        expect(element).not.toHaveClass('sm:sticky');
      }
      for (const element of [documentHead, documentCell]) {
        expect(element).not.toHaveClass('sm:sticky');
      }
      expect(row).toHaveClass('bg-card', 'hover:bg-[#fafbfc]', 'has-aria-expanded:bg-[#fafbfc]');
    });

    it('las columnas que no son "#" ni "Documento" se desplazan', () => {
      renderWithProviders(<DocumentsTable documents={[buildDoc()]} />);

      expect(
        screen.getByRole('columnheader', { name: 'Estado' }),
      ).not.toHaveClass('sm:sticky');
    });
  });

  describe('índice', () => {
    function indexCells(): string[] {
      const headers = screen.getAllByRole('columnheader');
      const column = headers.indexOf(
        screen.getByRole('columnheader', { name: 'Índice' }),
      );
      return screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => within(row).getAllByRole('cell')[column].textContent!);
    }

    it('cada fila muestra su consecutivo desde 1 en la primera página', () => {
      renderWithProviders(
        <DocumentsTable
          documents={[
            buildDoc({ id: 'doc-1' }),
            buildDoc({ id: 'doc-2' }),
            buildDoc({ id: 'doc-3' }),
          ]}
        />,
      );

      expect(indexCells()).toEqual(['1', '2', '3']);
    });

    it('el consecutivo continúa entre páginas', () => {
      renderWithProviders(
        <DocumentsTable
          documents={[buildDoc({ id: 'doc-11' }), buildDoc({ id: 'doc-12' })]}
          page={2}
          totalPages={3}
          pageSize={10}
        />,
      );

      expect(indexCells()).toEqual(['11', '12']);
    });

    it('documentRowIndex no baja de 1 aunque llegue una página inválida', () => {
      expect(documentRowIndex(0, 10, 0)).toBe(1);
      expect(documentRowIndex(3, 25, 4)).toBe(55);
    });
  });

  /**
   * El orden ya no reordena la página cargada: la tabla avisa el orden pedido y la pantalla lo
   * manda al backend, que ordena el conjunto completo antes de paginar.
   */
  describe('ordenamiento (en el servidor)', () => {
    const docs = [
      buildDoc({ id: 'doc-1', fileName: 'contrato.pdf' }),
      buildDoc({ id: 'doc-2', fileName: 'anexo.pdf' }),
      buildDoc({ id: 'doc-3', fileName: 'Bitácora.pdf' }),
    ];

    function header(name: string): HTMLElement {
      return screen.getByRole('columnheader', { name });
    }

    function documentNames(): string[] {
      return screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => within(row).getByRole('link').textContent!.trim());
    }

    function ControlledSortTable({
      onSortChange,
    }: {
      onSortChange: (sort: unknown) => void;
    }) {
      const [sort, setSort] = useState<
        ComponentProps<typeof DocumentsTableBase>['sort']
      >(null);
      return (
        <DocumentsTable
          documents={docs}
          sort={sort}
          onSortChange={(next) => {
            onSortChange(next);
            setSort(next);
          }}
        />
      );
    }

    it('sin onSortChange los encabezados no son botones', () => {
      renderWithProviders(<DocumentsTable documents={docs} />);

      expect(
        within(header('Documento')).queryByRole('button'),
      ).not.toBeInTheDocument();
      expect(header('Documento')).not.toHaveAttribute('aria-sort');
    });

    it('Documento y Última actividad son ordenables; arrancan sin orden', () => {
      renderWithProviders(
        <DocumentsTable documents={docs} sort={null} onSortChange={jest.fn()} />,
      );

      for (const name of ['Documento', 'Última actividad']) {
        expect(
          within(header(name)).getByRole('button', { name }),
        ).toHaveClass('uppercase', 'h-8');
        expect(header(name)).toHaveAttribute('aria-sort', 'none');
      }
    });

    it('pide ordenar por Última actividad, de la más reciente a la más antigua', async () => {
      const user = userEvent.setup();
      const onSortChange = jest.fn();
      renderWithProviders(<ControlledSortTable onSortChange={onSortChange} />);

      await user.click(
        within(header('Última actividad')).getByRole('button', {
          name: 'Última actividad',
        }),
      );

      expect(onSortChange).toHaveBeenLastCalledWith({
        field: 'lastActivityAt',
        direction: 'desc',
      });
      expect(header('Última actividad')).toHaveAttribute(
        'aria-sort',
        'descending',
      );
      expect(header('Documento')).toHaveAttribute('aria-sort', 'none');
    });

    it('pide ordenar por nombre y alterna la dirección', async () => {
      const user = userEvent.setup();
      const onSortChange = jest.fn();
      renderWithProviders(<ControlledSortTable onSortChange={onSortChange} />);
      const button = within(header('Documento')).getByRole('button', {
        name: 'Documento',
      });

      await user.click(button);
      expect(onSortChange).toHaveBeenLastCalledWith({
        field: 'fileName',
        direction: 'asc',
      });
      await user.click(button);
      expect(onSortChange).toHaveBeenLastCalledWith({
        field: 'fileName',
        direction: 'desc',
      });
      expect(header('Documento')).toHaveAttribute('aria-sort', 'descending');
    });

    /** Las filas se pintan en el orden en que llegan: reordenarlas aquí mentiría sobre el resto. */
    it('no reordena las filas recibidas ni pide otra página', async () => {
      const user = userEvent.setup();
      const onPageChange = jest.fn();
      renderWithProviders(
        <DocumentsTable
          documents={docs}
          page={1}
          totalPages={3}
          onPageChange={onPageChange}
          sort={{ field: 'fileName', direction: 'asc' }}
          onSortChange={jest.fn()}
        />,
      );

      expect(documentNames()).toEqual([
        'contrato.pdf',
        'anexo.pdf',
        'Bitácora.pdf',
      ]);
      await user.click(
        within(header('Documento')).getByRole('button', { name: 'Documento' }),
      );
      expect(onPageChange).not.toHaveBeenCalled();
    });
  });

  /**
   * Historia "Actualizar la bandeja de documentos": la vista predeterminada es la del bosquejo.
   */
  describe('vista predeterminada de la bandeja', () => {
    it('muestra las columnas predeterminadas y el menú', () => {
      renderWithProviders(
        <DocumentsTableBase documents={[buildDoc()]} />,
      );

      const names = screen
        .getAllByRole('columnheader')
        .map((columnHeader) => columnHeader.textContent?.trim());
      expect(names).toEqual([
        'Documento',
        'Estado',
        'Última actividad',
        'Acciones',
      ]);
      expect(
        screen.getByRole('columnheader', { name: 'Acciones' }),
      ).toBeInTheDocument();
    });

    it('ofrece revisar la observación desde la fila y conserva la descarga en el menú', async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTableBase documents={[buildDoc({ id: 'doc-9', status: DocumentStatus.CertificationFailed })]} />,
      );
      expect(screen.getByRole('button', { name: 'Revisar' })).toHaveAttribute('href', '/dashboard/documents/doc-9');
      expect(screen.queryByRole('button', { name: /^Descargar:/ })).not.toBeInTheDocument();
      expect(within(await openRowMenu(user)).getByRole('menuitem', { name: 'Descargar' })).toBeInTheDocument();
    });

    it('el tipo y el creador se leen bajo el nombre', () => {
      renderWithProviders(
        <DocumentsTableBase
          documents={[buildDoc({ signatureType: SignatureType.BIOMETRIC })]}
        />,
      );

      expect(dataCell('Documento')).toHaveTextContent('Biométrica · Creador Uno');
    });

    it('no ofrece una columna separada de tipo de firma', () => {
      renderWithProviders(
        <DocumentsTable documents={[buildDoc({ signatureType: SignatureType.Fiel })]} />,
      );

      expect(within(dataCell('Documento')).getByText('FIEL')).toBeInTheDocument();
      expect(screen.queryByRole('columnheader', { name: 'Tipo de firma' })).not.toBeInTheDocument();
    });
  });

  describe('columna Última actividad', () => {
    afterEach(() => jest.useRealTimers());

    it('muestra la actividad de hoy como "Hoy" y la hora', () => {
      jest.useFakeTimers({ now: new Date(2026, 11, 7, 12, 0) });
      renderWithProviders(
        <DocumentsTable
          documents={[
            buildDoc({
              lastActivityAt: new Date(2026, 11, 7, 10, 42).toISOString(),
            }),
          ]}
        />,
      );

      expect(dataCell('Última actividad')).toHaveTextContent('Hoy, 10:42');
    });

    it('muestra una fecha legible para actividad anterior, con la completa en su nombre accesible', () => {
      jest.useFakeTimers({ now: new Date(2026, 11, 7, 12, 0) });
      renderWithProviders(
        <DocumentsTable
          documents={[
            buildDoc({
              lastActivityAt: new Date(2026, 11, 3, 9, 15).toISOString(),
            }),
          ]}
        />,
      );

      expect(
        within(dataCell('Última actividad')).getByRole('button', {
          name: /^03 dic 2026\s*, JUEVES 3 DE DICIEMBRE 09:15$/,
        }),
      ).toBeInTheDocument();
    });

    it.each([
      ['sin dato (backend anterior)', undefined],
      ['nulo', null],
      ['ilegible', 'no-es-fecha'],
    ])('muestra "—" con un dato %s', (_label, lastActivityAt) => {
      renderWithProviders(
        <DocumentsTable documents={[buildDoc({ lastActivityAt })]} />,
      );

      expect(dataCell('Última actividad')).toHaveTextContent(/^—$/);
      expect(
        within(dataCell('Última actividad')).queryByRole('button'),
      ).not.toBeInTheDocument();
    });
  });

  /**
   * Etiquetas de estado con texto y color: el texto lleva el significado (ver
   * `DocumentStatusBadge.spec.tsx` para el mapa completo).
   */
  describe('columna Estado', () => {
    it.each([
      [
        DocumentStatus.PendingSignature,
        DocumentParticipation.RequiresMySignature,
        'Por firmar',
      ],
      [
        DocumentStatus.PendingSignature,
        DocumentParticipation.CreatedByMe,
        'Pendiente de firma',
      ],
      [
        DocumentStatus.CertificationPending,
        DocumentParticipation.RequiresMySignature,
        'Certificación en proceso',
      ],
      [DocumentStatus.Completed, undefined, 'Completado'],
    ])('%s con participación %s se rotula "%s"', (status, participation, label) => {
      renderWithProviders(
        <DocumentsTable documents={[buildDoc({ status, participation })]} />,
      );

      expect(dataCell('Estado')).toHaveTextContent(label);
    });
  });

  describe('menú según estado y participación', () => {
    it('ofrece "Firmar" en la fila sin repetirlo en el menú', async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable
          documents={[
            buildDoc({
              id: 'doc-7',
              status: DocumentStatus.PendingSignature,
              participation: DocumentParticipation.RequiresMySignature,
              signedAt: null,
            }),
          ]}
        />,
      );

      expect(screen.getByRole('button', { name: 'Firmar' })).toHaveAttribute('href', '/dashboard/documents/doc-7');
      const menu = await openRowMenu(user);
      expect(
        within(menu).queryByRole('menuitem', { name: /^firmar$/i }),
      ).not.toBeInTheDocument();
    });

    it.each([
      ['esperando a otros', DocumentStatus.PendingSignature, DocumentParticipation.CreatedByMe],
      ['completado', DocumentStatus.Completed, DocumentParticipation.Participant],
      ['rechazado', DocumentStatus.Rejected, DocumentParticipation.RequiresMySignature],
    ])('no ofrece "Firmar" en un documento %s', async (_label, status, participation) => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTable documents={[buildDoc({ status, participation })]} />,
      );

      expect(screen.queryByRole('button', { name: 'Firmar' })).not.toBeInTheDocument();
      const menu = await openRowMenu(user);
      expect(
        within(menu).queryByRole('menuitem', { name: /^firmar$/i }),
      ).not.toBeInTheDocument();
    });

    it('el menú se abre y recorre con el teclado', async () => {
      const user = userEvent.setup();
      renderWithProviders(
        <DocumentsTableBase documents={[buildDoc()]} />,
      );

      const trigger = screen.getByRole('button', {
        name: 'Acciones de contrato.pdf',
      });
      trigger.focus();
      await user.keyboard('{Enter}');

      const menu = await screen.findByRole('menu');
      expect(within(menu).getAllByRole('menuitem').length).toBeGreaterThan(0);
      await user.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    });
  });
});
