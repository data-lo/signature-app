import type { AppLocale } from '@/i18n/config';

/**
 * Formato de fecha legible y contextual del módulo de documentos: “Lunes 15 de marzo, 11:55 PM”.
 *
 * Se compone a mano en vez de con `Intl.DateTimeFormat('es-MX')` porque el resultado de Intl varía
 * entre runtimes (Node del servidor de build, navegador, jsdom en los tests) y para es-MX devuelve
 * “lunes, 15 de marzo, 11:55 p.m.”: día de la semana en minúscula y meridiano con puntos. La tabla
 * de documentos necesita exactamente el formato de arriba en las tres secciones, así que aquí no
 * se delega esa decisión al ICU del entorno.
 *
 * Cada función recibe el idioma de la interfaz como último parámetro (español por omisión). Los
 * nombres de días y meses de cada idioma viven aquí, y no en `messages/`, porque son tablas de
 * formato y no textos de pantalla: agregar un idioma exige agregar sus tablas en este módulo (ver
 * `docs/i18n.md`).
 */

const WEEKDAYS = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

const WEEKDAYS_EN = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** Marcador que se muestra cuando no hay fecha o la que llegó no es parseable. */
export const EMPTY_DATE_PLACEHOLDER = '—';

/**
 * Fecha y hora legibles para pantallas de detalle y evidencia.
 *
 * @param isoDate fecha ISO tal como la devuelve el backend (`createdAt`).
 * @param locale - Idioma de la interfaz.
 * @returns p. ej. `"Lunes 15 de marzo, 11:55 PM"` o `"Monday, March 15, 11:55 PM"`, en la zona
 *   horaria del navegador.
 *
 * @throws Nada: una fecha inválida devuelve el marcador vacío.
 *
 * @example
 * ```ts
 * formatLongDateTime('2026-03-16T05:55:00.000Z', 'en'); // 'Monday, March 15, 11:55 PM' (en CDMX)
 * ```
 */
export function formatLongDateTime(
  isoDate: string | Date | null | undefined,
  locale: AppLocale = 'es',
): string {
  if (!isoDate) return EMPTY_DATE_PLACEHOLDER;

  const date = isoDate instanceof Date ? isoDate : new Date(isoDate);
  if (Number.isNaN(date.getTime())) return EMPTY_DATE_PLACEHOLDER;

  const meridiem = date.getHours() >= 12 ? 'PM' : 'AM';
  // 0h → 12 AM y 12h → 12 PM: el resto del rango de 12 horas sale del módulo directo.
  const hours = date.getHours() % 12 || 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');

  if (locale === 'en') {
    return `${WEEKDAYS_EN[date.getDay()]}, ${MONTHS_EN[date.getMonth()]} ${date.getDate()}, ${hours}:${minutes} ${meridiem}`;
  }

  const weekday = WEEKDAYS[date.getDay()];
  const month = MONTHS[date.getMonth()];
  return `${weekday} ${date.getDate()} de ${month}, ${hours}:${minutes} ${meridiem}`;
}

/**
 * Marca de tiempo Unix en MILISEGUNDOS, sólo dígitos (`1788791722000`).
 *
 * Es el formato con el que las hojas y constancias de firma muestran la fecha de firma. **No es
 * una preferencia estética: es lo que permite que la pantalla y el PDF digan lo mismo.** Una
 * fecha legible se rinde en la zona horaria de quien la mira, así que la misma firma se leía
 * "15 de enero, 4:30 AM" en la vista pública y con otra hora en la hoja anexada al documento
 * —que se generó en la zona del servidor—. El número es el instante, sin ninguna zona encima.
 *
 * Espejo de `formatSheetTimestamp` en signature-server, y con la misma unidad a propósito: los
 * dos parten del mismo `signedAt`, así que imprimen exactamente el mismo número sin que nadie
 * tenga que convertir.
 *
 * Devuelve `null` —y no el guion de `EMPTY_DATE_PLACEHOLDER`— cuando la fecha falta o no es
 * parseable, porque quien lo consume oculta el renglón entero en ese caso: en una constancia, un
 * renglón "Fecha de firma: —" afirma que se conoce el dato y está vacío, cuando lo cierto es que
 * no hay nada que acreditar.
 *
 * @param isoDate fecha ISO tal como la devuelve el backend (`signedAt`).
 */
