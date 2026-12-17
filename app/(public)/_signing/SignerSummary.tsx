'use client';

import type { MessageKey } from '@/lib/i18n/global-translator';
import { useTranslations } from 'next-intl';
import { CheckCircle2, FileSignature } from 'lucide-react';
import { useSigningSession } from './SigningSessionProvider';
import type { SignatureFlowType, SigningSession } from './signing-session';

/** Cómo se nombra cada tipo de firma frente al firmante. */
export const SIGNATURE_FLOW_LABELS: Record<SignatureFlowType, MessageKey> = {
  SIMPLE: 'publicSigning.flows.SIMPLE',
  ADVANCED: 'publicSigning.flows.ADVANCED',
  BIOMETRIC: 'publicSigning.flows.BIOMETRIC',
};

interface SignerSummaryProps {
  session: SigningSession;
}

/**
 * Qué se va a firmar y con qué tipo de firma, arriba del flujo. Sólo muestra lo que resolvió el
 * backend; no hay nada editable. El correo enmascarado no va aquí: lo muestra el paso del código,
 * que es donde importa.
 *
 * @param props.session - Sesión activa.
 * @returns El resumen, o `null` si no se conoce el documento (de regreso de Didit).
 *
 * @example
 * ```tsx
 * <SignerSummary session={session} />
 * ```
 */
export default function SignerSummary({ session }: SignerSummaryProps) {
  const t = useTranslations();
  const { result } = useSigningSession();
  const { document, signature } = session;
  if (!document.name) return null;

  return (
    <section
      aria-label={t('publicSigning.summary')}
      className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border bg-background px-4 py-3"
    >
      <FileSignature className="size-5 text-muted-foreground" aria-hidden />
      <p className="min-w-0 flex-1 break-words text-sm font-medium">
        {t('publicSigning.aboutToSign', { documentName: document.name })}
      </p>
      {signature.type && (
        <p className="text-xs text-muted-foreground">
          {t('publicSigning.method', { method: t(SIGNATURE_FLOW_LABELS[signature.type]) })}
        </p>
      )}
      {result && (
        <p className="flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="size-4" aria-hidden />
          {t('publicSigning.signatureRecorded')}
        </p>
      )}
    </section>
  );
}
