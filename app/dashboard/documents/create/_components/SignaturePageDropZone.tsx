'use client';

import type { CSSProperties, RefObject } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { cn } from '@/lib/utils';
import type { PageSizePt } from '@/lib/signature-geometry';
import LazyPdfPage from '@/components/pdf/LazyPdfPage';
import SignatureBox from './SignatureBox';
import SignaturePlacementCursor from './SignaturePlacementCursor';
import type { ActiveSignaturePlacement, useSignaturePlacement } from './SignaturePlacementProvider';

export interface PlacedBoxView {
  id: string;
  collaboratorIndex: number;
  page: number;
  xRatio: number;
  yRatio: number;
  widthRatio: number;
  heightRatio: number;
  label: string;
  signerNumber: number;
  signatureNumber: number;
  colorClassName: string;
  colorStyle: CSSProperties;
}

interface SignaturePageDropZoneProps {
  pageNumber: number;
  pageWidth: number;
  /** Tamaño en puntos de la hoja: reserva su alto aunque todavía no esté dibujada. */
  pageSize: PageSizePt;
  /** Contenedor con scroll del visor (ver `LazyPdfPage`). */
  scrollRootRef: RefObject<HTMLElement | null>;
  boxes: PlacedBoxView[];
  rejectedId: string | null;
  rejectionNonce: number;
  onDeleteBox: (collaboratorIndex: number, signatureId: string) => void;
  editable?: boolean;
  activePlacement?: ActiveSignaturePlacement | null;
  onPlace?: ReturnType<typeof useSignaturePlacement>['placeAtPoint'];
}

/**
 * Una página del PDF + su zona de suelta (`useDroppable`) + las firmas ya colocadas en ella. El
 * propio nodo droppable ES el ref estable contra el que se mide el drop (ver
 * `resolveSignatureDrop`/`computeDropRatio`) — es el mismo div `shadow-xl` que ya envolvía cada
 * `<Page>` en `PdfPreview.tsx`, así que su rect coincide exactamente con el canvas renderizado.
 *
 * La hoja se dibuja sólo cerca de lo visible (`LazyPdfPage`), pero la zona de suelta y las
 * firmas colocadas existen siempre: el recuadro de reserva tiene el tamaño exacto de la hoja, así
 * que los ratios de cada caja apuntan al mismo lugar esté o no dibujada.
 *
 * Ya no publica el tamaño de la página al cargarla: el visor los publica todos juntos al parsear
 * el documento (ver `SignaturePlacementPdfPreview`), porque una hoja sin dibujar no dispararía
 * su `onLoadSuccess`.
 *
 * @param props.pageNumber - Número de página (desde 1).
 * @param props.pageWidth - Ancho de render en píxeles.
 * @param props.pageSize - Tamaño en puntos de la hoja.
 * @param props.scrollRootRef - Contenedor con scroll del visor.
 * @param props.boxes - Firmas colocadas en esta página.
 * @param props.rejectedId - Caja cuyo último arrastre se rechazó.
 * @param props.rejectionNonce - Cambia en cada rechazo.
 * @param props.onDeleteBox - Quita una firma colocada.
 * @returns La página con su zona de suelta y sus firmas.
 *
 * @example
 * ```tsx
 * <SignaturePageDropZone pageNumber={1} pageWidth={520} pageSize={sizes[0]}
 *   scrollRootRef={containerRef} boxes={[]} rejectedId={null} rejectionNonce={0}
 *   onDeleteBox={remove} />
 * ```
 */
export default function SignaturePageDropZone({
  pageNumber,
  pageWidth,
  pageSize,
  scrollRootRef,
  boxes,
  rejectedId,
  rejectionNonce,
  onDeleteBox,
  editable = true,
  activePlacement,
  onPlace,
}: SignaturePageDropZoneProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `page-${pageNumber}`,
    data: { pageNumber },
    disabled: !editable,
  });

  return (
    <div
      ref={setNodeRef}
      className={cn('relative shadow-xl', isOver && 'ring-2 ring-primary/40')}
    >
      <LazyPdfPage
        pageNumber={pageNumber}
        width={pageWidth}
        size={pageSize}
        scrollRootRef={scrollRootRef}
      />
      {editable && activePlacement && onPlace && (
        <SignaturePlacementCursor
          key={activePlacement.signer.collaboratorIndex}
          pageNumber={pageNumber}
          pageSize={pageSize}
          boxes={boxes}
          placement={activePlacement}
          onPlace={onPlace}
        />
      )}
      {boxes.map((box) => {
        const dndId = `box-${box.collaboratorIndex}-${box.id}`;
        const isRejected = rejectedId === dndId;
        return (
          <SignatureBox
            // Reinicia la animación en rechazos consecutivos de la misma caja.
            key={isRejected ? `${dndId}-reject-${rejectionNonce}` : dndId}
            id={box.id}
            collaboratorIndex={box.collaboratorIndex}
            xRatio={box.xRatio}
            yRatio={box.yRatio}
            widthRatio={box.widthRatio}
            heightRatio={box.heightRatio}
            label={box.label}
            signerNumber={box.signerNumber}
            signatureNumber={box.signatureNumber}
            colorClassName={box.colorClassName}
            colorStyle={box.colorStyle}
            isRejected={isRejected}
            onDelete={() => onDeleteBox(box.collaboratorIndex, box.id)}
            editable={editable}
          />
        );
      })}
    </div>
  );
}
