'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { FieldError as RHFFieldError } from 'react-hook-form';
import { Eye, EyeOff } from 'lucide-react';
import { Field, FieldLabel, FieldError, FieldDescription } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PasswordInputProps
  extends Omit<React.ComponentProps<typeof Input>, 'type'> {
  id: string;
  label: string;
  error?: RHFFieldError;
  description?: string;
}

/**
 * Campo de contraseña con botón de mostrar/ocultar (Eye/EyeOff, ver historia
 * "Recuperación de Contraseña mediante Código de Verificación OTP") — componente
 * explícito y nombrado (a diferencia de un `type="password"` detectado implícitamente
 * en TextField), para poder reutilizarlo puntualmente donde se pida por nombre.
 */
function PasswordInput({
  id,
  label,
  error,
  description,
  className,
  ...props
}: PasswordInputProps) {
  const [showPassword, setShowPassword] = useState(false);
  const t = useTranslations('common.password');
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <Input
          id={id}
          type={showPassword ? 'text' : 'password'}
          aria-invalid={!!error}
          aria-describedby={description ? `${id}-description` : undefined}
          className={cn('pr-12', className)}
          {...props}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute inset-y-0 right-0 h-full w-11 rounded-l-none text-muted-foreground hover:bg-transparent hover:text-foreground"
          data-password-toggle=""
          onClick={() => setShowPassword((prev) => !prev)}
          aria-label={showPassword ? t('hide') : t('show')}
        >
          {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </Button>
      </div>
      {description && <FieldDescription id={`${id}-description`}>{description}</FieldDescription>}
      <FieldError errors={error ? [error] : undefined} />
    </Field>
  );
}

export { PasswordInput };
