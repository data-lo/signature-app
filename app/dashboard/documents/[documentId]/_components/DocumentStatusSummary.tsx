import { Info, TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  DocumentStatus,
  isFullySignedDocumentStatus,
  ParticipantRole,
  ParticipantStatus,
} from '@/lib/enums/document';
import { DOCUMENT_STATUS_LABELS } from '../../_config/filters';
import type { DocumentDetail } from '../_requests';

type ParticipationSource = Pick<
  DocumentDetail,
  'status' | 'myRole' | 'myStatus' | 'canSign'
>;

/**
 * Qué le toca a quien mira el documento, separado del estado general.
 *
 * El estado general dice en qué etapa está el documento ("Pendiente de firma") y es igual para
 * todos; esto dice qué pasa con la persona: si ya firmó, si le toca o si todavía no es su turno.
 *
 * @param document - Estado del documento y datos de la participación de quien consulta.
 * @returns La etiqueta, o `null` si no participa (p. ej. un administrador que sólo lo consulta).
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * documentParticipationLabel({ status: DocumentStatus.PendingSignature, myRole: ParticipantRole.Signer,
 *   myStatus: ParticipantStatus.Pending, canSign: false }); // 'Aún no es tu turno'
 * ```
 */
export function documentParticipationLabel(
  document: ParticipationSource,
): string | null {
  const { status, myRole, myStatus, canSign } = document;
  if (myRole === null || myRole === ParticipantRole.Creator) {
    return null;
  }

  if (myStatus === ParticipantStatus.Signed) return 'Ya firmaste';
  if (myStatus === ParticipantStatus.Approved) return 'Ya aprobaste';
  if (myStatus === ParticipantStatus.Rejected) return 'Rechazaste el documento';

  if (myRole === ParticipantRole.Reviewer) {
    return status === DocumentStatus.PendingApproval
      ? 'Requiere tu aprobación'
      : null;
  }

  if (canSign) return 'Requiere tu firma';
  if (
    status === DocumentStatus.PendingApproval ||
    status === DocumentStatus.PendingSignature
  ) {
    return 'Aún no es tu turno';
  }
  return null;
}

/** Aviso de la certificación de un documento firmado por todos. */
interface CertificationNotice {
  tone: 'success' | 'info' | 'warning';
  message: string;
}

/**
 * Mensaje del estado de la certificación para un documento con todas sus firmas.
 *
 * Los tres estados afirman que todas las partes firmaron; lo que cambia es la certificación.
 *
 * @param status - Estado del documento.
 * @returns El aviso, o `null` si al documento le falta alguna firma.
 * @throws Nunca lanza.
 *
 * @example
 * ```ts
 * certificationNotice(DocumentStatus.CertificationPending)?.tone; // 'info'
 * ```
 */
export function certificationNotice(
  status: DocumentStatus,
): CertificationNotice | null {
  switch (status) {
    case DocumentStatus.Completed:
      return {
        tone: 'success',
        message: 'Todas las partes han firmado. El proceso ha finalizado.',
      };
    case DocumentStatus.CertificationPending:
      return {
        tone: 'info',
        message:
          'Todas las partes han completado su firma. El documento se encuentra en proceso de certificación y no requiere acciones adicionales.',
      };
    case DocumentStatus.CertificationFailed:
      return {
        tone: 'warning',
        message:
          'Todas las partes han firmado, pero hubo una pausa en la certificación. El documento firmado sigue disponible y nuestro equipo ya está revisando el caso.',
      };
    default:
      return null;
  }
}

const NOTICE_CLASSES: Record<CertificationNotice['tone'], string> = {
  success:
    'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  info: 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-200',
  warning:
    'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200',
};

/**
 * Estado general del documento y participación de quien lo mira, uno junto al otro y con su
 * rótulo cada uno, para que no se confundan ("Pendiente de firma" no significa que te falte
 * firmar). Con todas las firmas añade el aviso de la certificación.
 *
 * @param props.document - Detalle del documento.
 * @returns El resumen.
 * @throws Nunca lanza.
 *
 * @example
 * ```tsx
 * <DocumentStatusSummary document={document} />
 * ```
 */
export default function DocumentStatusSummary({
  document,
}: {
  document: ParticipationSource;
}) {
  const participation = documentParticipationLabel(document);
  const notice = isFullySignedDocumentStatus(document.status)
    ? certificationNotice(document.status)
    : null;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <dt className="text-muted-foreground">Documento:</dt>
          <dd className="font-medium text-foreground">
            {DOCUMENT_STATUS_LABELS[document.status] ?? document.status}
          </dd>
        </div>
        {participation && (
          <div className="flex flex-wrap items-baseline gap-x-2">
            <dt className="text-muted-foreground">Tu participación:</dt>
            <dd className="font-medium text-foreground">{participation}</dd>
          </div>
        )}
      </dl>
      {notice && (notice.tone === 'info' ? (
        <Alert role="status" className={`${NOTICE_CLASSES.info} has-[>svg]:gap-x-2`}>
          <Info aria-hidden="true" />
          <AlertDescription className="text-sky-900 dark:text-sky-200">{notice.message}</AlertDescription>
        </Alert>
      ) : notice.tone === 'warning' ? (
        <Alert role="status" className={`${NOTICE_CLASSES.warning} has-[>svg]:gap-x-2`}>
          <TriangleAlert aria-hidden="true" />
          <AlertDescription className="text-amber-900 dark:text-amber-200">{notice.message}</AlertDescription>
        </Alert>
      ) : (
        <p
          role="status"
          className={`rounded-lg border px-4 py-3 text-sm ${NOTICE_CLASSES[notice.tone]}`}
        >
          {notice.message}
        </p>
      ))}
    </div>
  );
}
