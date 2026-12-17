import { translate } from '@/lib/i18n/global-translator';
import { DocumentStatus, DocumentView } from '@/lib/enums/document';
import {
  DEFAULT_DOCUMENTS_FILTERS,
  DOCUMENT_INBOX_TABS,
  DOCUMENT_VIEW_LABELS,
  activeFilterChips,
  buildDocumentsQueryParams,
  type DocumentsFilters,
} from './filters';

function filters(overrides: Partial<DocumentsFilters> = {}): DocumentsFilters {
  return { ...DEFAULT_DOCUMENTS_FILTERS, ...overrides };
}

describe('filtros del listado unificado', () => {
  describe('pestañas de la bandeja', () => {
    it('ofrece Todos, Pendientes de mi firma, Pendientes y Completados, en ese orden', () => {
      expect(DOCUMENT_INBOX_TABS.map((view) => translate(DOCUMENT_VIEW_LABELS[view]))).toEqual([
        'Todos',
        'Pendientes de mi firma',
        'En proceso',
        'Completados',
      ]);
    });

    /** Cada pestaña es un `view` del endpoint: el criterio lo decide el servidor. */
    it.each([
      [DocumentView.All, 'all'],
      [DocumentView.RequiresMySignature, 'requires_my_signature'],
      [DocumentView.Pending, 'pending'],
      [DocumentView.Completed, 'completed'],
    ])('la pestaña %s viaja como view=%s', (view, expected) => {
      expect(buildDocumentsQueryParams(filters({ view })).view).toBe(expected);
    });

    it('"Creados por mí" ya no es una pestaña', () => {
      expect(DOCUMENT_INBOX_TABS).not.toContain(DocumentView.CreatedByMe);
    });
  });

  describe('parámetros de la consulta', () => {
    /**
     * `view` viaja siempre, incluso con su valor por omisión: el backend también tiene un valor
     * por defecto, y dejar que cada extremo elija el suyo es cómo terminan discrepando.
     */
    /**
     * `view=all` viaja explícito aunque sea el valor por omisión: si se omitiera, el backend
     * aplicaría SU propio valor por omisión (`requires_my_signature`) y la pantalla abriría
     * recortada sin que nada en ella lo dijera.
     */
    it('manda siempre el recorte, y nada más si no hay filtros', () => {
      expect(buildDocumentsQueryParams(filters())).toEqual({
        view: DocumentView.All,
      });
    });

    /**
     * Un parámetro vacío no significa lo mismo que uno ausente: `statuses=` llega como cadena
     * vacía y el DTO del backend lo rechaza, así que sólo viaja lo que está puesto.
     */
    it('omite los filtros vacíos en vez de mandarlos en blanco', () => {
      const params = buildDocumentsQueryParams(
        filters({ search: '', participant: '', createdFrom: '' }),
      );

      expect(params).not.toHaveProperty('search');
      expect(params).not.toHaveProperty('participant');
      expect(params).not.toHaveProperty('createdFrom');
    });

    it('manda varios estatus separados por comas', () => {
      const params = buildDocumentsQueryParams(
        filters({
          statuses: [DocumentStatus.PendingSignature, DocumentStatus.Completed],
        }),
      );

      expect(params.statuses).toBe('PENDING_SIGNATURE,COMPLETED');
    });

    it('traduce cada filtro a su parámetro del endpoint', () => {
      const params = buildDocumentsQueryParams(
        filters({
          view: DocumentView.All,
          search: 'contrato',
          participant: 'isaay',
          createdFrom: '2026-01-01',
          createdTo: '2026-12-31',
          signedFrom: '2026-02-01',
          signedTo: '2026-11-30',
        }),
      );

      expect(params).toEqual({
        view: 'all',
        search: 'contrato',
        participant: 'isaay',
        createdFrom: '2026-01-01',
        createdTo: '2026-12-31',
        signedFrom: '2026-02-01',
        signedTo: '2026-11-30',
      });
    });

    /**
     * Historia "Agregar filtro de documentos archivados". Sin el parámetro, el backend ya deja
     * fuera lo archivado, así que `archived` sólo viaja cuando está encendido.
     */
    it('manda archived=true sólo con el filtro de archivados encendido', () => {
      expect(buildDocumentsQueryParams(filters())).not.toHaveProperty(
        'archived',
      );
      expect(buildDocumentsQueryParams(filters({ archived: true }))).toEqual({
        view: DocumentView.All,
        archived: 'true',
      });
    });

    /** Se combina con los demás en vez de reemplazarlos. */
    it('combina archivados con la pestaña, "Creados por mí", los estados y la búsqueda', () => {
      expect(
        buildDocumentsQueryParams(
          filters({
            archived: true,
            view: DocumentView.Completed,
            createdByMe: true,
            statuses: [DocumentStatus.Completed],
            search: 'contrato',
          }),
        ),
      ).toEqual({
        view: DocumentView.Completed,
        archived: 'true',
        createdByMe: 'true',
        statuses: DocumentStatus.Completed,
        search: 'contrato',
      });
    });

    it('manda createdByMe=true sólo con el filtro encendido', () => {
      expect(buildDocumentsQueryParams(filters())).not.toHaveProperty(
        'createdByMe',
      );
      expect(
        buildDocumentsQueryParams(
          filters({ view: DocumentView.Pending, createdByMe: true }),
        ),
      ).toEqual({ view: DocumentView.Pending, createdByMe: 'true' });
    });
  });

  describe('chips de filtros activos', () => {
    it('no muestra chip alguno cuando no hay filtros puestos', () => {
      expect(activeFilterChips(filters())).toEqual([]);
    });

    /**
     * La pestaña no produce chip, sea cual sea: ya se ve seleccionada encima de la tabla, y un
     * chip que la repitiera sería un segundo control para lo mismo.
     */
    it.each(DOCUMENT_INBOX_TABS)('la pestaña %s no produce chip', (view) => {
      expect(activeFilterChips(filters({ view }))).toEqual([]);
    });

    it('produce un chip por cada filtro puesto', () => {
      const chips = activeFilterChips(
        filters({
          view: DocumentView.Completed,
          createdByMe: true,
          statuses: [DocumentStatus.PendingSignature, DocumentStatus.Rejected],
          participant: 'isaay',
          createdFrom: '2026-01-01',
          createdTo: '2026-12-31',
        }),
      );

      expect(chips.map((chip) => chip.label)).toEqual([
        'Creados por mí',
        'Pendiente de firma',
        'Rechazado',
        'Participante: isaay',
        'Creación 2026-01-01 → 2026-12-31',
      ]);
    });

    it('quitar el chip "Creados por mí" conserva la pestaña y el resto', () => {
      const current = filters({
        view: DocumentView.Pending,
        createdByMe: true,
        search: 'contrato',
      });
      const [chip] = activeFilterChips(current);

      expect(chip.remove(current)).toEqual({ ...current, createdByMe: false });
    });

    /** Cada estado se quita por separado; los demás siguen puestos. */
    it('quitar el chip de un estado conserva los otros', () => {
      const current = filters({
        statuses: [DocumentStatus.PendingSignature, DocumentStatus.Rejected],
      });
      const chip = activeFilterChips(current).find(
        (item) => item.id === 'status:PENDING_SIGNATURE',
      )!;

      expect(chip.remove(current).statuses).toEqual([DocumentStatus.Rejected]);
    });

    it('quitar el chip de un rango de fechas limpia sus dos extremos', () => {
      const current = filters({
        signedFrom: '2026-02-01',
        signedTo: '2026-11-30',
      });
      const [chip] = activeFilterChips(current);

      expect(chip.remove(current)).toEqual(
        expect.objectContaining({ signedFrom: '', signedTo: '' }),
      );
    });

    it('el filtro de archivados produce su chip, y quitarlo vuelve a los activos', () => {
      const current = filters({
        archived: true,
        statuses: [DocumentStatus.Completed],
      });
      const chip = activeFilterChips(current).find(
        (item) => item.id === 'archived',
      )!;

      expect(chip.label).toBe('Archivados');
      expect(chip.remove(current)).toEqual({
        ...current,
        archived: false,
      });
    });

    it('sin el filtro de archivados no hay chip de archivados', () => {
      expect(
        activeFilterChips(filters()).some((chip) => chip.id === 'archived'),
      ).toBe(false);
    });

    /** Un rango a medias también es un filtro: se dice cuál de los dos extremos está puesto. */
    it('describe un rango con un solo extremo', () => {
      const [chip] = activeFilterChips(filters({ createdFrom: '2026-01-01' }));

      expect(chip.label).toBe('Creación desde 2026-01-01');
    });
  });
});
