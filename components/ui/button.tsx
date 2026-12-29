import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useContext, type ReactNode } from 'react';

import { cn } from '@/lib/utils';
import { ModalButtonContext } from '@/components/ui/modal-button-context';

const buttonStyles = cva(
  [
    'group/button inline-flex max-w-full cursor-pointer items-center justify-center rounded-md text-center font-button font-semibold normal-case tracking-normal select-none',
    'transition-all duration-150 motion-reduce:transition-none active:scale-[0.99] motion-reduce:active:scale-100',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2E4D8D]/35 focus-visible:ring-offset-1 focus-visible:ring-offset-background dark:focus-visible:ring-blue-300/70',
    'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45 aria-disabled:cursor-not-allowed aria-disabled:opacity-45 data-disabled:cursor-not-allowed data-disabled:opacity-45 aria-invalid:border-destructive aria-invalid:ring-destructive/40',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
        primary:
          'bg-[#2E4D8D] text-white hover:bg-[#243E73] active:bg-[#1D3360] shadow-[0_1px_2px_rgba(17,24,39,0.08)]',
        soft:
          'border border-[#C7D6EE] bg-[#F4F7FC] text-[#2E4D8D] hover:border-[#AEC4E8] hover:bg-[#E8EFFA] active:bg-[#dce7f8] dark:border-blue-300/30 dark:bg-blue-300/10 dark:text-blue-200 dark:hover:bg-blue-300/20',
        secondary:
          'border border-[#D1D5DB] bg-white text-[#374151] hover:border-[#9CA3AF] hover:bg-[#F9FAFB] hover:text-[#111827] active:bg-[#F3F4F6] dark:border-input dark:bg-card dark:text-foreground dark:hover:bg-muted dark:hover:text-foreground',
        ghost:
          'bg-transparent font-medium text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] active:bg-[#E5E7EB] aria-expanded:bg-[#F3F4F6] dark:text-gray-300 dark:hover:bg-muted dark:hover:text-white dark:aria-expanded:bg-muted',
        'danger-ghost':
          'bg-transparent font-medium text-[#6B7280] hover:bg-[#FEF2F2] hover:text-[#DC2626] active:bg-[#fee2e2] focus-visible:ring-[#DC2626]/30 dark:text-gray-300 dark:hover:bg-red-400/10 dark:hover:text-red-300',
        danger:
          'bg-[#DC2626] text-white hover:bg-[#B91C1C] active:bg-[#991B1B] shadow-[0_1px_2px_rgba(17,24,39,0.08)] focus-visible:ring-[#DC2626]/35 dark:focus-visible:ring-red-300/70',
      },
    size: {
        sm: 'h-8 px-3 text-[12.5px] gap-1.5 leading-tight [&_svg]:size-3.5',
        md: 'h-10 px-4 text-[13.5px] gap-2 leading-tight [&_svg]:size-4',
        lg: 'h-11 px-5 text-[14px] gap-2 leading-tight [&_svg]:size-4',
      },
      iconOnly: { true: 'aspect-square shrink-0 px-0' },
      fullWidth: { true: 'w-full' },
    },
    compoundVariants: [
      { iconOnly: true, variant: 'ghost', className: 'text-[#6B7280]' },
      { iconOnly: true, size: 'sm', className: 'w-8' },
      { iconOnly: true, size: 'md', className: 'w-10' },
      { iconOnly: true, size: 'lg', className: 'w-11' },
    ],
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

type StyleProps = VariantProps<typeof buttonStyles>;
export type ButtonVariant = NonNullable<StyleProps['variant']>;
export type ButtonSize = NonNullable<StyleProps['size']>;

function buttonVariants(options?: Parameters<typeof buttonStyles>[0]) {
  const { iconOnly, variant = iconOnly ? 'ghost' : 'primary', ...rest } = options ?? {};
  return cn(buttonStyles({ ...rest, variant, iconOnly }));
}

type ButtonProps = ButtonPrimitive.Props & StyleProps & {
  isLoading?: boolean;
  loadingText?: ReactNode;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fitLabel?: boolean;
};

function ProcessingLabel() {
  const t = useTranslations('common.actions');
  return t('processing');
}

function Button({
  className,
  iconOnly,
  fullWidth,
  variant = iconOnly ? 'ghost' : 'primary',
  size = 'md',
  isLoading,
  loadingText,
  leftIcon,
  rightIcon,
  fitLabel,
  children,
  disabled,
  title,
  ...props
}: ButtonProps) {
  const inModal = useContext(ModalButtonContext);
  return (
    <ButtonPrimitive
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={buttonVariants({ variant, size, iconOnly, fullWidth, className: cn(className, inModal && !iconOnly && 'w-fit flex-none') })}
      title={title ?? (iconOnly ? props['aria-label'] : undefined)}
      {...props}
      disabled={isLoading || disabled}
      aria-busy={isLoading || props['aria-busy']}
    >
      {iconOnly ? (isLoading ? <Loader2 className="animate-spin" aria-hidden /> : children ?? leftIcon) : isLoading === undefined ? (
        <>{leftIcon}{children}{rightIcon}</>
      ) : (
        <span className="relative grid min-w-0 items-center">
          <span aria-hidden={isLoading || undefined} className={cn('col-start-1 row-start-1 inline-flex min-w-0 items-center justify-center gap-2', isLoading && 'invisible')}>
            {leftIcon}{children}{rightIcon}
          </span>
          <span aria-hidden={!isLoading || undefined} className={cn('col-start-1 row-start-1 inline-flex items-center justify-center gap-2', !isLoading && 'invisible', (fitLabel || inModal) && !isLoading && 'absolute')}>
            <Loader2 className="animate-spin" aria-hidden />
            {loadingText ?? <ProcessingLabel />}
          </span>
        </span>
      )}
    </ButtonPrimitive>
  );
}

function ButtonLink({
  iconOnly,
  fullWidth,
  variant = iconOnly ? 'ghost' : 'primary',
  size = 'md',
  className,
  title,
  ...props
}: React.ComponentProps<'a'> & StyleProps) {
  return (
    <a
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={buttonVariants({ variant, size, iconOnly, fullWidth, className })}
      title={title ?? (iconOnly ? props['aria-label'] : undefined)}
      {...props}
    />
  );
}

export { Button, ButtonLink, buttonVariants, type ButtonProps };
