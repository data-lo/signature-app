import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/** Reserva el espacio de una tarjeta mientras se consultan sus datos. */
export function CardLoadingSkeleton({ label, rows = 3, footer = false, className }: {
  label: string;
  rows?: number;
  footer?: boolean;
  className?: string;
}) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className={cn('w-full overflow-hidden rounded-xl border border-border bg-card', className)}>
      <div aria-hidden="true" className="space-y-5 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="w-full space-y-2"><Skeleton className="h-5 w-44 max-w-full" /><Skeleton className="h-4 w-3/5" /></div>
          <Skeleton className="h-6 w-20 shrink-0" />
        </div>
        <div className="space-y-3">{Array.from({ length: rows }, (_, index) => <Skeleton key={index} className={index % 2 ? 'h-4 w-2/3' : 'h-4 w-4/5'} />)}</div>
      </div>
      {footer && <div aria-hidden="true" className="flex justify-between gap-3 border-t border-border bg-muted/30 px-5 py-4 sm:px-6"><Skeleton className="h-10 w-36" /><Skeleton className="h-10 w-28" /></div>}
    </div>
  );
}
