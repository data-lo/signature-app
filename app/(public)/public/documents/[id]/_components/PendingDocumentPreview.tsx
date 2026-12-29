'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

export default function PendingDocumentPreview({ onRefresh, isRefreshing, hasError }: {
  onRefresh: () => void;
  isRefreshing: boolean;
  hasError: boolean;
}) {
  const t = useTranslations('publicDocument.pendingPreview');

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 py-8 text-center">
      <h1 className="text-base font-semibold text-foreground">{t('title')}</h1>
      <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{t('description')}</p>
      {hasError && <p role="alert" className="text-sm text-destructive">{t('refreshError')}</p>}
      <Button type="button" variant="secondary" className="mt-3 min-w-36" isLoading={isRefreshing} loadingText={t('refreshing')} onClick={onRefresh}>
        {t('refresh')}
      </Button>
    </div>
  );
}
