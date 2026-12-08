import {
  buildDocumentsSortParams,
  DEFAULT_DOCUMENTS_SORT,
  documentsAriaSort,
  nextDocumentsSort,
} from './sorting';

describe('orden de la bandeja (servidor)', () => {
  it('abre sin orden elegido: manda el del backend', () => {
    expect(DEFAULT_DOCUMENTS_SORT).toBeNull();
    expect(buildDocumentsSortParams(DEFAULT_DOCUMENTS_SORT)).toEqual({});
  });

  describe('nextDocumentsSort', () => {
    it('el nombre arranca de A a Z', () => {
      expect(nextDocumentsSort(null, 'fileName')).toEqual({
        field: 'fileName',
        direction: 'asc',
      });
    });

    it('la actividad arranca por la más reciente', () => {
      expect(nextDocumentsSort(null, 'lastActivityAt')).toEqual({
        field: 'lastActivityAt',
        direction: 'desc',
      });
    });

    it('pulsar la misma columna invierte la dirección y no vuelve a "sin orden"', () => {
      const asc = nextDocumentsSort(null, 'fileName');
      const desc = nextDocumentsSort(asc, 'fileName');
      expect(desc).toEqual({ field: 'fileName', direction: 'desc' });
      expect(nextDocumentsSort(desc, 'fileName')).toEqual(asc);
    });

    it('pasar a otra columna arranca con la dirección natural de ésa', () => {
      expect(
        nextDocumentsSort({ field: 'fileName', direction: 'asc' }, 'lastActivityAt'),
      ).toEqual({ field: 'lastActivityAt', direction: 'desc' });
    });
  });

  it('aria-sort sólo marca la columna ordenada', () => {
    const sort = { field: 'lastActivityAt', direction: 'desc' } as const;
    expect(documentsAriaSort(sort, 'lastActivityAt')).toBe('descending');
    expect(documentsAriaSort(sort, 'fileName')).toBe('none');
    expect(documentsAriaSort(null, 'fileName')).toBe('none');
    expect(
      documentsAriaSort({ field: 'fileName', direction: 'asc' }, 'fileName'),
    ).toBe('ascending');
  });

  /**
   * El orden viaja al endpoint para aplicarse al conjunto completo, antes de paginar (no sólo a
   * la página visible), con los valores que valida el DTO.
   */
  it('traduce el orden a sortBy/sortDirection del endpoint', () => {
    expect(
      buildDocumentsSortParams({ field: 'lastActivityAt', direction: 'desc' }),
    ).toEqual({ sortBy: 'lastActivityAt', sortDirection: 'DESC' });
    expect(
      buildDocumentsSortParams({ field: 'fileName', direction: 'asc' }),
    ).toEqual({ sortBy: 'fileName', sortDirection: 'ASC' });
  });
});
