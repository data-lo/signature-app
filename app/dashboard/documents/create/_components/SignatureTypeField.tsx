'use client';

import { useTranslate } from '@/lib/i18n/use-translate';
import { useTranslations } from 'next-intl';
import { useController, type Control } from 'react-hook-form';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { FieldError } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import SigningCredentialWarning from '@/components/signing/SigningCredentialWarning';
import { useSigningCredential } from '@/lib/hooks/useSigningCredential';
import {
  SIGNATURE_TYPE_DESCRIPTIONS,
  SIGNATURE_TYPE_OPTIONS,
} from '../_config/signature-type.config';
import type { CreateDocumentSignaturesFormValues } from '../_schemas';

/**
 * Selector del tipo de firma exigido a TODO el documento (historia "Selección de tipo de firma al
 * crear documentos"). Reemplaza al checkbox "¿Requiere firma avanzada (FIEL)?" que vivía en cada
 * firmante: al ser una sola decisión del documento, la combinación de tipos entre firmantes —un
 * tercer flujo mixto que ningún proceso de firma implementa— deja de ser expresable.
 *
 * Simple y Avanzada están siempre disponibles, incluso sin credencial configurada: elegir firma
 * Simple es una decisión sobre cómo firmarán los participantes, no sobre lo que el creador puede
 * hacer hoy.
 *
 * Biométrica está disponible al crear documentos y, como Avanzada, permite elegir si se pide
 * el código de seguridad.
 */
export default function SignatureTypeField({
  control,
}: {
  control: Control<CreateDocumentSignaturesFormValues>;
}) {
  const t = useTranslations('documentCreate');
  const tr = useTranslate();
  const { field, fieldState } = useController({ control, name: 'signatureType' });
  const signatureType = field.value;
  const { isLoading, canSignWithSimpleSignature } = useSigningCredential();

  /**
   * Mientras el perfil no llega no se afirma nada: mostrar el aviso "por si acaso" se lo pondría
   * delante a usuarios que sí tienen su credencial lista, y desaparecería solo un instante
   * después.
   */
  const showWarning =
    signatureType === 'SIMPLE' && !isLoading && !canSignWithSimpleSignature;

  return (
    <>
      <fieldset className="min-w-0" aria-describedby={fieldState.error ? 'signature-type-error' : undefined}>
        <legend className="sr-only">{t('signatureTypes.legend')}</legend>
        <div className="divide-y divide-border/70 rounded-xl border border-border">
          {SIGNATURE_TYPE_OPTIONS.map(({ value, label: labelKey }) => {
            const id = `signature-type-${value.toLowerCase()}`;
            const selected = signatureType === value;
            const biometric = value === 'BIOMETRIC';
            return (
              <div
                key={value}
                className={cn(
                  'relative flex items-start gap-3.5 px-4 py-3.5 transition-colors first:rounded-t-xl last:rounded-b-xl sm:px-5 sm:py-4',
                  selected ? 'bg-primary/5' : 'hover:bg-muted/40',
                )}
              >
                {selected && <span aria-hidden="true" className="absolute inset-y-0 start-0 w-[3px] bg-primary" />}
                <input
                  id={id}
                  ref={value === 'SIMPLE' ? field.ref : undefined}
                  type="radio"
                  name={field.name}
                  value={value}
                  checked={selected}
                  onChange={() => field.onChange(value)}
                  onBlur={field.onBlur}
                  aria-describedby={`${id}-description${biometric ? ` ${id}-credit` : ''}`}
                  className="relative z-10 mt-0.5 size-[18px] shrink-0 cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <label
                        htmlFor={id}
                        className={cn('cursor-pointer text-sm font-semibold after:absolute after:inset-0', selected ? 'text-primary' : 'text-foreground')}
                      >
                        {tr(labelKey)}
                      </label>
                      {biometric && (
                        <Popover>
                          <PopoverTrigger
                            type="button"
                            openOnHover
                            aria-label={t('signatureTypes.biometricInfo')}
                            render={<Button iconOnly aria-label={t('signatureTypes.biometricInfo')} variant="ghost" size="sm" className="relative z-10" />}
                          >
                            <Info aria-hidden="true" className="size-4" />
                          </PopoverTrigger>
                          <PopoverContent align="center" side="top" className="w-64 max-w-[calc(100vw-2rem)] rounded-xl bg-foreground p-3 text-xs leading-relaxed text-background">
                            {tr(SIGNATURE_TYPE_DESCRIPTIONS.BIOMETRIC)}
                          </PopoverContent>
                        </Popover>
                      )}
                    </div>
                    {biometric && (
                      <Badge id={`${id}-credit`} variant="warning" className="rounded-full px-2.5 text-[11px]">
                        {t('signatureTypes.biometricCredit')}
                      </Badge>
                    )}
                  </div>
                  <p id={`${id}-description`} className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
                    {t(`signatureTypes.${value}.short`)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
        {fieldState.error && <FieldError omitFinalPeriod id="signature-type-error">{fieldState.error.message}</FieldError>}
      </fieldset>
      {showWarning && (
        <SigningCredentialWarning
          message={t('signatureTypes.simpleWarning')}
          actionLabel={t('signatureTypes.configureHere')}
        />
      )}
    </>
  );
}
