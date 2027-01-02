import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function ActionFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-2 border-t border-[#EEF0F4] pt-4 dark:border-border [&>*:only-child]:ml-auto',
        className,
      )}
      {...props}
    />
  );
}
