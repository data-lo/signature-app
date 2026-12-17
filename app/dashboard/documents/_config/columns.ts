import type { MessageKey } from '@/lib/i18n/global-translator';

/**
 * Columnas configurables de la tabla de documentos (historia "Personalizador de columnas en la
 * tabla de Documentos").
 *
 * Cada usuario decide qué columnas ver. La preferencia es sólo de frontend: vive en
 * `localStorage`, por usuario y con versión de formato (ver `parseStoredDocumentColumns`), y
 * nunca cambia lo que se pide al backend. Ocultar una columna no
 * la reordena: las visibles siempre se pintan en el orden de `DOCUMENT_COLUMNS`, así que al
 * volver a marcarla regresa a su lugar.
 *
 * La columna de acciones (menú de tres puntos) no está aquí a propósito: no es configurable y se
 * pinta siempre.
 */

/** Identificador estable de cada columna configurable; es lo que se guarda en `localStorage`. */
export type DocumentColumnId =
  | 'index'
  | 'document'
  | 'creator'
  | 'participation'
  | 'status'
  | 'lastActivityAt'
  | 'createdAt'
  | 'signedAt';

export interface DocumentColumnDefinition {
  id: DocumentColumnId;
  /** Nombre de la columna en el menú "Personalizar columnas". */
  label: MessageKey;
  /**
   * La columna no se puede ocultar. Es la información principal de la fila: sin ella la tabla
   * quedaría sin contexto (fechas y estatus sin saber de qué documento son).
   */
  alwaysVisible?: boolean;
  /** Ancho mínimo de la columna en píxeles. */
  width: number;
}

/** Columnas de la tabla, en el orden en que se pintan. */
export const DOCUMENT_COLUMNS: readonly DocumentColumnDefinition[] = [
  // El encabezado de la tabla dice "#"; en el menú se nombra para que se entienda qué es.
  { id: 'index', label: 'documents.columns.index', width: 48 },
  {
    id: 'document',
    label: 'documents.columns.document',
    alwaysVisible: true,
    width: 360,
  },
  { id: 'creator', label: 'documents.columns.creator', width: 168 },
  { id: 'participation', label: 'documents.columns.participation', width: 144 },
  { id: 'status', label: 'documents.columns.status', width: 380 },
  { id: 'lastActivityAt', label: 'documents.columns.lastActivityAt', width: 152 },
  { id: 'createdAt', label: 'documents.columns.createdAt', width: 144 },
  { id: 'signedAt', label: 'documents.columns.signedAt', width: 144 },
];

/** Ancho fijo de la columna de acciones, que no es configurable y se pinta siempre. */
export const DOCUMENT_ACTIONS_COLUMN_WIDTH = 88;

/** Ancho fijo, calculado o flexible de una columna del `colgroup`. */
export interface DocumentTableLayoutColumn {
  id: DocumentColumnId | 'actions';
  width: number | string | null;
}

/** Distribución de la tabla para una configuración de columnas visibles. */
export interface DocumentTableLayout {
  /** Columnas pintadas, en orden, con la de acciones al final. */
  columns: DocumentTableLayoutColumn[];
  /** Ancho debajo del cual la tabla deja de encogerse y aparece el scroll horizontal. */
  minWidth: number;
}

/**
 * Configuración con la que abre la tabla si el usuario no guardó otra: la de la bandeja
 * (Documento, Creado por, Estado, Última actividad y Fecha de firma).
 *
 * "Fecha de creación", "#" y "Participación" siguen en el personalizador. El tipo de firma
 * se muestra debajo del nombre del documento.
 */
export const DEFAULT_VISIBLE_DOCUMENT_COLUMNS: readonly DocumentColumnId[] = [
  'document',
  'creator',
  'status',
  'lastActivityAt',
  'signedAt',
];

const DOCUMENT_COLUMN_IDS = new Set<string>(
  DOCUMENT_COLUMNS.map((column) => column.id),
);

/**
 * Versión del formato guardado en `localStorage`.
 *
 * - **1** (sin marca): un arreglo JSON con las columnas visibles.
 * - **2**: `{ "version": 2, "visible": [...] }`. Nace con "Última actividad"; ver
 *   `parseStoredDocumentColumns` para la migración desde la 1.
 */
const DOCUMENT_COLUMNS_STORAGE_VERSION = 2;