export function formatEpochMillis(
  isoDate: string | Date | null | undefined,
): string | null {
  if (!isoDate) return null;

  const date = isoDate instanceof Date ? isoDate : new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;

  return String(date.getTime());
}

/**
 * Formato corto `DD/MM/YYYY` con el que las tablas de documentos muestran las fechas de creación
 * y de firma: en un listado se comparan fechas de un vistazo, y para eso el formato numérico
 * alineado pesa más que la frase legible de `formatLongDateTime` (que sigue siendo la de las
 * pantallas de detalle y evidencia, donde cada fecha se lee sola).
 *
 * Se compone a mano por la misma razón que el otro: el resultado de `Intl` varía entre runtimes.
 *
 * En inglés el orden es el estadounidense, `MM/DD/YYYY`.
 *
 * @param isoDate fecha ISO tal como la devuelve el backend (`createdAt`, `signedAt`).
 * @param fallback texto para cuando no hay fecha o la que llegó no es parseable.
 * @param locale - Idioma de la interfaz.
 * @returns p. ej. `"10/05/2026"` (es) o `"05/10/2026"` (en), en la zona horaria del navegador.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * formatShortDate(new Date(2026, 4, 10), undefined, 'en'); // '05/10/2026'
 * ```
 */
export function formatShortDate(
  isoDate: string | Date | null | undefined,
  fallback: string = EMPTY_DATE_PLACEHOLDER,
  locale: AppLocale = 'es',
): string {
  if (!isoDate) return fallback;

  const date = isoDate instanceof Date ? isoDate : new Date(isoDate);
  if (Number.isNaN(date.getTime())) return fallback;

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');

  return locale === 'en'
    ? `${month}/${day}/${date.getFullYear()}`
    : `${day}/${month}/${date.getFullYear()}`;
}

/** Mismo orden que `Date.prototype.getDay()`, en la forma en que `Intl` los nombra en `en-US`. */
const INTL_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Fecha completa con hora de 24 horas, en mayúsculas: `"LUNES 20 DE NOVIEMBRE 16:00"`.
 *
 * Es el detalle que acompaña, en un tooltip, a la fecha compacta de `formatShortDate` en la tabla
 * de documentos. Las partes numéricas se piden a `Intl` —con `en-US` y `hourCycle: 'h23'`, cuya
 * salida sí es estable entre runtimes— sólo para poder resolverlas en una zona horaria
 * concreta; los nombres de día y mes en español se siguen componiendo a mano, por la misma razón
 * que en `formatLongDateTime`.
 *
 * Devuelve `null` —y no un marcador— cuando la fecha falta o no es parseable, para que quien lo
 * consume pueda omitir el tooltip en vez de mostrar uno vacío o con un valor inválido.
 *
 * @param isoDate - Fecha ISO tal como la devuelve el backend (`createdAt`, `signedAt`).
 * @param timeZone - Zona horaria IANA (`'America/Mexico_City'`). Sin ella se usa la del
 *   navegador, que es la del usuario: la aplicación no tiene hoy una zona configurada.
 * @param locale - Idioma de la interfaz.
 * @returns p. ej. `"LUNES 20 DE NOVIEMBRE 16:00"` o `"MONDAY, NOVEMBER 20 16:00"`, o `null` si
 *   no hay fecha válida.
 *
 * @throws {RangeError} Si `timeZone` no es una zona horaria IANA válida.
 *
 * @example
 * ```ts
 * formatFullDateTime('2026-11-20T22:00:00.000Z', 'America/Mexico_City'); // 'VIERNES 20 DE NOVIEMBRE 16:00'
 * formatFullDateTime(null); // null
 * ```
 */
