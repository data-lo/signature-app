import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export default function DocumentInfoBar({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      className={cn(
        '-mx-4 flex min-h-[52px] min-w-0 items-center border-b border-border bg-card px-6 py-1.5 md:-mx-8',
        className,
      )}
      {...props}
    />
  );
}