/**
 * Columnas que no existían cuando se guardó una preferencia de la versión 1 y forman parte de la
 * vista predeterminada. Al migrar se suman a lo que el usuario eligió: no las ocultó él, sólo no
 * existían, y dejarlas fuera le escondería justo lo nuevo.
 */
const COLUMNS_ADDED_AFTER_V1: readonly DocumentColumnId[] = ['lastActivityAt'];

/** Prefijo de la clave de `localStorage`; la clave completa lleva el id del usuario. */
const DOCUMENT_COLUMNS_STORAGE_PREFIX = 'documents-table-columns';

/**
 * Clave de `localStorage` con la preferencia de columnas de un usuario.
 *
 * Va por usuario y no por navegador: en un equipo compartido cada persona conserva su propia
 * configuración.
 *
 * @param userId - Id del usuario en sesión.
 * @returns La clave bajo la que se guarda su preferencia.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * documentColumnsStorageKey('user-1'); // 'documents-table-columns:user-1'
 * ```
 */
export function documentColumnsStorageKey(userId: string): string {
  return `${DOCUMENT_COLUMNS_STORAGE_PREFIX}:${userId}`;
}

/**
 * Normaliza una lista de columnas visibles: descarta ids desconocidos y repetidos, agrega las
 * que no se pueden ocultar y la devuelve en el orden de la tabla.
 *
 * @param columnIds - Columnas que se quieren visibles, en cualquier orden.
 * @returns Las columnas visibles en el orden de `DOCUMENT_COLUMNS`.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * normalizeVisibleDocumentColumns(['status', 'index', 'inventada']);
 * // ['index', 'document', 'status']
 * ```
 */
export function normalizeVisibleDocumentColumns(
  columnIds: readonly string[],
): DocumentColumnId[] {
  const requested = new Set(columnIds);
  return DOCUMENT_COLUMNS.filter(
    (column) => column.alwaysVisible || requested.has(column.id),
  ).map((column) => column.id);
}

/**
 * Calcula el `colgroup` y el ancho mínimo de la tabla para las columnas visibles.
 *
 * Documento, índice y acciones conservan su ancho. El espacio que excede el mínimo se reparte
 * por igual entre las demás columnas; si no hay ninguna, lo absorbe la columna de acciones.
 *
 * @param visibleColumns - Columnas visibles, en cualquier orden.
 * @returns Las columnas a pintar, con la de acciones al final, y el ancho mínimo de la tabla.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * documentTableLayout(['document']);
 * // { columns: [{ id: 'document', width: 360 }, { id: 'actions', width: null }], minWidth: 448 }
 * ```
 */
export function documentTableLayout(
  visibleColumns: readonly DocumentColumnId[],
): DocumentTableLayout {
  const shown = new Set(normalizeVisibleDocumentColumns(visibleColumns));
  const definitions = DOCUMENT_COLUMNS.filter((column) => shown.has(column.id));
  const minWidth = definitions.reduce(
    (total, column) => total + column.width,
    DOCUMENT_ACTIONS_COLUMN_WIDTH,
  );
  const expandable = definitions.filter((column) => column.id !== 'document' && column.id !== 'index');
  const share = expandable.length ? 1 / expandable.length : 0;

  return {
    columns: [
      ...definitions.map((column) => ({
        id: column.id,
        width: expandable.includes(column)
          ? `calc(${Number((share * 100).toFixed(6))}% ${column.width - minWidth * share < 0 ? '-' : '+'} ${Number(Math.abs(column.width - minWidth * share).toFixed(6))}px)`
          : column.width,
      })),
      { id: 'actions' as const, width: expandable.length ? DOCUMENT_ACTIONS_COLUMN_WIDTH : null },
    ],
    minWidth,
  };
}

/**
 * Muestra u oculta una columna y devuelve la configuración resultante.
 *
 * Las columnas que no se pueden ocultar quedan visibles aunque se pida lo contrario, y el
 * resultado conserva el orden de la tabla: una columna que se vuelve a mostrar recupera su
 * posición original.
 *
 * @param visibleColumns - Columnas visibles antes del cambio.
 * @param columnId - Columna que se marca o desmarca.
 * @param visible - `true` para mostrarla, `false` para ocultarla.
 * @returns Las columnas visibles después del cambio.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * setDocumentColumnVisibility(['index', 'document', 'status'], 'status', false);
 * // ['index', 'document']
 * setDocumentColumnVisibility(['document'], 'document', false); // ['document']
 * ```
 */
