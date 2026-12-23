import { Button as ButtonPrimitive } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

// Todos los botones de acción comparten tipografía y altura mínima, incluso en tablas.
const buttonStyles = cva(
  [
    'group/button inline-flex max-w-full cursor-pointer items-center justify-center rounded-md border border-transparent bg-clip-padding text-center text-sm font-semibold whitespace-normal select-none',
    'transition-colors duration-150 motion-reduce:transition-none outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:focus-visible:ring-blue-300',
    'disabled:pointer-events-none disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 data-disabled:cursor-not-allowed data-disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/40',
    '[&>svg]:pointer-events-none [&>svg]:shrink-0 [&>svg]:size-4',
  ],
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground not-aria-disabled:hover:bg-primary-hover not-aria-disabled:active:bg-primary-hover',
        secondary:
          'border-primary/25 bg-primary/5 text-primary hover:bg-primary/10 aria-expanded:bg-primary/10 dark:border-blue-300/30 dark:bg-blue-300/10 dark:text-blue-200 dark:hover:bg-blue-300/20 dark:aria-expanded:bg-blue-300/20',
        outline:
          'border-input bg-card text-foreground hover:bg-muted aria-expanded:bg-muted',
        ghost:
          'text-foreground/75 not-aria-disabled:hover:bg-foreground/5 aria-expanded:bg-foreground/5',
        destructive:
          'bg-red-700 text-white hover:bg-red-800 focus-visible:ring-red-700 dark:focus-visible:ring-red-300',
        'destructive-outline':
          'border-red-700/30 text-red-700 hover:bg-red-50 dark:border-red-300/40 dark:text-red-300 dark:hover:bg-red-400/10',
        'destructive-ghost':
          'text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-400/10',
        segment:
          'text-foreground/75 hover:bg-foreground/5 aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm dark:aria-pressed:text-blue-200',
        whatsapp: 'bg-[#25D366] text-[#0b2e22] hover:bg-[#20bd5a]',
        link: 'text-primary underline-offset-4 hover:underline dark:text-blue-300',
      },
      size: {
        default: 'min-h-11 gap-2 px-4 py-2',
        icon: 'size-11 shrink-0',
        // Los controles dentro de un campo, chip o texto respetan la altura del contenedor.
        'icon-input': 'h-full w-11 shrink-0 rounded-l-none',
        'icon-inline': 'size-6 shrink-0',
        inline: 'gap-1 border-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

// Los enlaces de navegación usan las mismas reglas sin perder su semántica.
function buttonVariants(options?: Parameters<typeof buttonStyles>[0]) {
  return cn(buttonStyles(options));
}

type ButtonProps = ButtonPrimitive.Props & VariantProps<typeof buttonStyles>;

function Button({
  className,
  variant = 'default',
  size = 'default',
  ...props
}: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={buttonVariants({ variant, size, className })}
      {...props}
    />
  );
}

function ButtonLink({
  variant = 'default',
  size = 'default',
  className,
  ...props
}: React.ComponentProps<'a'> & VariantProps<typeof buttonStyles>) {
  return (
    <a
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={buttonVariants({ variant, size, className })}
      {...props}
    />
  );
}

export { Button, ButtonLink, buttonVariants, type ButtonProps };
