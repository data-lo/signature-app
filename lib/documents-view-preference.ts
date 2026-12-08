import { DocumentView } from '@/lib/enums/document';

/**
 * Preferencia de vista de la bandeja de Documentos (historia "Recordar la vista seleccionada en
 * Documentos").
 *
 * Se guarda SÓLO la pestaña elegida, por cuenta activa, en `localStorage`:
 *
 * ```
 * documents-view:{accountId} → {"filter":"completed"}
 * ```
 *
 * Nunca la búsqueda, los filtros del panel ni los documentos. Vive mientras dura la sesión: se
 * borra al iniciar y al cerrar sesión (ver `clearDocumentsViewPreferences`), así que cada sesión
 * empieza en "Todos".
 */

/** Prefijo de la clave; la clave completa lleva el id de la cuenta activa. */
export const DOCUMENTS_VIEW_STORAGE_PREFIX = 'documents-view:';

/**
 * Vistas que se pueden recordar: las pestañas de la bandeja. `CreatedByMe` queda fuera: es un
 * filtro, no una pestaña.
 */
export const PERSISTABLE_DOCUMENT_VIEWS: readonly DocumentView[] = [
  DocumentView.All,
  DocumentView.RequiresMySignature,
  DocumentView.Pending,
  DocumentView.Completed,
];

/**
 * Indica si un valor es una pestaña de la bandeja.
 *
 * @param value - Valor a comprobar (de la URL o de `localStorage`).
 * @returns `true` si es una de `PERSISTABLE_DOCUMENT_VIEWS`.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * isPersistableDocumentView('completed'); // true
 * isPersistableDocumentView('created_by_me'); // false
 * ```
 */
export function isPersistableDocumentView(
  value: unknown,
): value is DocumentView {
  return (
    typeof value === 'string' &&
    (PERSISTABLE_DOCUMENT_VIEWS as readonly string[]).includes(value)
  );
}

/**
 * Clave de `localStorage` con la vista de una cuenta.
 *
 * @param accountId - Id de la cuenta activa.
 * @returns `documents-view:{accountId}`.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * documentsViewStorageKey('acc-1'); // 'documents-view:acc-1'
 * ```
 */
export function documentsViewStorageKey(accountId: string): string {
  return `${DOCUMENTS_VIEW_STORAGE_PREFIX}${accountId}`;
}

/**
 * Lee la vista guardada para una cuenta.
 *
 * Tolera lo que haya quedado ahí: JSON roto, otra forma o una vista que ya no existe cuentan como
 * "sin preferencia".
 *
 * @param accountId - Id de la cuenta activa.
 * @returns La vista guardada, o `null` si no hay una válida o no hay almacenamiento.
 *
 * @throws Nada: un `localStorage` inaccesible cuenta como vacío.
 *
 * @example
 * ```ts
 * readDocumentsViewPreference('acc-1'); // 'completed' | null
 * ```
 */
export function readDocumentsViewPreference(
  accountId: string,
): DocumentView | null {
  try {
    const raw = window.localStorage.getItem(documentsViewStorageKey(accountId));
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    const filter =
      typeof parsed === 'object' && parsed !== null
        ? (parsed as { filter?: unknown }).filter
        : undefined;
    return isPersistableDocumentView(filter) ? filter : null;
  } catch {
    return null;
  }
}

/**
 * Guarda la vista elegida para una cuenta.
 *
 * @param accountId - Id de la cuenta activa.
 * @param view - Pestaña elegida; si no es una pestaña de la bandeja, no se guarda nada.
 * @returns Nada.
 *
 * @throws Nada: sin almacenamiento (modo privado, cuota llena) la vista simplemente no se recuerda.
 *
 * @example
 * ```ts
 * writeDocumentsViewPreference('acc-1', DocumentView.Completed);
 * // localStorage['documents-view:acc-1'] === '{"filter":"completed"}'
 * ```
 */
export function writeDocumentsViewPreference(
  accountId: string,
  view: DocumentView,
): void {
  if (!isPersistableDocumentView(view)) return;
  try {
    window.localStorage.setItem(
      documentsViewStorageKey(accountId),
      JSON.stringify({ filter: view }),
    );
  } catch {
    // Sin almacenamiento la bandeja sigue funcionando; sólo no recuerda la pestaña.
  }
}

/**
 * Borra las vistas guardadas de TODAS las cuentas. Se llama al cerrar sesión y al iniciarla.
 *
 * Al iniciarla también, porque una sesión puede terminar sin pasar por "Cerrar sesión" (vence el
 * token, se cierra el navegador): sin esta segunda limpieza, el siguiente inicio heredaría la
 * pestaña de la sesión anterior en vez de abrir en "Todos".
 *
 * @returns Nada.
 *
 * @throws Nada: un `localStorage` inaccesible se ignora.
 *
 * @example
 * ```ts
 * clearDocumentsViewPreferences();
 * ```
 */
export function clearDocumentsViewPreferences(): void {
  if (typeof window === 'undefined') return;
  try {
    const storage = window.localStorage;
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(DOCUMENTS_VIEW_STORAGE_PREFIX)) keys.push(key);
    }
    keys.forEach((key) => storage.removeItem(key));
  } catch {
    // Nada que limpiar si no hay almacenamiento.
  }
}
