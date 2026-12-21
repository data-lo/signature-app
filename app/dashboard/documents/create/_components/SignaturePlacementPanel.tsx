'use client';

import { useDraggable } from '@dnd-kit/core';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useSignaturePlacement, type PlacementSigner } from './SignaturePlacementProvider';
import type { SignatureDragPayload } from './resolveSignatureDrop';

function SignerRow({ signer }: { signer: PlacementSigner }) {
  const t = useTranslations('documentCreate.placement');
  const { activePlacement, startPlacement, finishPlacement, requestPage, rejectedId } = useSignaturePlacement();
  const id = `chip-${signer.collaboratorIndex}`;
  const active = activePlacement?.signer.collaboratorIndex === signer.collaboratorIndex;
  const multiple = active && activePlacement.kind === 'multiple';
  const count = signer.signatures.length;
  const pages = [...new Set(signer.signatures.map((signature) => signature.page))].sort((a, b) => a - b);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id,
    data: { type: 'chip', collaboratorIndex: signer.collaboratorIndex } satisfies SignatureDragPayload,
  });

  return (
    <div
      className={cn(
        'flex items-start gap-3 border-l-4 border-transparent px-3 py-4 sm:px-4',
        active && 'border-l-primary bg-primary/5',
        isDragging && 'opacity-60',
        rejectedId === id && 'animate-signature-reject',
      )}
    >
      <span aria-hidden className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', signer.dotClassName)} />
      <div className="min-w-0 flex-1">
        <button
          ref={setNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          aria-label={t('selectSigner', { name: signer.label })}
          aria-pressed={active}
          className="inline-flex max-w-full touch-none items-baseline gap-1.5 rounded text-left font-semibold text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => startPlacement(signer.collaboratorIndex)}
        >
          <span className="shrink-0 text-xs font-medium text-muted-foreground">{signer.number}.</span>
          <span className="break-words">{signer.label}</span>
        </button>
        {active ? (
          <p className="mt-1 text-sm leading-snug text-primary">{t(multiple ? 'multipleRowHint' : 'singleRowHint')}</p>
        ) : count ? (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {t('signatureCount', { count })} ·{' '}
            {pages.map((page, index) => (
              <span key={page}>
                {index > 0 && ', '}
                <button className="rounded text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring" type="button" onClick={() => requestPage(page)}>{t('pageShort', { page })}</button>
              </span>
            ))}
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">{t('unplaced')}</p>
        )}
      </div>
      <Button
        type="button"
        variant={active ? 'default' : count ? 'ghost' : 'outline'}
        className={cn('h-9 rounded-lg px-3', !active && 'text-primary', !active && !count && 'border-primary/25 bg-primary/5')}
        onClick={() => multiple ? finishPlacement() : startPlacement(signer.collaboratorIndex)}
        aria-label={t(active ? multiple ? 'finishSigner' : 'placingSigner' : count ? 'addSignerSignature' : 'locateSigner', { name: signer.label })}
      >
        {multiple && <Check aria-hidden className="size-4" />}
        {t(active ? multiple ? 'done' : 'placing' : count ? 'addSignature' : 'locate')}
      </Button>
    </div>
  );
}

export default function SignaturePlacementPanel() {
  const t = useTranslations('documentCreate.placement');
  const { signers, rejectedId, rejectionNonce } = useSignaturePlacement();
  const ready = signers.filter((signer) => signer.signatures.length > 0).length;
  const total = signers.reduce((count, signer) => count + signer.signatures.length, 0);

  if (!signers.length) return <p className="mt-5 text-sm text-muted-foreground">{t('addSignersHint')}</p>;

  return (
    <div className="mt-6 space-y-4">
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
          <span className="font-medium text-foreground">{t('readyCount', { ready, total: signers.length })}</span>
          <span className="text-muted-foreground">{t('totalSignatures', { count: total })}</span>
        </div>
        <div role="progressbar" aria-label={t('placementProgress')} aria-valuemin={0} aria-valuemax={signers.length} aria-valuenow={ready} className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${ready / signers.length * 100}%` }} />
        </div>
      </div>
      <div className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border">
        {signers.map((signer) => (
          <SignerRow
            key={rejectedId === `chip-${signer.collaboratorIndex}` ? `${signer.collaboratorIndex}-${rejectionNonce}` : signer.collaboratorIndex}
            signer={signer}
          />
        ))}
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">{t('moveTip')}</p>
    </div>
  );
}
