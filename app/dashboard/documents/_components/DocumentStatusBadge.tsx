import { useTranslations } from 'next-intl';
import { translate, type Translate } from '@/lib/i18n/global-translator';
import { Circle } from 'lucide-react';

import { cn } from '@/lib/utils';
import { DocumentParticipation, DocumentStatus } from '@/lib/enums/document';
import { DOCUMENT_STATUS_LABELS } from '../_config/filters';

/**
 * Familias de color de la etiqueta. Son semánticas, no un color por estado: varios estados
 * comparten familia ("Rechazado" y "Expirado" no piden lo mismo, pero ninguno espera nada).
 */
export type DocumentStatusBadgeTone =
  | 'action'
  | 'waiting'
  | 'success'
  | 'danger'
  | 'neutral';

export interface DocumentStatusBadgeView {
  label: string;
  tone: DocumentStatusBadgeTone;
}

const TONE_CLASSES: Record<DocumentStatusBadgeTone, string> = {
  action: 'border-amber-200 bg-amber-50 text-amber-800 [&_svg]:text-amber-600 dark:bg-amber-500/15 dark:text-amber-200',
  waiting: 'border-primary/15 bg-[#f4f7fc] text-primary dark:bg-blue-500/15 dark:text-blue-200',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800 [&_svg]:text-emerald-500 dark:bg-emerald-500/15 dark:text-emerald-200',
  danger: 'border-red-200 bg-red-50 text-red-700 [&_svg]:text-red-600 dark:bg-red-500/15 dark:text-red-200',
  neutral: 'border-gray-200 bg-gray-50 text-gray-700 dark:bg-white/10 dark:text-gray-200',
};

/** Etiqueta de la bandeja cuando la firma que falta es la del usuario. */
export const MY_PENDING_SIGNATURE_LABEL = 'documents.status.myPendingSignature';

/** Familia de color de cada estado; el texto sale de `DOCUMENT_STATUS_LABELS`. */
const STATUS_APPEARANCE: Record<
  DocumentStatus,
  DocumentStatusBadgeTone
> = {
  [DocumentStatus.Created]: 'neutral',
  [DocumentStatus.PendingApproval]: 'action',
  [DocumentStatus.PendingSignature]: 'waiting',
  // Firmado por todos, sin la certificación terminada: todavía no es el verde del final.
  [DocumentStatus.CertificationPending]: 'action',
  [DocumentStatus.CertificationFailed]: 'danger',
  [DocumentStatus.Completed]: 'success',
  [DocumentStatus.Rejected]: 'danger',
  [DocumentStatus.Expired]: 'neutral',
  [DocumentStatus.CancellationPending]: 'action',
  [DocumentStatus.Cancelled]: 'neutral',
};

/**
 * Qué etiqueta lleva un documento en la bandeja.
 *
 * El texto es el del estado, el mismo de `DOCUMENT_STATUS_LABELS` que usan el filtro "Estado del
 * documento" y el detalle (historia "Estandarizar los estados del documento").
 *
 * Única excepción: un documento en `PendingSignature` cuya firma pendiente es la del usuario
 * (`participation` `requires_my_signature`, calculada por el backend por fila) dice **"Por firmar"**,
 * en azul. La columna "Participación" está oculta en la vista predeterminada, así
 * que sin esta excepción la bandeja no distinguiría lo que el usuario tiene que firmar. Es la
 * misma distinción que separa la pestaña "Pendientes de mi firma" del resto.
 *
 * El texto es siempre el que lleva el significado; color e ícono sólo lo refuerzan. Un estado
 * desconocido (backend más nuevo que la app) se pinta como borrador en vez de romper la fila.
 *
 * @param status - Estado del documento.
 * @param participation - Papel del usuario en el documento; ausente en respuestas antiguas, que
 *   nunca se rotulan como firma pendiente del usuario.
 * @returns Texto y familia de color de la etiqueta.
 *
 * @throws Nada: cubre todos los estados.
 *
 * @example
 * ```ts
 * resolveDocumentStatusBadge(DocumentStatus.PendingSignature, DocumentParticipation.RequiresMySignature);
 * // { label: 'Por firmar', tone: 'waiting' }
 * resolveDocumentStatusBadge(DocumentStatus.Completed);
 * // { label: 'Completado', tone: 'success' }
 * ```
 */
export function resolveDocumentStatusBadge(
  status: DocumentStatus,
  participation?: DocumentParticipation,
  t: Translate = translate,
): DocumentStatusBadgeView {
  if (
    status === DocumentStatus.PendingSignature &&
    participation === DocumentParticipation.RequiresMySignature
  ) {
    return { label: t(MY_PENDING_SIGNATURE_LABEL), tone: 'waiting' };
  }
  const known = status in STATUS_APPEARANCE ? status : DocumentStatus.Created;
  return { label: t(DOCUMENT_STATUS_LABELS[known]), tone: STATUS_APPEARANCE[known] };
}

/**
 * Etiqueta de estado de la bandeja: píldora con ícono y texto (ver `resolveDocumentStatusBadge`).
 *
 * El ícono va oculto para lectores de pantalla: el texto ya dice el estado completo.
 *
 * @param props.status - Estado del documento.
 * @param props.participation - Papel del usuario en el documento.
 * @param props.className - Clases extra.
 * @returns La etiqueta.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * <DocumentStatusBadge status={doc.status} participation={doc.participation} />
 * ```
 */
export default function DocumentStatusBadge({
  status,
  participation,
  className,
}: {
  status: DocumentStatus;
  participation?: DocumentParticipation;
  className?: string;
}) {
  const t = useTranslations();
  const { label, tone } = resolveDocumentStatusBadge(
    status,
    participation,
    (key, values) => t(key as never, values as never),
  );

  return (
    <span
      data-slot="document-status-badge"
      data-tone={tone}
      className={cn(
        'inline-flex w-max items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-[13px] leading-[18px] dark:border-current/20 font-medium whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
    >
      <Circle aria-hidden="true" className="size-[7px] shrink-0 fill-current" />
      <span>{label}</span>
    </span>
  );
}
