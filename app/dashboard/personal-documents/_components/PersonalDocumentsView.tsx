'use client';

import { useTranslations } from 'next-intl';
import { ErrorAlert } from '@/components/ui/error-alert';
import { Loader2 } from 'lucide-react';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import UserInfoCard from './UserInfoCard';
import PasswordCard from './PasswordCard';

export default function PersonalDocumentsView() {
  const t = useTranslations('personalDocuments.view');
  const { data: user, isLoading, isError } = useCurrentUser();

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        {t('loading')}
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
