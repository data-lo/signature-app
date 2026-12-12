'use client';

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

/**
 * Aviso que aparece al elegir firma Simple sin tener la credencial lista.
 *
 * No impide seguir: el documento se crea igual y puede salir a firmar. Lo que advierte es que
 * quien lo está creando no va a poder firmarlo él mismo hasta configurar su identidad y su
 * firma — algo que sólo importa si además se incluye como firmante, pero que conviene saber
 * antes de mandar la solicitud y no al intentar firmar.
 */
const SIMPLE_SIGNATURE_WARNING =
  'Para firmar documentos es necesario configurar tu identidad y firma.';

const OPTION_DETAILS: Record<DocumentSignatureType, { description: string; icon: typeof PenTool }> = {
  SIMPLE: { description: 'Firma registrada y verificación de identidad.', icon: PenTool },
  ADVANCED: { description: 'Certificado y llave privada del SAT.', icon: FileLock },
  BIOMETRIC: { description: 'Prueba de vida y reconocimiento facial.', icon: ScanFace },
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
        <legend className="mb-2 text-sm font-medium">Tipo de firma</legend>
        {SIGNATURE_TYPE_OPTIONS.map(({ value, label }) => {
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
                <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">{description}</span>
              </span>
            </label>
          );
        })}
        {fieldState.error && <FieldError id="signature-type-error">{fieldState.error.message}</FieldError>}
      </fieldset>
      {signatureType && (
        <p role="status" className="text-sm leading-relaxed text-muted-foreground">
          {SIGNATURE_TYPE_DESCRIPTIONS[signatureType]}
        </p>
      )}
      {signatureType === 'BIOMETRIC' && (
        <Alert className="border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription className="text-amber-900 dark:text-amber-200">
            Se descontará 1 firma biométrica de tu saldo por cada firmante.
          </AlertDescription>
        </Alert>
      )}
      {showWarning && (
        <SigningCredentialWarning
          message={SIMPLE_SIGNATURE_WARNING}
          actionLabel="Configura aquí."
        />
      )}
      {(signatureType === 'ADVANCED' || signatureType === 'BIOMETRIC') && (
        <FormCheckbox
          control={control}
          name="requiresTwoFactorAuth"
          label={
            <span className="flex items-center gap-1.5">
              Código de seguridad
              <Tooltip>
                <TooltipTrigger
                  aria-label="¿Qué significa 'Código de seguridad'?"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <Info className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent>
                  Antes de firmar, cada participante deberá ingresar el código de verificación que enviaremos a su correo electrónico.
                </TooltipContent>
              </Tooltip>
            </span>
          }
        />
      )}
    </Fragment>
  );
}
