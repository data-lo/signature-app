'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { FieldError as RHFFieldError } from 'react-hook-form';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { FormFieldShell, fieldDescriptionId, fieldErrorId } from './form-field';

interface TextFieldProps extends Omit<
  React.ComponentProps<typeof Input>,
  'required'
> {
  id: string;
  label: string;
  error?: RHFFieldError;
  /** Ayuda contextual debajo del campo, enlazada con `aria-describedby`. */
  description?: string;
  /**
   * Marca el campo como obligatorio: rótulo "Obligatorio" junto a la etiqueta y
   * `aria-required`. No usa el `required` nativo para no disparar la validación del navegador,
   * que se encimaría con la del esquema.
   */
  required?: boolean;
  /** Permite ocultar el indicador visual sin cambiar el estado accesible del campo. */
  showRequiredIndicator?: boolean;
}

/** Campo de texto o contraseña con etiqueta, ayuda y errores compartidos. */
function TextField({
  id,
  label,
  error,
  description,
  required,
  showRequiredIndicator = true,
  type,
  className,
  ...props
}: TextFieldProps) {
  const [showPassword, setShowPassword] = useState(false);
  const t = useTranslations('common.password');
  const isPassword = type === 'password';
  const describedBy = [props['aria-describedby'], description ? fieldDescriptionId(id) : undefined, error ? fieldErrorId(id) : undefined].filter(Boolean).join(' ') || undefined;

  const input = (
    <Input
      id={id}
      type={isPassword ? (showPassword ? 'text' : 'password') : type}
      aria-invalid={!!error}
      aria-required={required || undefined}
      {...props}
      aria-describedby={describedBy}
      className={cn('h-11 rounded-lg bg-card px-4 text-base md:text-base', isPassword && 'pr-12', className)}
    />
  );

  return (
    <FormFieldShell id={id} label={label} required={required && showRequiredIndicator} description={description} errorMessage={error?.message}>
      {isPassword ? <div className="relative">
        {input}
        <Button
          iconOnly
          type="button"
          variant="ghost"
          className="absolute top-1/2 right-0.5 -translate-y-1/2"
          data-password-toggle=""
          onClick={() => setShowPassword((prev) => !prev)}
          aria-label={showPassword ? t('hide') : t('show')}
        >
          {showPassword ? <EyeOff /> : <Eye />}
        </Button>
      </div> : input}
    </FormFieldShell>
  );
}

export { TextField };
