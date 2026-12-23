'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { clampBoxPosition, computeDropRatio, hasCollision, signatureBoxRatios, type PageSizePt } from '@/lib/signature-geometry';
import { cn } from '@/lib/utils';
import type { ActiveSignaturePlacement, useSignaturePlacement } from './SignaturePlacementProvider';
import type { PlacedBoxView } from './SignaturePageDropZone';
import SignatureBoxLabel from './SignatureBoxLabel';

interface SignaturePlacementCursorProps {
  pageNumber: number;
  pageSize: PageSizePt;
  boxes: PlacedBoxView[];
  placement: ActiveSignaturePlacement;
  onPlace: ReturnType<typeof useSignaturePlacement>['placeAtPoint'];
}

/** Vista previa del rectángulo que se confirmará al hacer clic en la hoja. */
export default function SignaturePlacementCursor({ pageNumber, pageSize, boxes, placement, onPlace }: SignaturePlacementCursorProps) {
  const t = useTranslations('documentCreate.placement');
  const [position, setPosition] = useState<{ xRatio: number; yRatio: number } | null>(null);
  const [rejected, setRejected] = useState(false);
  const { widthRatio, heightRatio } = signatureBoxRatios(pageSize);
  const center = { xRatio: (1 - widthRatio) / 2, yRatio: (1 - heightRatio) / 2 };
  const candidate = position && { ...position, page: pageNumber, widthRatio, heightRatio };
  const collides = candidate !== null && hasCollision(candidate, boxes);

  return (
    <button
      type="button"
      aria-label={t('placeOnPage', { name: placement.signer.label, page: pageNumber })}
      className="absolute inset-0 z-[5] cursor-crosshair rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      onPointerMove={(event) => {
        if (event.pointerType === 'touch') return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        setRejected(false);
        setPosition(computeDropRatio({ left: event.clientX, top: event.clientY, width: 0, height: 0 }, rect, widthRatio, heightRatio));
      }}
      onPointerLeave={() => { setPosition(null); setRejected(false); }}
      onBlur={() => { setPosition(null); setRejected(false); }}
      onKeyDown={(event) => {
        const moves: Record<string, [number, number]> = { ArrowLeft: [-.03, 0], ArrowRight: [.03, 0], ArrowUp: [0, -.03], ArrowDown: [0, .03] };
        const move = moves[event.key];
        if (!move) return;
        event.preventDefault();
        const current = position ?? center;
        setRejected(false);
        setPosition(clampBoxPosition(current.xRatio + move[0], current.yRatio + move[1], widthRatio, heightRatio));
      }}
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const keyboardPosition = position ?? center;
        const x = event.detail === 0 ? rect.left + (keyboardPosition.xRatio + widthRatio / 2) * rect.width : event.clientX;
        const y = event.detail === 0 ? rect.top + (keyboardPosition.yRatio + heightRatio / 2) * rect.height : event.clientY;
        if (!onPlace(pageNumber, x, y, rect, pageSize)) {
          setPosition(computeDropRatio({ left: x, top: y, width: 0, height: 0 }, rect, widthRatio, heightRatio));
          setRejected(true);
        }
      }}
    >
      {candidate && (
        <span
          aria-hidden
          className={cn('@container/signature-box pointer-events-none absolute flex items-center overflow-hidden rounded-[10px] border-2 border-dashed shadow-sm opacity-90', placement.signer.colorClassName, (collides || rejected) && 'border-destructive bg-red-50 text-destructive dark:bg-red-950')}
          style={{ ...(!(collides || rejected) ? placement.signer.colorStyle.surface : {}), left: `${candidate.xRatio * 100}%`, top: `${candidate.yRatio * 100}%`, width: `${widthRatio * 100}%`, height: `${heightRatio * 100}%` }}
        >
          <SignatureBoxLabel signerNumber={placement.signer.number} label={placement.signer.label} detail={collides || rejected ? t('overlap') : t('clickToPlace', { number: placement.signer.signatures.length + 1 })} />
        </span>
      )}
      {rejected && <span role="alert" className="sr-only">{t('overlap')}</span>}
    </button>
  );
}
