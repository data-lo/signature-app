import { translate, type MessageKey, type Translate } from '@/lib/i18n/global-translator';
import { DocumentStatus, DocumentView } from '@/lib/enums/document';
import { DOCUMENT_PERIOD_LABELS, findDocumentPeriod, type DocumentPeriod } from './periods';

/**
 * Estado de los filtros del listado unificado, y su traducción a los parámetros del endpoint.
 *
 * Vive aparte del panel que los edita porque ya no es cosa de un componente: lo leen la barra de
 * búsqueda, los chips, la consulta y la caché. Cuando el módulo estaba partido en tres pantallas,
 * cada una decidía sus parámetros al vuelo (`participantEmail` aquí, `email` allá) y por eso el
 * mismo documento se buscaba distinto según dónde estuvieras.
 */
export interface DocumentsFilters {
  /**
   * La pestaña de la bandeja (ver `DOCUMENT_INBOX_TABS`). Nunca está vacío: `All` es el valor de
   * "sin recorte". Las pestañas sólo ofrecen `All`, `RequiresMySignature`, `Pending` y
   * `Completed`; `CreatedByMe` nunca llega aquí (ver `createdByMe`).
   */
  view: DocumentView;
  /** Búsqueda libre por nombre del documento o participante. Vive en la barra, no en el panel. */
  search: string;
  /** Vacío significa "cualquier estado"; el backend ignora la lista vacía. */
  statuses: DocumentStatus[];
  /**
   * Filtro "Archivados": en `true`, la lista trae SÓLO lo que el usuario archivó; en `false` —el
   * valor por omisión—, lo deja fuera, como siempre.
   *
   * Es un filtro aparte y no un estado ni una vista: archivar es una preferencia personal, no un
   * estatus del documento, y como `view` es excluyente, meterlo ahí impediría pedir "archivados
   * que creé yo". Así se combina con todo lo demás.
   */
  archived: boolean;
  /**
   * Filtro "Creados por mí": sólo lo que el usuario mandó a firmar.
   *
   * Antes era una vista más (`view=created_by_me`), excluyente con las demás. Con las pestañas
   * ocupando `view`, seguir siéndolo impediría pedir "en proceso que creé yo"; como filtro aparte
   * se combina con cualquier pestaña, la búsqueda y el resto de los filtros.
   */
  createdByMe: boolean;
  participant: string;
  createdFrom: string;
  createdTo: string;
  createdPeriod?: DocumentPeriod;
  signedFrom: string;
  signedTo: string;
}

/**
 * Con qué filtros abre la pantalla: TODO lo visible, sin ningún recorte.
 *
 * `view` en `All` y `statuses` vacío: la lista inicial trae los documentos de todos los estados
 * que la cuenta activa puede ver, sin que el usuario tenga que tocar nada. Antes abría en
 * "Requieren mi firma o revisión", heredando la decisión del sidebar de mandar a "Por firmar";
 * con eso, quien entraba sin firmas pendientes veía una lista vacía y creía no tener documentos.
 * Los recortes siguen a un clic en el panel de filtros.
 *
 * Todo lo que "limpia" o "quita" un filtro vuelve aquí, así que cambiar este valor cambia también
 * a dónde regresa el botón de restablecer y el chip de la vista.
 */
export const DEFAULT_DOCUMENTS_FILTERS: DocumentsFilters = {
  view: DocumentView.All,
  search: '',
  statuses: [],
  archived: false,
  createdByMe: false,
  participant: '',
  createdFrom: '',
  createdTo: '',
  signedFrom: '',
  signedTo: '',
};

export const DOCUMENT_VIEW_LABELS = {
  [DocumentView.All]: 'documents.views.all',
  [DocumentView.RequiresMySignature]: 'documents.views.requiresMySignature',
  [DocumentView.Pending]: 'documents.views.pending',
  [DocumentView.Completed]: 'documents.views.completed',
  [DocumentView.CreatedByMe]: 'documents.views.createdByMe',
} as const satisfies Record<DocumentView, MessageKey>;

