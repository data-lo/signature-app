'use client';

import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ActiveSignaturePlacement } from './SignaturePlacementProvider';

export default function SignaturePlacementBanner({ placement, onFinish }: { placement: ActiveSignaturePlacement | null; onFinish: () => void }) {
  const t = useTranslations('documentCreate.placement');
  if (!placement) {
    return (
      <div className="shrink-0 px-4 pt-4 sm:px-6">
        <div role="status" className="mx-auto flex max-w-[948px] items-start gap-3 rounded-2xl border border-primary/25 bg-[color-mix(in_srgb,var(--card)_94%,var(--primary))] p-4 shadow-sm">
          <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-medium text-primary sm:text-base">{t('allPlaced')}</p>
            <p className="mt-1 text-sm leading-snug text-foreground/75 sm:text-base">{t('allPlacedHelp')}</p>
          </div>
        </div>
      </div>
    );
  }
  const { signer, kind } = placement;
  const multiple = kind === 'multiple';
  return (
    <div className="@container/placement-banner shrink-0 px-4 pt-4 sm:px-6">
      <div className="mx-auto grid w-full max-w-[948px] grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-3 rounded-2xl border border-primary/25 bg-[color-mix(in_srgb,var(--card)_94%,var(--primary))] p-4 shadow-sm @min-[400px]/placement-banner:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-5">
        <span aria-hidden className={cn('mt-1.5 size-2.5 rounded-full opacity-75', signer.dotClassName)} />
        <div role="status" aria-live="polite" className="min-w-0">
          <p className="text-sm leading-snug text-primary sm:text-base">
            {t.rich(multiple ? 'multipleBanner' : 'singleBanner', {
              name: signer.label,
              strong: (content) => <strong className="font-semibold">{content}</strong>,
            })}
            {multiple && <span className="text-foreground/75"> · {t('placedCount', { count: signer.signatures.length })}</span>}
          </p>
          <p className="mt-1 text-sm leading-snug text-foreground/75 sm:text-base">
            {multiple ? t.rich('multipleBannerHelp', {
              done: (content) => <strong className="font-semibold text-primary">{content}</strong>,
              key: (content) => <kbd className="rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-[0.85em] font-semibold tracking-wide text-foreground/80">{content}</kbd>,
            }) : t('singleBannerHelp')}
          </p>
        </div>
        <Button type="button" variant={multiple ? 'default' : 'ghost'} className="col-start-2 h-10 gap-2 self-center justify-self-end rounded-xl px-4 font-semibold @min-[400px]/placement-banner:col-start-3 @min-[400px]/placement-banner:row-start-1 sm:text-base" onClick={onFinish}>
          {multiple && <Check aria-hidden className="size-4" />}{t(multiple ? 'done' : 'cancel')}
        </Button>
      </div>
    </div>
  );
}
