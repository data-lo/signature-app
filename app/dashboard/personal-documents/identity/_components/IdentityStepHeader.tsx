import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface IdentityStepHeaderProps {
  step: 1 | 2;
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  status?: ReactNode;
  muted?: boolean;
}

/** Encabezado común de las dos tarjetas del recorrido de firma. */
export default function IdentityStepHeader({
  step,
  icon,
  title,
  description,
  status,
  muted = false,
}: IdentityStepHeaderProps) {
  const t = useTranslations('identity.stepHeader');
  return (
    <div className="flex items-start gap-3 sm:gap-4">
      <div
        className={cn(
          'flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#edf1f8] text-[#3a5895] dark:bg-primary/15 dark:text-primary',
          muted && 'bg-muted text-muted-foreground dark:bg-muted dark:text-muted-foreground',
        )}
        aria-hidden
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#3a5895] dark:text-primary">
          {t('stepOf', { step, total: 2 })}
        </p>
        <h2 className={cn('text-base font-semibold leading-snug', muted && 'text-muted-foreground')}>
          {title}
        </h2>
        {description && <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {status && <div className="shrink-0">{status}</div>}
    </div>
  );
}
