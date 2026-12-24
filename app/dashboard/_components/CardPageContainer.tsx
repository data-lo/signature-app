import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Ancho común de las pantallas basadas en tarjetas. */
export default function CardPageContainer({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('mx-auto w-full max-w-6xl', className)} {...props} />;
}
