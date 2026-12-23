'use client';

import { useTranslations } from 'next-intl';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SignatureDragPayload } from './resolveSignatureDrop';
import SignatureBoxLabel from './SignatureBoxLabel';
import type { CSSProperties } from 'react';

interface SignatureBoxProps {
  /** id de la firma (React key) — distinto del id de dnd-kit, que se arma a partir de este. */
  id: string;
  collaboratorIndex: number;
  xRatio: number;
  yRatio: number;
  widthRatio: number;
  heightRatio: number;
  label: string;
  signerNumber: number;
  signatureNumber: number;
  colorClassName: string;
  colorStyle?: CSSProperties;
  isRejected: boolean;
  onDelete: () => void;
  editable?: boolean;
}

/**
 * Cuadro delimitador ya colocado — tamaño fijo (ancho/alto en %, derivados directo de los
 * ratios, así que escalan solos con el ancho de página sin recalcular nada). Solo se puede
 * mover (arrastrar) o borrar (botón ×); Escenario 5 de la historia: sin asas ni controles de
 * resize en ningún lado de este componente.
 */
export default function SignatureBox({
  id,
  collaboratorIndex,
  xRatio,
  yRatio,
  widthRatio,
  heightRatio,
  label,
  signerNumber,
  signatureNumber,
  colorClassName,
  colorStyle,
  isRejected,
  onDelete,
  editable = true,
}: SignatureBoxProps) {
  const t = useTranslations('documentCreate');
  const dndId = `box-${collaboratorIndex}-${id}`;
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: dndId,
      disabled: !editable,
      data: {
        type: 'box',
        collaboratorIndex,
        signatureId: id,
      } satisfies SignatureDragPayload,
    });

  return (
    <div
      ref={setNodeRef}
      {...(editable ? listeners : undefined)}
      {...(editable ? attributes : undefined)}
      style={{
        ...colorStyle,
        ...(isRejected ? { borderColor: 'var(--destructive)' } : {}),
        left: `${xRatio * 100}%`,
        top: `${yRatio * 100}%`,
        width: `${widthRatio * 100}%`,
        height: `${heightRatio * 100}%`,
        transform: CSS.Translate.toString(transform),
      }}
      className={cn(
        // Bug corregido: sin z-index explícito, este cuadro (y su botón de eliminar) quedaban por
        // debajo del `.textLayer` que react-pdf superpone sobre cada página (TextLayer.css fija
        // z-index:2, cubriendo la página completa con `inset:0`) — ambos son hermanos
        // absolutamente posicionados sin una raíz de stacking propia entre ellos, así que un
        // z-index:auto pierde contra cualquier z-index explícito del hermano, sin importar el
        // orden en el DOM. El síntoma: el primer drop (arrastrado desde el chip lateral, fuera del
        // área del PDF) sí funcionaba porque dnd-kit resuelve la colisión por rects, no por
        // hit-testing del DOM — pero un click en "×" o un nuevo arrastre iniciado DESDE la propia
        // caja ya colocada requieren que el evento de puntero aterrice en este nodo, y el
        // `.textLayer` lo interceptaba primero. z-10 lo deja por encima tanto del textLayer (2)
        // como del annotationLayer (3, ver AnnotationLayer.css).
        '@container/signature-box absolute z-10 flex items-center overflow-hidden rounded-[10px] border-2 select-none',
        editable && 'touch-none cursor-grab',
        colorClassName,
        isDragging && 'opacity-0',
        isRejected && 'animate-signature-reject border-destructive',
      )}
    >
      <SignatureBoxLabel signerNumber={signerNumber} label={label} detail={t('placement.placedBox', { number: signatureNumber })} hasRemoveButton={editable} />
      {editable && <button
        type="button"
        aria-label={t('placement.removeSignature')}
        className="absolute top-[clamp(2px,5cqw,10px)] right-[clamp(2px,5cqw,10px)] flex size-[clamp(10px,11cqw,24px)] items-center justify-center rounded-full bg-white/90 text-current transition-colors hover:bg-destructive/10 hover:text-destructive dark:bg-card/90"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={onDelete}
      >
        <X aria-hidden className="size-2/3" />
      </button>}
    </div>
  );
}
