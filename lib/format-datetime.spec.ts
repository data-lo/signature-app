import {
  EMPTY_DATE_PLACEHOLDER,
  formatActivityDate,
  formatEpochMillis,
  formatFullDateTime,
  formatLongDateTime,
  formatShortDate,
} from './format-datetime';

/**
 * Las fechas se construyen con el constructor de componentes locales (no con strings ISO en UTC)
 * a propósito: `formatLongDateTime` formatea en la zona del navegador, así que un literal como
 * '2026-03-15T23:55:00.000Z' daría un resultado distinto según la zona en la que corran los tests.
 */
describe('formatLongDateTime', () => {
  it('usa el formato legible del módulo de documentos: día de la semana, día, mes y hora de 12h', () => {
    expect(formatLongDateTime(new Date(2026, 2, 15, 23, 55))).toBe(
      'Domingo 15 de marzo, 11:55 PM',
    );
  });

  it('formatea el mediodía como 12 PM y la medianoche como 12 AM (y no como 0)', () => {
    expect(formatLongDateTime(new Date(2026, 2, 16, 12, 0))).toBe(
      'Lunes 16 de marzo, 12:00 PM',
    );
    expect(formatLongDateTime(new Date(2026, 2, 16, 0, 5))).toBe(
      'Lunes 16 de marzo, 12:05 AM',
    );
  });

  it('rellena los minutos a dos dígitos', () => {
    expect(formatLongDateTime(new Date(2026, 0, 2, 9, 7))).toContain('9:07 AM');
  });

  it('acepta la fecha ISO tal como llega del backend', () => {
    const iso = new Date(2026, 2, 15, 23, 55).toISOString();
    expect(formatLongDateTime(iso)).toBe('Domingo 15 de marzo, 11:55 PM');
  });

  it('devuelve el marcador vacío si no hay fecha o si no es parseable', () => {
    expect(formatLongDateTime(null)).toBe(EMPTY_DATE_PLACEHOLDER);
    expect(formatLongDateTime(undefined)).toBe(EMPTY_DATE_PLACEHOLDER);
    expect(formatLongDateTime('')).toBe(EMPTY_DATE_PLACEHOLDER);
    expect(formatLongDateTime('no-es-una-fecha')).toBe(EMPTY_DATE_PLACEHOLDER);
  });
});

/** Formato de las columnas de fecha del listado de documentos. */
describe('formatShortDate', () => {
  it('usa DD/MM/YYYY', () => {
    expect(formatShortDate(new Date(2026, 4, 10, 9, 30))).toBe('10/05/2026');
  });

  it('rellena con ceros el día y el mes de un solo dígito', () => {
    expect(formatShortDate(new Date(2026, 0, 2))).toBe('02/01/2026');
  });

  it('acepta la fecha ISO tal como llega del backend', () => {
    const iso = new Date(2026, 2, 15, 23, 55).toISOString();

    expect(formatShortDate(iso)).toBe('15/03/2026');
  });

  it('devuelve el marcador vacío si no hay fecha o no es parseable', () => {
    expect(formatShortDate(null)).toBe(EMPTY_DATE_PLACEHOLDER);
    expect(formatShortDate(undefined)).toBe(EMPTY_DATE_PLACEHOLDER);
    expect(formatShortDate('')).toBe(EMPTY_DATE_PLACEHOLDER);
    expect(formatShortDate('no-es-una-fecha')).toBe(EMPTY_DATE_PLACEHOLDER);
  });

  /** El listado lo usa para decir "No disponible" en la columna "Fecha de firma". */
  it('permite sustituir ese marcador por el texto que pida quien la llama', () => {
    expect(formatShortDate(null, 'No disponible')).toBe('No disponible');
    expect(formatShortDate('no-es-una-fecha', 'No disponible')).toBe(
      'No disponible',
    );
    expect(formatShortDate(new Date(2026, 4, 10), 'No disponible')).toBe(
      '10/05/2026',
    );
  });
});

/**
 * Es el formato de la fecha de firma en hojas y constancias. A diferencia de sus vecinas, esta
 * función NO depende de la zona horaria de quien la ejecuta —de eso se trata—, así que aquí sí se
 * usan literales ISO en UTC: el resultado tiene que ser idéntico corra donde corra.
 */
