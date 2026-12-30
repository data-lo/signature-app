'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CircleAlert } from 'lucide-react';
import { getPendingOrganizationInvitation, invitationFromReturnTo, setPendingOrganizationInvitation } from '@/lib/pending-organization-invitation';
import { useInvitationPreview } from '../_hooks/useInvitationPreview';
import { cn } from '@/lib/utils';

export default function InvitationAuthNotice({ token, className }: { token?: string; className?: string }) {
  const t = useTranslations('auth.join');
  const [invitationToken, setInvitationToken] = useState<string | null>(null);
  useEffect(() => {
    const pending = token || invitationFromReturnTo(window.location.search) || getPendingOrganizationInvitation();
    if (pending) {
      setPendingOrganizationInvitation(pending);
      setInvitationToken(pending);
    }
  }, [token]);
  const { data } = useInvitationPreview(invitationToken);
  if (!data || data.status !== 'PENDING') return null;

  return (
    <div className={cn('mb-6 grid grid-cols-[auto_1fr] items-start gap-x-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm', className)}>
      <CircleAlert aria-hidden className="mt-0.5 size-4" />
      <p>{t.rich('invitedTo', { organizationName: data.organizationName.toLocaleUpperCase(), strong: (chunks) => <strong>{chunks}</strong> })}</p>
      <p className="col-start-2 mt-1 text-muted-foreground">{t('signInFirst')}</p>
    </div>
  );
}