export function formatFullDateTime(
  isoDate: string | Date | null | undefined,
  timeZone?: string,
  locale: AppLocale = 'es',
): string | null {
  if (!isoDate) return null;

  const date = isoDate instanceof Date ? isoDate : new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;

  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map(({ type, value }) => [type, value]),
  );

  const weekdayIndex = INTL_WEEKDAYS.indexOf(parts.weekday);
  const monthIndex = Number(parts.month) - 1;

  if (locale === 'en') {
    return `${WEEKDAYS_EN[weekdayIndex]}, ${MONTHS_EN[monthIndex]} ${parts.day} ${parts.hour}:${parts.minute}`.toUpperCase();
  }

  const weekday = WEEKDAYS[weekdayIndex];
  const month = MONTHS[monthIndex];

  return `${weekday} ${parts.day} de ${month} ${parts.hour}:${parts.minute}`.toUpperCase();
}

/** Meses abreviados en inglés, como en "Dec 03, 2026". */
const SHORT_MONTHS_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Palabras de las fechas relativas de la bandeja, por idioma. */
const RELATIVE_DAY_WORDS: Record<AppLocale, { today: string; yesterday: string }> = {
  es: { today: 'Hoy', yesterday: 'Ayer' },
  en: { today: 'Today', yesterday: 'Yesterday' },
};

/** Meses abreviados, en minúscula y sin punto, como en "03 dic 2026". */
const SHORT_MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

/**
 * Indica si dos fechas caen en el mismo día del calendario local.
 *
 * @param a - Primera fecha.
 * @param b - Segunda fecha.
 * @returns `true` si comparten año, mes y día en la zona del navegador.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * isSameLocalDay(new Date(2026, 11, 7, 1), new Date(2026, 11, 7, 23)); // true
 * ```
 */
function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Fecha de la columna "Última actividad" de la bandeja: relativa cuando es reciente y absoluta
 * cuando no.
 *
 * - Hoy: `"Hoy, 10:42"` (hora de 24 horas).
 * - Ayer: `"Ayer, 18:05"`.
 * - Antes (o una fecha futura por desfase de reloj): `"03 dic 2026"`.
 *
 * En una bandeja lo que importa de la actividad es qué tan reciente es, y "Hoy" se lee antes que
 * `07/12/2026`. Pasado ayer, la hora deja de importar y se muestra sólo el día. Se compone a mano
 * por la misma razón que el resto de este módulo: la salida de `Intl` varía entre runtimes.
 *
 * @param isoDate - Fecha ISO tal como la devuelve el backend (`lastActivityAt`).
 * @param now - Momento de referencia; por omisión, el actual. Existe para las pruebas.
 * @param fallback - Texto para cuando no hay fecha o no es parseable.
 * @param locale - Idioma de la interfaz (`"Today, 10:42"`, `"Dec 03, 2026"` en inglés).
 * @returns La fecha legible, en la zona horaria del navegador, o `fallback`.
 *
 * @throws Nada: una fecha inválida devuelve `fallback`.
 *
 * @example
 * ```ts
 * const now = new Date(2026, 11, 7, 12, 0);
 * formatActivityDate(new Date(2026, 11, 7, 10, 42), now); // 'Hoy, 10:42'
 * formatActivityDate(new Date(2026, 11, 6, 18, 5), now); // 'Ayer, 18:05'
 * formatActivityDate(new Date(2026, 11, 3, 9, 0), now); // '03 dic 2026'
 * formatActivityDate(null, now); // '—'
 * ```
 */
export function formatActivityDate(
  isoDate: string | Date | null | undefined,
  now: Date = new Date(),
  fallback: string = EMPTY_DATE_PLACEHOLDER,
  locale: AppLocale = 'es',
): string {
  if (!isoDate) return fallback;

  const date = isoDate instanceof Date ? isoDate : new Date(isoDate);
  if (Number.isNaN(date.getTime())) return fallback;

  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const words = RELATIVE_DAY_WORDS[locale];
  if (isSameLocalDay(date, now)) return `${words.today}, ${time}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameLocalDay(date, yesterday)) return `${words.yesterday}, ${time}`;

  const day = String(date.getDate()).padStart(2, '0');
  if (locale === 'en') {
    return `${SHORT_MONTHS_EN[date.getMonth()]} ${day}, ${date.getFullYear()}`;
  }
  return `${day} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}
