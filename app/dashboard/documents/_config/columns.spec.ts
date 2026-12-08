import {
  DEFAULT_VISIBLE_DOCUMENT_COLUMNS,
  DOCUMENT_COLUMNS,
  documentColumnsStorageKey,
  documentTableLayout,
  isDefaultDocumentColumns,
  normalizeVisibleDocumentColumns,
  parseStoredDocumentColumns,
  serializeDocumentColumns,
  setDocumentColumnVisibility,
} from './columns';

/** Todas las columnas configurables, en el orden de la tabla. */
const ALL_COLUMNS = DOCUMENT_COLUMNS.map((column) => column.id);

describe('columnas de la tabla de documentos', () => {
  it('lista las columnas de la tabla, en su orden, sin la de acciones', () => {
    expect(DOCUMENT_COLUMNS.map((column) => column.label)).toEqual([
      'Índice',
      'Documento',
      'Creado por',
      'Participación',
      'Estado',
      'Última actividad',
      'Fecha de creación',
      'Fecha de firma',
      'Tipo de firma',
    ]);
  });

  /**
   * Historia "Actualizar la bandeja de documentos": la vista predeterminada es la del bosquejo,
   * con "Última actividad" en lugar de las fechas de creación y de firma, que siguen siendo
   * opcionales en el personalizador.
   */
  it('abre con Documento, Creado por, Estado y Última actividad', () => {
    expect(DEFAULT_VISIBLE_DOCUMENT_COLUMNS).toEqual([
      'document',
      'creator',
      'status',
      'lastActivityAt',
    ]);
    expect(isDefaultDocumentColumns(DEFAULT_VISIBLE_DOCUMENT_COLUMNS)).toBe(
      true,
    );
  });

  it('Fecha de creación y Fecha de firma siguen disponibles como opcionales', () => {
    const optional = DOCUMENT_COLUMNS.filter(
      (column) => !DEFAULT_VISIBLE_DOCUMENT_COLUMNS.includes(column.id),
    );
    expect(optional.map((column) => column.id)).toEqual(
      expect.arrayContaining(['createdAt', 'signedAt']),
    );
    expect(optional.every((column) => !column.alwaysVisible)).toBe(true);
  });

  it('guarda la preferencia bajo una clave por usuario', () => {
    expect(documentColumnsStorageKey('user-1')).not.toBe(
      documentColumnsStorageKey('user-2'),
    );
  });

  describe('normalizeVisibleDocumentColumns', () => {
    it('ordena como la tabla, descarta lo desconocido y repone "Documento"', () => {
      expect(
        normalizeVisibleDocumentColumns([
          'status',
          'index',
          'inventada',
          'status',
        ]),
      ).toEqual(['index', 'document', 'status']);
    });
  });

  describe('documentTableLayout', () => {
    it('la vista predeterminada cabe en 808px y se desplaza por debajo', () => {
      const layout = documentTableLayout(DEFAULT_VISIBLE_DOCUMENT_COLUMNS);

      expect(layout.minWidth).toBe(808);
      expect(layout.columns.map((column) => column.id)).toEqual([
        ...DEFAULT_VISIBLE_DOCUMENT_COLUMNS,
        'actions',
      ]);
    });

    it('con todas las columnas suma el ancho de cada una', () => {
      expect(documentTableLayout(ALL_COLUMNS).minWidth).toBe(1372);
    });

    it('con pocas columnas sólo reserva Documento y Acciones', () => {
      expect(documentTableLayout(['document'])).toEqual({
        columns: [
          { id: 'document', width: null },
          { id: 'actions', width: 60 },
        ],
        minWidth: 288,
      });
    });

    it('con columnas intermedias suma sólo las visibles, en el orden de la tabla', () => {
      expect(documentTableLayout(['signedAt', 'document', 'index'])).toEqual({
        columns: [
          { id: 'index', width: 48 },
          { id: 'document', width: null },
          { id: 'signedAt', width: 144 },
          { id: 'actions', width: 60 },
        ],
        minWidth: 480,
      });
    });

    it('Documento es la única columna flexible', () => {
      const flexible = documentTableLayout(ALL_COLUMNS).columns.filter((column) => column.width === null);

      expect(flexible).toEqual([{ id: 'document', width: null }]);
    });

    it('al volver a mostrar una columna recupera su posición y su ancho', () => {
      const hidden = setDocumentColumnVisibility(
        DEFAULT_VISIBLE_DOCUMENT_COLUMNS,
        'status',
        false,
      );
      const restored = setDocumentColumnVisibility(hidden, 'status', true);

      expect(documentTableLayout(hidden).minWidth).toBe(608);
      expect(documentTableLayout(restored)).toEqual(
        documentTableLayout(DEFAULT_VISIBLE_DOCUMENT_COLUMNS),
      );
    });
  });

  describe('setDocumentColumnVisibility', () => {
    it('oculta una columna y conserva el orden del resto', () => {
      expect(
        setDocumentColumnVisibility(ALL_COLUMNS, 'creator', false),
      ).toEqual([
        'index',
        'document',
        'participation',
        'status',
        'lastActivityAt',
        'createdAt',
        'signedAt',
        'signatureType',
      ]);
    });

    it('al volver a mostrarla la regresa a su posición original', () => {
      expect(
        setDocumentColumnVisibility(['document', 'signedAt'], 'status', true),
      ).toEqual(['document', 'status', 'signedAt']);
    });

    it('no deja ocultar "Documento"', () => {
      expect(
        setDocumentColumnVisibility(['document'], 'document', false),
      ).toEqual(['document']);
    });
  });

  describe('parseStoredDocumentColumns', () => {
    it('restaura una preferencia guardada en el formato vigente', () => {
      expect(
        parseStoredDocumentColumns(
          '{"version":2,"visible":["status","document"]}',
        ),
      ).toEqual(['document', 'status']);
    });

    it('lee lo que escribe serializeDocumentColumns', () => {
      const visible = setDocumentColumnVisibility(
        DEFAULT_VISIBLE_DOCUMENT_COLUMNS,
        'lastActivityAt',
        false,
      );
      expect(parseStoredDocumentColumns(serializeDocumentColumns(visible))).toEqual(
        visible,
      );
    });

    /**
     * Migración de la versión 1 (arreglo suelto, de cuando la tabla abría con todas las columnas):
     * se conserva lo que el usuario eligió —incluidas las fechas de creación y de firma— y se le
     * suma "Última actividad", que no ocultó él: no existía.
     */
    it('migra una preferencia de la versión 1 conservando lo elegido y sumando Última actividad', () => {
      expect(
        parseStoredDocumentColumns('["status","document","createdAt","signedAt"]'),
      ).toEqual(['document', 'status', 'lastActivityAt', 'createdAt', 'signedAt']);
    });

    it('migra la versión 1 con todas las columnas a todas más Última actividad', () => {
      const v1All = JSON.stringify(
        ALL_COLUMNS.filter((id) => id !== 'lastActivityAt'),
      );
      expect(parseStoredDocumentColumns(v1All)).toEqual(ALL_COLUMNS);
    });

    it('una preferencia de la versión 2 sin Última actividad la deja oculta', () => {
      expect(
        parseStoredDocumentColumns('{"version":2,"visible":["document","creator"]}'),
      ).toEqual(['document', 'creator']);
    });

    it('sin preferencia o con una ilegible devuelve null', () => {
      expect(parseStoredDocumentColumns(null)).toBeNull();
      expect(parseStoredDocumentColumns('{roto')).toBeNull();
      expect(parseStoredDocumentColumns('{"status":true}')).toBeNull();
      expect(parseStoredDocumentColumns('{"version":3,"visible":[]}')).toBeNull();
      expect(parseStoredDocumentColumns('{"version":2,"visible":"x"}')).toBeNull();
      expect(parseStoredDocumentColumns('[1,2]')).toBeNull();
    });

    it('ignora columnas que ya no existen', () => {
      expect(
        parseStoredDocumentColumns('{"version":2,"visible":["vieja","status"]}'),
      ).toEqual(['document', 'status']);
    });
  });

  it('reconoce una configuración distinta de la predeterminada', () => {
    expect(isDefaultDocumentColumns(['document'])).toBe(false);
  });
});