describe('formatEpochMillis', () => {
  it('devuelve la marca Unix en milisegundos, sólo dígitos', () => {
    expect(formatEpochMillis('2026-09-07T14:35:22.000Z')).toBe('1788791722000');
    expect(formatEpochMillis('2026-09-07T14:35:22.000Z')).toMatch(/^\d+$/);
  });

  it('acepta lo mismo un Date que la cadena ISO del backend', () => {
    const iso = '2026-01-15T10:30:00.000Z';

    expect(formatEpochMillis(new Date(iso))).toBe(formatEpochMillis(iso));
  });

  /**
   * La clave de todo el cambio: el mismo instante da el mismo número aunque se escriba con otro
   * desfase. Con una fecha legible, estos dos literales se imprimían distinto y la pantalla no
   * coincidía con el PDF.
   */
  it('da el mismo número para el mismo instante escrito en otro huso', () => {
    expect(formatEpochMillis('2026-09-07T14:35:22.000Z')).toBe(
      formatEpochMillis('2026-09-07T08:35:22.000-06:00'),
    );
  });

  /**
   * `null` y no el guion de `EMPTY_DATE_PLACEHOLDER`: quien lo consume oculta el renglón entero,
   * y "Fecha de firma: —" en una constancia afirma que el dato se conoce y está vacío.
   */
  it('devuelve null cuando no hay fecha o no es parseable', () => {
    expect(formatEpochMillis(null)).toBeNull();
    expect(formatEpochMillis(undefined)).toBeNull();
    expect(formatEpochMillis('')).toBeNull();
    expect(formatEpochMillis('no es una fecha')).toBeNull();
    expect(EMPTY_DATE_PLACEHOLDER).not.toBeNull();
  });
});

describe('formatFullDateTime', () => {
  it('devuelve día de la semana, día, mes y hora de 24 horas, en mayúsculas', () => {
    expect(formatFullDateTime(new Date(2026, 10, 23, 16, 0))).toBe(
      'LUNES 23 DE NOVIEMBRE 16:00',
    );
  });

  it('rellena con cero horas y minutos de un dígito, sin rellenar el día', () => {
    expect(formatFullDateTime(new Date(2026, 0, 2, 8, 5))).toBe(
      'VIERNES 2 DE ENERO 08:05',
    );
  });

  it('la medianoche es 00:00 y no 24:00', () => {
    expect(formatFullDateTime(new Date(2026, 2, 15, 0, 0))).toBe(
      'DOMINGO 15 DE MARZO 00:00',
    );
  });

  it('acepta un string ISO', () => {
    expect(formatFullDateTime(new Date(2026, 4, 10, 9, 30).toISOString())).toBe(
      'DOMINGO 10 DE MAYO 09:30',
    );
  });

  /** Aquí sí se usan literales UTC: con la zona explícita, el resultado no depende del entorno. */
  it('resuelve la fecha en la zona horaria indicada', () => {
    const instant = '2026-11-21T04:30:00.000Z';

    expect(formatFullDateTime(instant, 'America/Mexico_City')).toBe(
      'VIERNES 20 DE NOVIEMBRE 22:30',
    );
    expect(formatFullDateTime(instant, 'UTC')).toBe(
      'SÁBADO 21 DE NOVIEMBRE 04:30',
    );
  });

  it.each([null, undefined, '', 'no-es-fecha'])(
    'devuelve null sin fecha válida (%p)',
    (value) => {
      expect(formatFullDateTime(value)).toBeNull();
    },
  );

  it('lanza RangeError con una zona horaria inválida', () => {
    expect(() =>
      formatFullDateTime(new Date(2026, 0, 1), 'Zona/Inexistente'),
    ).toThrow(RangeError);
  });
});

describe('formatActivityDate', () => {
  /** Mediodía del 7 de diciembre de 2026, hora local. */
  const now = new Date(2026, 11, 7, 12, 0);

  it('hoy muestra "Hoy" y la hora de 24 horas', () => {
    expect(formatActivityDate(new Date(2026, 11, 7, 10, 42), now)).toBe(
      'Hoy, 10:42',
    );
    expect(formatActivityDate(new Date(2026, 11, 7, 0, 5), now)).toBe(
      'Hoy, 00:05',
    );
  });

  it('ayer muestra "Ayer" y la hora', () => {
    expect(formatActivityDate(new Date(2026, 11, 6, 18, 5), now)).toBe(
      'Ayer, 18:05',
    );
  });

  it('"Ayer" cruza el cambio de mes y de año', () => {
    expect(
      formatActivityDate(new Date(2026, 11, 31, 9, 0), new Date(2027, 0, 1, 8)),
    ).toBe('Ayer, 09:00');
  });

  it('antes de ayer muestra el día con el mes abreviado', () => {
    expect(formatActivityDate(new Date(2026, 11, 3, 9, 0), now)).toBe(
      '03 dic 2026',
    );
    expect(formatActivityDate(new Date(2026, 10, 27, 9, 0), now)).toBe(
      '27 nov 2026',
    );
  });

  it('una fecha futura (desfase de reloj) se muestra absoluta', () => {
    expect(formatActivityDate(new Date(2026, 11, 9, 9, 0), now)).toBe(
      '09 dic 2026',
    );
  });

  it('sin fecha o con una ilegible muestra el guion', () => {
    expect(formatActivityDate(null, now)).toBe(EMPTY_DATE_PLACEHOLDER);
    expect(formatActivityDate(undefined, now)).toBe(EMPTY_DATE_PLACEHOLDER);
    expect(formatActivityDate('no-es-fecha', now)).toBe(EMPTY_DATE_PLACEHOLDER);
    expect(EMPTY_DATE_PLACEHOLDER).toBe('—');
  });
});
