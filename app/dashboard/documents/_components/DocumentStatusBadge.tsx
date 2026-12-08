import { Check, Circle, X } from 'lucide-react';

import { cn } from '@/lib/utils';
import { DocumentParticipation, DocumentStatus } from '@/lib/enums/document';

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
type DocumentStatusBadgeIcon = 'dot' | 'check' | 'cross';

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

/**
 * Qué etiqueta lleva un documento en la bandeja.
 *
 * La etiqueta habla desde quien mira, no sólo desde el documento: un documento esperando firmas
 * dice **"Pendiente de tu firma"** si la que falta es la del usuario (`participation`
 * `requires_my_signature`, que el backend calcula por fila) y **"En espera de otros"** si no. Es
 * la misma distinción que separa la pestaña "Pendientes de mi firma" del resto.
 *
 * El texto es siempre el que lleva el significado; color e ícono sólo lo refuerzan.
 *
 * @param status - Estado del documento.
 * @param participation - Papel del usuario en el documento; ausente en respuestas antiguas, que
 *   se tratan como "participante" (nunca se le atribuye una firma pendiente que no se conoce).
 * @returns Texto, familia de color e ícono de la etiqueta.
 *
 * @throws Nada: cubre todos los estados.
 *
 * @example
 * ```ts
 * resolveDocumentStatusBadge(DocumentStatus.PendingSignature, DocumentParticipation.RequiresMySignature);
 * // { label: 'Pendiente de tu firma', tone: 'action', icon: 'dot' }
 * resolveDocumentStatusBadge(DocumentStatus.Signed);
 * // { label: 'Completado', tone: 'success', icon: 'check' }
 * ```
 */
export function resolveDocumentStatusBadge(
  status: DocumentStatus,
  participation?: DocumentParticipation,
): DocumentStatusBadgeView {
  switch (status) {
    case DocumentStatus.PendingSignature:
      return participation === DocumentParticipation.RequiresMySignature
        ? { label: 'Pendiente de tu firma', tone: 'action', icon: 'dot' }
        : { label: 'En espera de otros', tone: 'waiting', icon: 'dot' };
    case DocumentStatus.PendingApproval:
      return { label: 'En espera de aprobación', tone: 'waiting', icon: 'dot' };
    case DocumentStatus.CancellationPending:
      return { label: 'Cancelación pendiente', tone: 'action', icon: 'dot' };
    case DocumentStatus.Signed:
      return { label: 'Completado', tone: 'success', icon: 'check' };
    case DocumentStatus.Rejected:
      return { label: 'Rechazado', tone: 'danger', icon: 'cross' };
    case DocumentStatus.Cancelled:
      return { label: 'Cancelado', tone: 'neutral', icon: 'cross' };
    case DocumentStatus.Expired:
      return { label: 'Expirado', tone: 'neutral', icon: 'dot' };
    case DocumentStatus.Created:
    default:
      return { label: 'Borrador', tone: 'neutral', icon: 'dot' };
  }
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
  const { label, tone, icon } = resolveDocumentStatusBadge(
    status,
    participation,
  );
  const Icon = icon === 'check' ? Check : icon === 'cross' ? X : Circle;

  return (
    <span
      data-slot="document-status-badge"
      data-tone={tone}
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          'shrink-0',
          icon === 'dot' ? 'size-2 fill-current stroke-none' : 'size-3.5',
        )}
      />
      <span className="truncate">{label}</span>
    </span>
  );
}
