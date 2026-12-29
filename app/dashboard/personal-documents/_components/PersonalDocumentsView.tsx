'use client';

import { useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/error-alert';
import { CardLoadingSkeleton } from '@/components/ui/card-loading-skeleton';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import UserInfoCard from './UserInfoCard';
import PasswordCard from './PasswordCard';

export default function PersonalDocumentsView() {
  const t = useTranslations('personalDocuments.view');
  const { data: user, isLoading, isError } = useCurrentUser();

  if (isLoading) {
    return (
      <div className="flex w-full flex-col gap-6">
        <CardLoadingSkeleton label={t('loading')} rows={4} footer />
        <div aria-hidden="true"><CardLoadingSkeleton label={t('loading')} rows={2} /></div>
      </div>
    );
  }

  if (isError || !user) {
    return (
      <ErrorAlert message={t('loadError')} />
    );
  }

  return (
    <div className="flex w-full flex-col items-center gap-6">
      <UserInfoCard user={user} />
      <PasswordCard />
    </div>
  );
}
