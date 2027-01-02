'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/button';
import { ActionFooter } from '@/components/ui/action-footer';
import { TextField } from '@/components/form/text-field';
import { Skeleton } from '@/components/ui/skeleton';
import { Info } from 'lucide-react';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { getAccountsCatalogRequest } from '@/lib/api/accounts';
import { switchActiveAccountAction } from '@/app/server-actions/accounts/switch-active-account.server-action';
import { clearPendingOrganizationInvitation } from '@/lib/pending-organization-invitation';
import { useInvitationPreview } from '../_hooks/useInvitationPreview';
import { useAcceptInvitation } from '../_hooks/useAcceptInvitation';

export default function JoinView({ token }: { token: string | null }) {
  const t = useTranslations('auth.join');
  const router = useRouter();
  const { data: invitation, isLoading, isError } = useInvitationPreview(token);
  const userQuery = useCurrentUser();
  const acceptInvitation = useAcceptInvitation();

  function goToPanel() {
    clearPendingOrganizationInvitation();
    router.push('/dashboard/documents');
  }

  function confirmInvitation() {
    if (!token || !userQuery.data?.taxId || !invitation) return;
    acceptInvitation.mutate({ token, taxId: userQuery.data.taxId }, {
      onSuccess: async () => {
        clearPendingOrganizationInvitation();
        try {
          const accounts = await getAccountsCatalogRequest();
          const account = accounts.find((entry) => entry.organizationId === invitation.organizationId);
          if (account) {
            const result = await switchActiveAccountAction(account.id);
            if (!result.ok) toast.error(result.message);
          } else {
            toast.error(t('switchAccountError'));
          }
        } catch {
          toast.error(t('switchAccountError'));
        }
        router.push('/dashboard/documents');
        router.refresh();
      },
    });
  }

  if (token && (isLoading || userQuery.isLoading)) {
    return (
      <div className="w-full" role="status" aria-label={t('loading')}>
        <Skeleton className="h-10 w-3/4" />
        <div className="mt-6 flex flex-col gap-6" aria-hidden="true">
          <Skeleton className="h-4 w-4/5" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-11 w-full" />
          </div>
          <Skeleton className="h-20 w-full" />
          <div className="flex gap-3">
            <Skeleton className="h-10 w-28" />
            <Skeleton className="h-10 w-24" />
          </div>
        </div>
      </div>
    );
  }

  let title: React.ReactNode;
  let content: React.ReactNode;
  if (!token) {
    title = t('invalidLink.title');
    content = t('invalidLink.description');
  } else if (isError || !invitation) {
    title = t('notFound.title');
    content = t('notFound.description');
  } else if (invitation.status === 'EXPIRED' || invitation.status === 'ACCEPTED') {
    const key = invitation.status === 'EXPIRED' ? 'expired' : 'accepted';
    title = t(`${key}.title`);
    content = t.rich(`${key}.description`, { organizationName: invitation.organizationName.toLocaleUpperCase(), strong: (chunks) => <strong>{chunks}</strong> });
  } else {
    title = t('joinOrganization', { organizationName: invitation.organizationName.toLocaleUpperCase() });
    content = userQuery.isError || !userQuery.data ? t('userLoadError') : !userQuery.data.taxId ? t('missingTaxId') : (
      <div className="flex flex-col gap-6">
        <p className="text-sm text-muted-foreground">{t('invitationSentTo', { email: invitation.email })}</p>
        <TextField id="invitation-account-rfc" label={t('taxIdForm.label')} value={userQuery.data.taxId} readOnly />
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          <p>{t('existingUser.privacyNotice')}</p>
        </div>
        <ActionFooter>
          <Button type="button" variant="ghost" disabled={acceptInvitation.isPending} onClick={goToPanel}>{t('goToPanel')}</Button>
          <Button type="button" fitLabel isLoading={acceptInvitation.isPending} loadingText={t('existingUser.joining')} onClick={confirmInvitation}>{t('existingUser.join')}</Button>
        </ActionFooter>
      </div>
    );
  }

  return (
    <div className="w-full">
      <h2 className="text-3xl font-bold tracking-tight sm:text-[32px]">{title}</h2>
      {content && <div className="mt-6 text-sm text-muted-foreground">{content}</div>}
      {token && !isLoading && (!invitation || invitation.status !== 'PENDING' || userQuery.isError || !userQuery.data?.taxId) && (
        <div className="mt-6"><Button type="button" variant="ghost" onClick={goToPanel}>{t('goToPanel')}</Button></div>
      )}
    </div>
  );
}