/**
 * Pestañas de la bandeja, en el orden del diseño. Cada una es un `view` del endpoint, así que lo
 * que significa cada pestaña lo decide el servidor:
 *
 * - **Todos**: todo lo visible, sin recorte.
 * - **Pendientes de mi firma**: participo como firmante y mi firma sigue pendiente, con el
 *   documento esperando aprobación o firmas. No exige que sea mi turno (ni en una firma secuencial
 *   ni mientras espera al revisor). Al firmar, el documento sale de aquí y pasa a "En proceso".
 * - **En proceso**: pendientes (aprobación, firmas o cancelación) en los que participo o que creé y
 *   en los que ya no me falta firmar: ya firmé y esperan a otros, o participo sin firmar. No se
 *   solapa con "Pendientes de mi firma"; deja fuera borradores, estados finales (también lo
 *   firmado por todos) y documentos de la organización en los que no participo.
 * - **Completados**: firmados por todos.
 */
export const DOCUMENT_INBOX_TABS: readonly DocumentView[] = [
  DocumentView.All,
  DocumentView.RequiresMySignature,
  DocumentView.Pending,
  DocumentView.Completed,
];

/** Rótulo del filtro "Creados por mí", igual en el panel y en su chip. */
export const CREATED_BY_ME_FILTER_LABEL = DOCUMENT_VIEW_LABELS[DocumentView.CreatedByMe];

/** Rótulo del filtro de archivados, igual en el panel y en su chip. */
export const ARCHIVED_FILTER_LABEL = 'documents.filters.archived';

/**
 * Etiqueta de cada estado del documento: la misma en el listado (`DocumentStatusBadge`), en el
 * filtro "Estado del documento" y en el detalle. Dice la etapa del documento, no qué le toca a
 * quien lo mira, con una sola excepción en la bandeja: "Por firmar" cuando la firma que
 * falta es la del usuario (ver `resolveDocumentStatusBadge`).
 */
export const DOCUMENT_STATUS_LABELS = {
  [DocumentStatus.Created]: 'documents.status.CREATED',
  [DocumentStatus.PendingApproval]: 'documents.status.PENDING_APPROVAL',
  [DocumentStatus.PendingSignature]: 'documents.status.PENDING_SIGNATURE',
  [DocumentStatus.CertificationPending]: 'documents.status.CERTIFICATION_PENDING',
  [DocumentStatus.CertificationFailed]: 'documents.status.CERTIFICATION_FAILED',
  [DocumentStatus.Completed]: 'documents.status.COMPLETED',
  [DocumentStatus.Rejected]: 'documents.status.REJECTED',
  [DocumentStatus.Expired]: 'documents.status.EXPIRED',
  [DocumentStatus.CancellationPending]: 'documents.status.CANCELLATION_PENDING',
  [DocumentStatus.Cancelled]: 'documents.status.CANCELLED',
} as const satisfies Record<DocumentStatus, MessageKey>;

export const DOCUMENT_STATUS_OPTIONS: DocumentStatus[] = [
  DocumentStatus.Created,
  // Las dos esperas se filtran por separado: para quien administra documentos no es lo mismo uno
  // atascado esperando a su aprobador que uno que ya está circulando entre los firmantes.
  DocumentStatus.PendingApproval,
  DocumentStatus.PendingSignature,
  DocumentStatus.CertificationPending,
  DocumentStatus.CertificationFailed,
  DocumentStatus.Completed,
  DocumentStatus.Rejected,
];

/** Un filtro activo tal como se muestra —y se quita— en la fila de chips. */
export interface ActiveFilterChip {
  /** Identificador estable del chip; sirve de `key` y de destino del botón de quitar. */
  id: string;
  label: string;
  /** Los filtros que quedan al quitar este chip. */
  remove: (filters: DocumentsFilters) => DocumentsFilters;
}

