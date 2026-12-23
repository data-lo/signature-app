'use client';

import { CircleCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ActiveSignaturePlacement } from './SignaturePlacementProvider';

export default function SignaturePlacementBanner({ placement, onFinish }: { placement: ActiveSignaturePlacement | null; onFinish: () => void }) {
  const t = useTranslations('documentCreate.placement');
  if (!placement) {
    return (
      <div
        role="status"
        className="flex w-full shrink-0 items-center gap-2.5 border-b border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800 sm:px-5 sm:text-base dark:border-green-800 dark:bg-green-950 dark:text-green-200"
      >
        <CircleCheck aria-hidden="true" className="size-[18px] shrink-0" />
        <p>
          <span>{t('allPlaced')}</span>{' '}{t('allPlacedHelp')}
        </p>
      </div>
    );
  }
  const { signer, kind } = placement;
  const multiple = kind === 'multiple';
  return (
    <div className="@container/placement-banner w-full shrink-0 border-b border-primary/20 bg-[color-mix(in_srgb,var(--card)_94%,var(--primary))]">
      <div className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 px-4 py-2.5 @min-[400px]/placement-banner:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-5">
        <span aria-hidden style={signer.colorStyle.dot} className={cn('mt-1.5 size-2.5 rounded-full opacity-75', signer.dotClassName)} />
        <div role="status" aria-live="polite" className="min-w-0 [overflow-wrap:anywhere]">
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
        <Button type="button" variant={multiple ? 'default' : 'ghost'} className="col-start-2 self-center justify-self-end @min-[400px]/placement-banner:col-start-3 @min-[400px]/placement-banner:row-start-1" onClick={onFinish}>
          {t(multiple ? 'done' : 'cancel')}
        </Button>
      </div>
    </div>
  );
}
