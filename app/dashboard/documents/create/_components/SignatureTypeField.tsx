'use client';

import type { MessageKey } from '@/lib/i18n/global-translator';
import { useTranslate } from '@/lib/i18n/use-translate';
import { useTranslations } from 'next-intl';
import { useController, type Control } from 'react-hook-form';
import { FormCheckbox } from '@/components/form/form-checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { FileLock, Info, PenTool, ScanFace, TriangleAlert } from 'lucide-react';
import { FieldError } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import SigningCredentialWarning from '@/components/signing/SigningCredentialWarning';
import { useSigningCredential } from '@/lib/hooks/useSigningCredential';
import {
  SIGNATURE_TYPE_DESCRIPTIONS,
  SIGNATURE_TYPE_OPTIONS,
} from '../_config/signature-type.config';
import type { CreateDocumentSignaturesFormValues } from '../_schemas';
import type { DocumentSignatureType } from '../_schemas';
import { Fragment } from 'react';

const OPTION_DETAILS: Record<DocumentSignatureType, { description: MessageKey; icon: typeof PenTool }> = {
  SIMPLE: { description: 'documentCreate.signatureTypes.SIMPLE.short', icon: PenTool },
  ADVANCED: { description: 'documentCreate.signatureTypes.ADVANCED.short', icon: FileLock },
  BIOMETRIC: { description: 'documentCreate.signatureTypes.BIOMETRIC.short', icon: ScanFace },
};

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
    <Fragment>
      <fieldset className="min-w-0 space-y-2" aria-describedby={fieldState.error ? 'signature-type-error' : undefined}>
        <legend className="mb-2 text-sm font-medium">{t('signatureTypes.legend')}</legend>
        {SIGNATURE_TYPE_OPTIONS.map(({ value, label: labelKey }) => {
          const label = tr(labelKey);
          const { icon: Icon, description } = OPTION_DETAILS[value];
          const selected = signatureType === value;
          return (
            <label key={value} className={cn('flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors hover:bg-muted/50', selected ? 'border-primary bg-primary/5' : 'border-border')}>
              <input
                ref={value === 'SIMPLE' ? field.ref : undefined}
                type="radio"
                name={field.name}
                value={value}
                checked={selected}
                onChange={() => field.onChange(value)}
                onBlur={field.onBlur}
                aria-label={label}
                className="mt-1 size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
              <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{label}</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">{tr(description)}</span>
              </span>
            </label>
          );
        })}
        {fieldState.error && <FieldError id="signature-type-error">{fieldState.error.message}</FieldError>}
      </fieldset>
      {signatureType && (
        <p role="status" className="text-sm leading-relaxed text-muted-foreground">
          {tr(SIGNATURE_TYPE_DESCRIPTIONS[signatureType])}
        </p>
      )}
      {signatureType === 'BIOMETRIC' && (
        <Alert className="border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription className="text-amber-900 dark:text-amber-200">
            {t('signatureTypes.biometricCharge')}
          </AlertDescription>
        </Alert>
      )}
      {showWarning && (
        <SigningCredentialWarning
          message={t('signatureTypes.simpleWarning')}
          actionLabel={t('signatureTypes.configureHere')}
        />
      )}
      {(signatureType === 'ADVANCED' || signatureType === 'BIOMETRIC') && (
        <FormCheckbox
          control={control}
          name="requiresTwoFactorAuth"
          label={
            <span className="flex items-center gap-1.5">
              {t('twoFactor.label')}
              <Tooltip>
                <TooltipTrigger
                  aria-label={t('twoFactor.helpLabel')}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <Info className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent>
                  {t('twoFactor.help')}
                </TooltipContent>
              </Tooltip>
            </span>
          }
        />
      )}
    </Fragment>
  );
}
