'use client';

import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { PlugZap } from 'lucide-react';

import { Button } from '@/components/ui/button';

/**
 * Pantalla para cuando no se pudieron resolver los permisos por un fallo de red o del backend.
 *
 * Es un estado recuperable, no un error: la sesión sigue siendo válida y la cuenta también, así
 * que lo que toca es reintentar, no cerrar sesión ni mandar a ninguna parte. `router.refresh()`
 * repite el render del layout en el servidor, que es exactamente lo que falló.
 */
export default function AuthorizationUnavailableView() {
  const t = useTranslations('navigation.authorizationUnavailable');
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-muted">
        <PlugZap className="size-7 text-muted-foreground" />
      </div>

      <div className="space-y-1">
        <h1 className="font-heading text-xl font-semibold text-foreground">
          {t('title')}
        </h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          {t('description')}
        </p>
      </div>

      <Button isLoading={pending} onClick={() => startTransition(() => router.refresh())}>{t('retry')}</Button>
    </div>
  );
}
