'use client';

import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

type StepState = 'done' | 'active' | 'blocked';

interface IdentityStepperProps {
  identity: StepState;
  signature: StepState;
}

/** Muestra el avance sin permitir saltarse un paso. */
export default function IdentityStepper({ identity, signature }: IdentityStepperProps) {
  const t = useTranslations('identity.stepper');
  return (
    <ol aria-label={t('label')} className="flex w-full flex-col items-start gap-3 text-sm font-medium text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
      {([
        { label: t('identity'), state: identity, number: 1 },
        { label: t('signature'), state: signature, number: 2 },
      ] as const).map((step, index) => (
        <li key={step.label} aria-current={step.state === 'active' ? 'step' : undefined} className="flex items-center gap-2">
          {index > 0 && <span aria-hidden className="mr-1 hidden h-px w-8 bg-border sm:block sm:w-10" />}
          <span aria-hidden className={cn('flex size-6 shrink-0 items-center justify-center rounded-full text-xs', step.state === 'done' ? 'bg-emerald-700 text-white' : step.state === 'active' ? 'bg-[#3a5895] text-white' : 'bg-[#e2e6ec] text-[#495667] dark:bg-[#374151] dark:text-[#e5e7eb]')}>
            {step.state === 'done' ? <Check className="size-4" strokeWidth={2.5} /> : step.number}
          </span>
          <span className={cn(step.state === 'active' && 'text-foreground')}>
            {step.label} <span className="sr-only">{t(`states.${step.state}`)}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
