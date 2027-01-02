'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useSignaturePlacement, type PlacementSigner } from './SignaturePlacementProvider';
import CollaboratorAvatar from './CollaboratorAvatar';

function SignerRow({ signer }: { signer: PlacementSigner }) {
  const t = useTranslations('documentCreate.placement');
  const { activePlacement, startPlacement, finishPlacement, requestPage } = useSignaturePlacement();
  const active = activePlacement?.signer.collaboratorIndex === signer.collaboratorIndex;
  const multiple = active && activePlacement.kind === 'multiple';
  const count = signer.signatures.length;
  const pages = [...new Set(signer.signatures.map((signature) => signature.page))].sort((a, b) => a - b);

  return (
    <div
      className={cn(
        'flex items-start gap-3 border-l-4 border-transparent px-3 py-4 sm:px-4',
        active && 'border-l-primary bg-primary/5',
      )}
    >
      <CollaboratorAvatar participant={signer.participant} signerIndex={signer.number - 1} />
      <div className="min-w-0 flex-1">
        <Button
          variant="ghost"
          size="sm"
          type="button"
          aria-label={t('selectSigner', { name: signer.label })}
          aria-pressed={active}
          className="h-auto px-0 text-left"
          onClick={() => startPlacement(signer.collaboratorIndex)}
        >
          <span className="shrink-0 text-xs font-medium text-muted-foreground">{signer.number}.</span>
          <span className="truncate">{signer.label}</span>
        </Button>
        {active ? (
          <p className="mt-1 text-sm leading-snug text-primary">{t(multiple ? 'multipleRowHint' : 'singleRowHint')}</p>
        ) : count ? (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {t('signatureCount', { count })} ·{' '}
            {pages.map((page, index) => (
              <span key={page}>
                {index > 0 && ', '}
                <Button variant="ghost" size="sm" type="button" className="h-auto px-0 text-xs underline-offset-2 hover:bg-transparent hover:underline" onClick={() => requestPage(page)}>{t('pageShort', { page })}</Button>
              </span>
            ))}
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">{t('unplaced')}</p>
        )}
      </div>
      <Button
        size="sm"
        type="button"
        variant="soft"
        onClick={() => multiple ? finishPlacement() : startPlacement(signer.collaboratorIndex)}
        aria-label={t(active ? multiple ? 'finishSigner' : 'placingSigner' : count ? 'addSignerSignature' : 'locateSigner', { name: signer.label })}
      >
        {t(active ? multiple ? 'done' : 'placing' : count ? 'addSignature' : 'locate')}
      </Button>
    </div>
  );
}

export default function SignaturePlacementPanel() {
  const t = useTranslations('documentCreate.placement');
  const { signers } = useSignaturePlacement();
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
      </div>
      <div className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border">
        {signers.map((signer) => (
          <SignerRow
            key={signer.collaboratorIndex}
            signer={signer}
          />
        ))}
      </div>
    </div>
  );
}
