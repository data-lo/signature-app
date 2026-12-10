/**
 * Estado general del documento, el mismo del backend (historia "Estandarizar los estados del
 * documento"). Dice en qué etapa está el documento, no qué le toca a quien lo mira: eso es la
 * participación (`myStatus`, `canSign`, `participation`).
 *
 * `SIGNED` ya no existe: con todas las firmas, el documento queda en `CertificationPending`,
 * `CertificationFailed` o `Completed` según su certificación NOM-151.
 */
export enum DocumentStatus {
  Created = 'CREATED',
  /** Esperando la decisión del aprobador: nadie puede firmar todavía. */
  PendingApproval = 'PENDING_APPROVAL',
  /** El flujo de firma está abierto y falta al menos una firma. */
  PendingSignature = 'PENDING_SIGNATURE',
  /** Firmaron todos; la certificación se procesa o espera un reintento automático. */
  CertificationPending = 'CERTIFICATION_PENDING',
  /** Firmaron todos; la certificación se detuvo y requiere revisión. */
  CertificationFailed = 'CERTIFICATION_FAILED',
  /** Firmaron todos y la certificación terminó (o no le corresponde). Final y exitoso. */
  Completed = 'COMPLETED',
  Rejected = 'REJECTED',
  Expired = 'EXPIRED',
  CancellationPending = 'CANCELLATION_PENDING',
  Cancelled = 'CANCELLED',
}

/**
 * Estados con TODAS las firmas, termine o no la certificación. Un documento en cualquiera de ellos
 * se muestra como firmado por todos: expediente, descarga del PDF final y archivado.
 */
export const FULLY_SIGNED_DOCUMENT_STATUSES: readonly DocumentStatus[] = [
  DocumentStatus.CertificationPending,
  DocumentStatus.CertificationFailed,
  DocumentStatus.Completed,
];

/**
 * Indica si el documento ya tiene todas sus firmas.
 *
 * @param status - Estado del documento.
 * @returns `true` en `CertificationPending`, `CertificationFailed` y `Completed`.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * isFullySignedDocumentStatus(DocumentStatus.CertificationPending); // true
 * isFullySignedDocumentStatus(DocumentStatus.PendingSignature); // false
 * ```
 */
export function isFullySignedDocumentStatus(
  status: DocumentStatus | null | undefined,
): boolean {
  return status != null && FULLY_SIGNED_DOCUMENT_STATUSES.includes(status);
}

export enum ParticipantStatus {
  Pending = 'PENDING',
  /** Sólo un REVIEWER: autorizó que el documento salga a firma. */
  Approved = 'APPROVED',
  Signed = 'SIGNED',
  Rejected = 'REJECTED',
  Notified = 'NOTIFIED',
}

export enum ParticipantRole {
  Signer = 'SIGNER',
  Reviewer = 'REVIEWER',
  Witness = 'WITNESS',
  Creator = 'creator',
}

export enum DocumentView {
  RequiresMySignature = 'requires_my_signature',
  /**
   * Sólo para enlaces viejos (`?view=created_by_me`, "Enviados para firma"): la bandeja lo
   * traduce al filtro combinable `createdByMe` y nunca lo manda como vista.
   */
  CreatedByMe = 'created_by_me',
  /**
   * "Pendientes": pendientes (aprobación, firmas o cancelación) en los que el usuario participa o
   * que creó, incluidos los que ya firmó y siguen esperando a otros.
   */
  Pending = 'pending',
  Completed = 'completed',
  All = 'all',
}

export enum DocumentParticipation {
  RequiresMySignature = 'requires_my_signature',
  CreatedByMe = 'created_by_me',
  Participant = 'participant',
}

export enum SignatureType {
  Simple = 'SIMPLE',
  Fiel = 'FIEL',
  BIOMETRIC = 'BIOMETRIC',
}

export enum BiometricSignatureStatus {
  Pending = 'PENDING',
  InProgress = 'IN_PROGRESS',
  Approved = 'APPROVED',
  Declined = 'DECLINED',
  Expired = 'EXPIRED',
  Failed = 'FAILED',
}