function formatDateRange(from: string, to: string, t: Translate): string {
  if (from && to) return `${from} → ${to}`;
  return from
    ? t('documents.filters.rangeFrom', { date: from })
    : t('documents.filters.rangeTo', { date: to });
}

/**
 * Los filtros activos, listos para pintarse como chips.
 *
 * La pestaña (`view`) no produce chip: ya se ve seleccionada encima de la tabla, y un chip que la
 * repitiera sería un segundo control para lo mismo.
 *
 * @param filters - Filtros aplicados.
 * @returns Un chip por filtro activo, en el orden del panel.
 *
 * @throws Nada.
 *
 * @example
 * ```ts
 * activeFilterChips({ ...DEFAULT_DOCUMENTS_FILTERS, createdByMe: true }); // [{ id: 'createdByMe', … }]
 * ```
 */
export function activeFilterChips(
  filters: DocumentsFilters,
  t: Translate = translate,
): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];

  if (filters.createdByMe) {
    chips.push({
      id: 'createdByMe',
      label: t(CREATED_BY_ME_FILTER_LABEL),
      remove: (current) => ({ ...current, createdByMe: false }),
    });
  }

  if (filters.archived) {
    chips.push({
      id: 'archived',
      label: t(ARCHIVED_FILTER_LABEL),
      remove: (current) => ({ ...current, archived: false }),
    });
  }

  filters.statuses.forEach((status) => {
    chips.push({
      id: `status:${status}`,
      label: t(DOCUMENT_STATUS_LABELS[status]),
      remove: (current) => ({
        ...current,
        statuses: current.statuses.filter((item) => item !== status),
      }),
    });
  });

  if (filters.participant) {
    chips.push({
      id: 'participant',
      label: t('documents.filters.participantChip', { participant: filters.participant }),
      remove: (current) => ({ ...current, participant: '' }),
    });
  }

  if (filters.createdFrom || filters.createdTo) {
    const period = filters.createdPeriod ?? findDocumentPeriod(filters.createdFrom, filters.createdTo);
    chips.push({
      id: 'created',
      label: period ? t('documents.filters.createdPeriodChip', { period: t(DOCUMENT_PERIOD_LABELS[period]) }) : t('documents.filters.createdChip', {
        range: formatDateRange(filters.createdFrom, filters.createdTo, t),
      }),
      remove: (current) => ({ ...current, createdFrom: '', createdTo: '', createdPeriod: undefined }),
    });
  }

  if (filters.signedFrom || filters.signedTo) {
    chips.push({
      id: 'signed',
      label: t('documents.filters.signedChip', {
        range: formatDateRange(filters.signedFrom, filters.signedTo, t),
      }),
      remove: (current) => ({ ...current, signedFrom: '', signedTo: '' }),
    });
  }

  return chips;
}

/**
 * Traduce los filtros a los parámetros del endpoint unificado.
 *
 * Sólo viaja lo que está puesto: un parámetro vacío no significa lo mismo que un parámetro
 * ausente para el DTO del backend, y mandar `statuses=` haría que la validación lo rechace.
 * `statuses` va separado por comas —no como arreglo— porque así lo espera el DTO y evita
 * depender de cómo serialice arreglos el cliente HTTP.
 */
export function buildDocumentsQueryParams(
  filters: DocumentsFilters,
): Record<string, string> {
  const params: Record<string, string> = { view: filters.view };

  if (filters.search) params.search = filters.search;
  if (filters.statuses.length) params.statuses = filters.statuses.join(',');
  // Sólo viaja encendido: sin el parámetro el backend ya excluye lo archivado.
  if (filters.archived) params.archived = 'true';
  if (filters.createdByMe) params.createdByMe = 'true';
  if (filters.participant) params.participant = filters.participant;
  if (filters.createdFrom) params.createdFrom = filters.createdFrom;
  if (filters.createdTo) params.createdTo = filters.createdTo;
  if (filters.signedFrom) params.signedFrom = filters.signedFrom;
  if (filters.signedTo) params.signedTo = filters.signedTo;

  return params;
}