export function setDocumentColumnVisibility(
  visibleColumns: readonly DocumentColumnId[],
  columnId: DocumentColumnId,
  visible: boolean,
): DocumentColumnId[] {
  const next = visible
    ? [...visibleColumns, columnId]
    : visibleColumns.filter((id) => id !== columnId);
  return normalizeVisibleDocumentColumns(next);
}

/**
 * Lee la preferencia guardada en `localStorage`, migrándola si es de una versión anterior.
 *
 * - **Versión 2** (`{ version: 2, visible }`): se respeta tal cual, normalizada.
 * - **Versión 1** (un arreglo suelto): se conserva lo que el usuario eligió y se le suma
 *   "Última actividad" (ver `COLUMNS_ADDED_AFTER_V1`). Las columnas que tenía visibles —incluidas
 *   "Fecha de creación" y "Fecha de firma"— siguen visibles.
 *
 * Tolera lo que pueda haber quedado ahí: columnas que ya no existen, un valor editado a mano o
 * JSON roto. Lo ilegible cuenta como "sin preferencia" y la tabla abre con la configuración
 * predeterminada.
 *
 * @param raw - Valor crudo de `localStorage`; `null` si no hay nada guardado.
 * @returns Las columnas visibles guardadas, o `null` si no hay una preferencia válida.
 *
 * @throws Nada: un valor inválido devuelve `null`.
 *
 * @example
 * ```ts
 * parseStoredDocumentColumns('{"version":2,"visible":["status"]}'); // ['document', 'status']
 * parseStoredDocumentColumns('["status","index"]'); // ['index', 'document', 'status', 'lastActivityAt']
 * parseStoredDocumentColumns('{roto'); // null
 * parseStoredDocumentColumns(null); // null
 * ```
 */
export function parseStoredDocumentColumns(
  raw: string | null,
): DocumentColumnId[] | null {
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  const isStringList = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every((id) => typeof id === 'string');
  const knownIds = (ids: string[]) =>
    ids.filter((id) => DOCUMENT_COLUMN_IDS.has(id));

  if (isStringList(parsed)) {
    return normalizeVisibleDocumentColumns([
      ...knownIds(parsed),
      ...COLUMNS_ADDED_AFTER_V1,
    ]);
  }

  if (
    typeof parsed === 'object' &&
    parsed !== null &&
    (parsed as { version?: unknown }).version ===
      DOCUMENT_COLUMNS_STORAGE_VERSION &&
    isStringList((parsed as { visible?: unknown }).visible)
  ) {
    return normalizeVisibleDocumentColumns(
      knownIds((parsed as { visible: string[] }).visible),
    );
  }

  return null;
}

/**
 * Serializa las columnas visibles en el formato vigente de `localStorage` (versión 2).
 *
 * @param visibleColumns - Columnas visibles.
 * @returns El JSON a guardar.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * serializeDocumentColumns(['document', 'status']);
 * // '{"version":2,"visible":["document","status"]}'
 * ```
 */
export function serializeDocumentColumns(
  visibleColumns: readonly DocumentColumnId[],
): string {
  return JSON.stringify({
    version: DOCUMENT_COLUMNS_STORAGE_VERSION,
    visible: normalizeVisibleDocumentColumns(visibleColumns),
  });
}

/**
 * Indica si una configuración es la predeterminada (`DEFAULT_VISIBLE_DOCUMENT_COLUMNS`).
 *
 * @param visibleColumns - Columnas visibles.
 * @returns `true` si coincide con `DEFAULT_VISIBLE_DOCUMENT_COLUMNS`.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * isDefaultDocumentColumns(DEFAULT_VISIBLE_DOCUMENT_COLUMNS); // true
 * isDefaultDocumentColumns(['document']); // false
 * ```
 */
export function isDefaultDocumentColumns(
  visibleColumns: readonly DocumentColumnId[],
): boolean {
  const normalized = normalizeVisibleDocumentColumns(visibleColumns);
  return (
    normalized.length === DEFAULT_VISIBLE_DOCUMENT_COLUMNS.length &&
    normalized.every(
      (id, index) => id === DEFAULT_VISIBLE_DOCUMENT_COLUMNS[index],
    )
  );
}
