import { Info, TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  DocumentStatus,
  isFullySignedDocumentStatus,
} from '@/lib/enums/document';
import type { DocumentDetail } from '../_requests';

type ParticipationSource = Pick<DocumentDetail, 'status'>;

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
 * Aviso de certificación para documentos con todas las firmas.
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
  const notice = isFullySignedDocumentStatus(document.status)
    ? certificationNotice(document.status)
    : null;

  if (!notice) return null;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {notice.tone === 'info' ? (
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
      )}
    </div>
  );
}
