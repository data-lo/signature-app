import { cn } from '@/lib/utils';

/** Indicador compacto de avance para flujos guiados. */
export function StepProgress({ step, total, label }: { step: number; total: number; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-3">
      <p className="text-xs font-semibold tracking-widest text-primary">PASO {step} DE {total}</p>
      <div aria-hidden="true" className="flex gap-1">
        {Array.from({ length: total }, (_, index) => (
          <span key={index} className={cn('h-1.5 w-6 rounded-full', index < step ? 'bg-primary' : 'bg-muted')} />
        ))}
      </div>
    </div>
  );
}
