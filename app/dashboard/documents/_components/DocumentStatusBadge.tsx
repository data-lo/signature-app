import { useTranslations } from 'next-intl';
import { translate, type Translate } from '@/lib/i18n/global-translator';
import { Ban, CalendarClock, CircleAlert, CircleCheck, CircleX, Clock3, FilePenLine, FileText, ListChecks, Loader } from 'lucide-react';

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

/** Ícono que acompaña al texto; refuerza el significado sin depender del color. */
type DocumentStatusBadgeIcon = 'sign' | 'process' | 'approval' | 'cancellation' | 'check' | 'rejected' | 'cancelled' | 'expired' | 'draft' | 'attention';

const STATUS_ICONS = {
  sign: FilePenLine,
  process: Loader,
  approval: ListChecks,
  cancellation: Clock3,
  check: CircleCheck,
  rejected: CircleX,
  cancelled: Ban,
  expired: CalendarClock,
  draft: FileText,
  attention: CircleAlert,
} satisfies Record<DocumentStatusBadgeIcon, typeof FileText>;

export interface DocumentStatusBadgeView {
  label: string;
  tone: DocumentStatusBadgeTone;
  icon: DocumentStatusBadgeIcon;
}

/**
 * Colores de cada familia, con contraste AA del texto sobre su fondo. El azul de "En espera" es
 * el de login y registro (`#2a407a` sobre `#e8edf7`).
 */
const TONE_CLASSES: Record<DocumentStatusBadgeTone, string> = {
  action:
    'bg-[#fdf1d8] text-[#6b4a0f] dark:bg-amber-500/15 dark:text-amber-200',
  waiting:
    'bg-[#e8edf7] text-[#2a407a] dark:bg-blue-500/15 dark:text-blue-200',
  success:
    'bg-[#e5f2e9] text-[#1f5a35] dark:bg-emerald-500/15 dark:text-emerald-200',
  danger: 'bg-[#fbe7e5] text-[#8a2a20] dark:bg-red-500/15 dark:text-red-200',
  neutral: 'bg-[#eeece8] text-[#4a4f57] dark:bg-white/10 dark:text-gray-200',
};

/** Etiqueta de la bandeja cuando la firma que falta es la del usuario. */
export const MY_PENDING_SIGNATURE_LABEL = 'documents.status.myPendingSignature';

/** Familia de color e ícono de cada estado; el texto sale de `DOCUMENT_STATUS_LABELS`. */
const STATUS_APPEARANCE: Record<
  DocumentStatus,
  Pick<DocumentStatusBadgeView, 'tone' | 'icon'>
> = {
  [DocumentStatus.Created]: { tone: 'neutral', icon: 'draft' },
  [DocumentStatus.PendingApproval]: { tone: 'waiting', icon: 'approval' },
  [DocumentStatus.PendingSignature]: { tone: 'waiting', icon: 'process' },
  // Firmado por todos, sin la certificación terminada: todavía no es el verde del final.
  [DocumentStatus.CertificationPending]: { tone: 'action', icon: 'process' },
  // Se detuvo y requiere revisión, pero no es un final: punto y no cruz.
  [DocumentStatus.CertificationFailed]: { tone: 'danger', icon: 'attention' },
  [DocumentStatus.Completed]: { tone: 'success', icon: 'check' },
  [DocumentStatus.Rejected]: { tone: 'danger', icon: 'rejected' },
  [DocumentStatus.Expired]: { tone: 'neutral', icon: 'expired' },
  [DocumentStatus.CancellationPending]: { tone: 'action', icon: 'cancellation' },
  [DocumentStatus.Cancelled]: { tone: 'neutral', icon: 'cancelled' },
};

/**
 * Qué etiqueta lleva un documento en la bandeja.
 *
 * El texto es el del estado, el mismo de `DOCUMENT_STATUS_LABELS` que usan el filtro "Estado del
 * documento" y el detalle (historia "Estandarizar los estados del documento").
 *
 * Única excepción: un documento en `PendingSignature` cuya firma pendiente es la del usuario
 * (`participation` `requires_my_signature`, calculada por el backend por fila) dice **"Por firmar"**,
 * en ámbar. La columna "Participación" está oculta en la vista predeterminada, así
 * que sin esta excepción la bandeja no distinguiría lo que el usuario tiene que firmar. Es la
 * misma distinción que separa la pestaña "Pendientes de mi firma" del resto.
 *
 * El texto es siempre el que lleva el significado; color e ícono sólo lo refuerzan. Un estado
 * desconocido (backend más nuevo que la app) se pinta como borrador en vez de romper la fila.
 *
 * @param status - Estado del documento.
 * @param participation - Papel del usuario en el documento; ausente en respuestas antiguas, que
 *   nunca se rotulan como firma pendiente del usuario.
 * @returns Texto, familia de color e ícono de la etiqueta.
 *
 * @throws Nada: cubre todos los estados.
 *
 * @example
 * ```ts
 * resolveDocumentStatusBadge(DocumentStatus.PendingSignature, DocumentParticipation.RequiresMySignature);
 * // { label: 'Por firmar', tone: 'action', icon: 'sign' }
 * resolveDocumentStatusBadge(DocumentStatus.Completed);
 * // { label: 'Completado', tone: 'success', icon: 'check' }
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
    return { label: t(MY_PENDING_SIGNATURE_LABEL), tone: 'action', icon: 'sign' };
  }
  const known = status in STATUS_APPEARANCE ? status : DocumentStatus.Created;
  return { label: t(DOCUMENT_STATUS_LABELS[known]), ...STATUS_APPEARANCE[known] };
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
  const { label, tone, icon } = resolveDocumentStatusBadge(
    status,
    participation,
    (key, values) => t(key as never, values as never),
  );
  const Icon = STATUS_ICONS[icon];

  return (
    <span
      data-slot="document-status-badge"
      data-tone={tone}
      className={cn(
        'inline-flex w-max items-center gap-1.5 rounded-full px-2.5 py-1 text-xs leading-tight font-medium whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          'size-3.5 shrink-0',
          icon === 'check' && 'fill-emerald-600 text-white dark:fill-emerald-400 dark:text-emerald-950',
        )}
      />
      <span>{label}</span>
    </span>
  );
}
