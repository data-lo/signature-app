'use client';

import { useEffect, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Check, ChevronsUpDown, LogOut, Plus } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { persistLocale } from '@/components/i18n/locale-switcher';
import { isAppLocale } from '@/i18n/config';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { useSwitchActiveAccount } from '@/lib/hooks/useSwitchActiveAccount';
import { useLogout } from '@/lib/hooks/useLogout';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { cn } from '@/lib/utils';
import { labelFor } from './AccountSwitcher';
import CreateOrganizationModal from '@/app/dashboard/organization/create/_components/CreateOrganizationModal';

export default function SidebarProfile() {
  const t = useTranslations();
  const accountT = useTranslations('navigation.accountSwitcher');
  const router = useRouter();
  const locale = useLocale();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { data: user } = useCurrentUser();
  const accounts = useAuthStore((state) => state.accountsList) ?? [];
  const activeAccount = useAuthStore((state) => state.activeAccount);
  const { switchActiveAccount, isSwitching } = useSwitchActiveAccount();
  const logout = useLogout();
  useEffect(() => setMounted(true), []);

  const activeEntry = accounts.find((account) => account.id === activeAccount?.id);
  const name = mounted && user ? `${user.firstName} ${user.lastName}`.trim() : t('common.loading.generic');
  const initials = mounted && user ? `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase() : '';
  const selectedClass = 'bg-[#f2f4f8] text-[#304f8d] dark:bg-accent dark:text-accent-foreground';

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={name} title={name} render={<Button isLoading={isSwitching || logout.isPending} loadingText={isSwitching ? accountT('switching') : t('navigation.loggingOut')} variant="ghost" size="lg" fullWidth className="px-2 text-left [&>span]:w-full [&>span>span:first-child]:w-full [&>span>span:first-child]:justify-start group-data-[collapsible=icon]:px-2 group-data-[collapsible=icon]:[&>span>span:first-child]:justify-center" />}>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#304f8d] text-sm font-semibold text-white group-data-[collapsible=icon]:size-8">{initials}</span>
        <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
          <span className="block truncate text-sm font-semibold">{name}</span>
          <span className="block truncate text-xs text-[#767d89] dark:text-[#a6afbd]">{mounted && activeEntry ? labelFor(activeEntry, accountT) : accountT('account')}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-[#767d89] dark:text-[#a6afbd] group-data-[collapsible=icon]:hidden" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" sideOffset={8} className="w-72 max-w-[calc(100vw-2rem)] p-3">
        <p className="px-2 pb-2 pt-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{t('navigation.activeAccount')}</p>
        <div className="flex flex-col gap-1">
          {accounts.map((account) => (
            <DropdownMenuItem key={account.id} disabled={isSwitching} onClick={() => void switchActiveAccount(account)} className={cn(account.id === activeAccount?.id && selectedClass)}>
              <span className="min-w-0 flex-1 truncate">{labelFor(account, accountT)}</span>
              {account.id === activeAccount?.id && <Check className="size-4" aria-label={accountT('current')} />}
            </DropdownMenuItem>
          ))}
        </div>
        <DropdownMenuItem onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" />{accountT('createOrganization')}
        </DropdownMenuItem>
        <div className="my-2 h-px bg-border" />
        <div className="flex items-center justify-between gap-2 px-2 py-2 text-sm">
          <span>{t('navigation.language')}</span>
          <div role="group" aria-label={t('common.localeSwitcher.label')} className="flex rounded-lg bg-muted p-0.5">
            {(['es', 'en'] as const).map((option) => <Button size="sm" variant={locale === option ? 'soft' : 'ghost'} key={option} type="button" lang={option} aria-label={t(`common.localeSwitcher.${option}`)} aria-pressed={locale === option} disabled={pending} onClick={() => { if (isAppLocale(option) && option !== locale) { persistLocale(option); startTransition(() => router.refresh()); } }}>{option.toUpperCase()}</Button>)}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 px-2 py-2 text-sm">
          <span>{t('navigation.appearance')}</span>
          <div role="group" aria-label={t('common.theme.label')} className="flex rounded-lg bg-muted p-0.5">
            {(['light', 'dark'] as const).map((option) => <Button size="sm" variant={mounted && resolvedTheme === option ? 'soft' : 'ghost'} key={option} type="button" aria-pressed={mounted && resolvedTheme === option} onClick={() => setTheme(option)}>{t(`common.theme.${option}`)}</Button>)}
          </div>
        </div>
        <div className="my-2 h-px bg-border" />
        <DropdownMenuItem variant="destructive" disabled={logout.isPending} onClick={() => logout.mutate()}>
          <LogOut className="size-4" />{logout.isPending ? t('navigation.loggingOut') : t('navigation.logout')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <CreateOrganizationModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </>
  );
}
