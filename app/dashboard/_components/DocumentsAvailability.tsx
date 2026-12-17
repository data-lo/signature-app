'use client';

import { useTranslations } from 'next-intl';
import { Files, ScanFace } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  shouldShowBiometricCredits,
} from '@/lib/biometric-credits';
import { useBillingAccess } from '@/lib/hooks/useBillingAccess';

const AVAILABILITY_BADGE_CLASS =
  'h-9 gap-2 rounded-lg border-border bg-card px-3 text-xs font-medium text-foreground shadow-xs';

export default function DocumentsAvailability() {
  const t = useTranslations('navigation.availability');
  const { data: billing } = useBillingAccess();
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 sm:shrink-0 sm:flex-nowrap">
      {billing && (
        <Badge
          variant="outline"
          className={AVAILABILITY_BADGE_CLASS}
        >
          <Files aria-hidden="true" className="size-4 text-primary" />
          {t('documents', { count: billing.credits.document.available })}
        </Badge>
      )}

      {billing && shouldShowBiometricCredits(billing) && (
        <Badge
          variant="outline"
          className={AVAILABILITY_BADGE_CLASS}
        >
          <ScanFace aria-hidden="true" className="size-4 text-primary" />
          {t('biometric', { count: billing.credits.biometric.available })}
        </Badge>
      )}

    </div>
  );
}
