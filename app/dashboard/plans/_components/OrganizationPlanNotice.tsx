'use client';

import { CircleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useOrganizationPlanAccess } from '@/lib/hooks/useOrganizationPlanAccess';

export default function OrganizationPlanNotice() {
  const t = useTranslations('navigation.planGuard');
  const access = useOrganizationPlanAccess();

  if (access !== 'locked') return null;

  return (
    <Alert className="mb-8 border-amber-300 bg-amber-50 text-amber-900 has-[>svg]:gap-x-2 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
      <CircleAlert aria-hidden />
      <AlertDescription className="text-amber-900 dark:text-amber-200">
        {t('withoutPlan')}
      </AlertDescription>
    </Alert>
  );
}
