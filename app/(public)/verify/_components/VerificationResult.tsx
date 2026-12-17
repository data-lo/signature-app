import type { MessageKey } from '@/lib/i18n/global-translator';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';

import { formatLongDateTime } from '@/lib/format-datetime';

import {
  InfoRow,
  VerificationAlert,
  VerificationSection,
} from '@/app/(public)/_components/VerificationLayout';
import type {
  DocumentVerificationResult,
  VerificationStatus,
} from '../_schemas';
import { VerifiedDocumentDetails } from './VerifiedDocumentDetails';

/**
 * Aviso de cada estado: variante del `VerificationAlert`, título y explicación.
 *
 * `hideBackendDetail` evita repetir el mensaje del servidor cuando la pantalla ya comunica
 * el resultado con un texto propio.
 */
const STATUS_COPY: Record<
  VerificationStatus,
  {
    variant: 'success' | 'warning' | 'error';
    title: MessageKey;
    message: MessageKey;
    hideBackendDetail?: boolean;
  }
> = {
  VALID: {
    variant: 'success',
    title: 'verification.status.VALID.title',
    message: 'verification.status.VALID.message',
    hideBackendDetail: true,
  },
  INVALID: {
    variant: 'error',
    title: 'verification.status.INVALID.title',
    message: 'verification.status.INVALID.message',
  },
  NOT_FOUND: {
    variant: 'warning',
    title: 'verification.status.NOT_FOUND.title',
    message: 'verification.status.NOT_FOUND.message',
    hideBackendDetail: true,
  },
  PENDING: {
    variant: 'warning',
    title: 'verification.status.PENDING.title',
    message: 'verification.status.PENDING.message',
  },
  ERROR: {
    variant: 'error',
    title: 'verification.status.ERROR.title',
    message: 'verification.status.ERROR.message',
  },
};

const FILE_TYPE_LABELS = {
  AUDIT_XML: 'verification.fileTypes.AUDIT_XML',
  FINAL_PDF: 'verification.fileTypes.FINAL_PDF',
} as const satisfies Record<string, MessageKey>;

/**
 * Resultado de la verificación, en la misma página: aviso del estado y, si llegaron, el documento
 * vinculado y la evidencia.
 *
 * En un `VALID` con documento vinculado se muestran, además, «Información del documento» y
 * «Constancia de conservación» con las secciones compartidas de la vista pública
 * (`VerifiedDocumentDetails`). En cualquier otro estado no se pinta nada del documento: el
 * resultado se reemplaza entero en cada verificación, así que nunca quedan datos de una anterior.
 *
 * El texto del aviso es nuestro y siempre el mismo por estado; el `message` del backend sólo se
 * agrega como detalle. Los renglones vacíos se ocultan (ver `InfoRow`).
 *
 * @param props.result - Respuesta del backend.
 * @returns Las tarjetas del resultado.
 *
 * @example
 * ```tsx
 * {result && <VerificationResult result={result} />}
 * ```
 */
export function VerificationResult({
  result,
}: {
  result: DocumentVerificationResult;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const copy = STATUS_COPY[result.status];
  const { document, evidence } = result;
  const isValidWithDocument = result.status === 'VALID' && !!document;
  const hasEvidence =
    !!evidence &&
    !!(
      evidence.verificationRecordDigest ||
      evidence.signedHash ||
      evidence.sealedAt
    );

  return (
    <section
      aria-label={t('verification.result.label')}
      data-status={result.status}
      className="flex flex-col gap-4"
    >
      <VerificationAlert variant={copy.variant}>
        <span className="block font-medium">{t(copy.title)}</span>
        <span className="block">{t(copy.message)}</span>
        {result.message && !copy.hideBackendDetail && (
          <span className="mt-1 block opacity-90">{result.message}</span>
        )}
      </VerificationAlert>

      {isValidWithDocument && <VerifiedDocumentDetails document={document} />}

      {isValidWithDocument && (
        <section aria-labelledby="verification-details-title" className="space-y-4 border-t border-border pt-5">
          <h2 id="verification-details-title" className="text-base font-semibold">{t('verification.result.details')}</h2>
          <div className="flex flex-col">
            <InfoRow
              label={t('verification.result.fileAnalyzed')}
              value={result.fileType ? t(FILE_TYPE_LABELS[result.fileType]) : null}
            />
            <InfoRow
              label={t('verification.result.signedAt')}
              value={
                document.signedAt ? formatLongDateTime(document.signedAt, locale) : null
              }
            />
          </div>
          <Link
            href={`/public/documents/${document.id}`}
            className="mt-3 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            {t('verification.result.viewPublicInformation')}
          </Link>
        </section>
      )}

      {hasEvidence && (
        <VerificationSection
          title={t('verification.result.evidence')}
          description={t('verification.result.evidenceDescription')}
        >
          <div className="flex flex-col">
            <InfoRow
              label={t('verification.result.auditDigest')}
              value={evidence.verificationRecordDigest}
              mono
            />
            <InfoRow
              label={t('verification.result.pdfDigest')}
              value={evidence.signedHash}
              mono
            />
            <InfoRow
              label={t('verification.result.sealedAt')}
              value={
                evidence.sealedAt ? formatLongDateTime(evidence.sealedAt, locale) : null
              }
            />
          </div>
        </VerificationSection>
      )}
    </section>
  );
}
