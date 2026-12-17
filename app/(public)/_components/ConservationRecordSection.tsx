import type { MessageKey } from '@/lib/i18n/global-translator';
import { useLocale, useTranslations } from 'next-intl';
import { formatLongDateTime } from '@/lib/format-datetime';

import { InfoRow, VerificationSection } from './VerificationLayout';

/** Constancia NOM-151 emitida por el PSC (los mismos renglones que la hoja de evidencia). */
export interface ConservationRecord {
  tsaCertificate: string | null;
  serialNumber: string | null;
  /** ISO 8601 en UTC. */
  issuedAt: string | null;
}

/** Serie y emisión del certificado TSA embebido en la evidencia NOM-151. */
export interface IntegrityTsaCertificate {
  serialNumber: string;
  /** ISO 8601 en UTC. */
  issuedAt: string;
}

/** Título de la sección, el mismo en las dos pantallas públicas. */
export const CONSERVATION_RECORD_TITLE: MessageKey =
  'verification.conservation.title';

/** Textos de los estados sin constancia, compartidos con las pruebas de ambas pantallas. */
export const CONSERVATION_PENDING_MESSAGE: MessageKey =
  'verification.conservation.pending';
export const CONSERVATION_NOT_ISSUED_MESSAGE: MessageKey =
  'verification.conservation.notIssued';

/**
 * Sección «Constancia de conservación (NOM-151)» de las pantallas públicas: la vista pública de
 * un documento (`/public/documents/:id`) y la verificación por archivo (`/verify`).
 *
 * Sólo presenta: cada pantalla obtiene los datos y se los pasa. Distingue tres casos sin
 * presentar nunca el documento como inválido:
 *
 * - Con constancia: sus renglones (los vacíos se ocultan; hoy `tsaCertificate` y `serialNumber`
 *   llegan en null porque viajan dentro del token RFC 3161, ver `toConservationRecord` en
 *   signature-server). Las etiquetas son las de la tabla NOM-151 de la hoja de firmas.
 * - `sealingPending`: la constancia está en camino (el SAT no respondió al firmar); es temporal.
 * - Ninguna de las dos: el documento no tiene constancia de un PSC (sólo se sellan los de firma
 *   avanzada, y el sellado es best-effort).
 *
 * Aparte, si el backend extrajo el certificado TSA de la evidencia NOM-151 (`integrityTsaCertificate`),
 * se pintan su serie y su emisión; sólo cuando llegan los dos datos.
 *
 * @param props.conservationRecord - Constancia emitida, o `null`.
 * @param props.sealingPending - Si la constancia está pendiente de emitirse.
 * @param props.integrityTsaCertificate - Certificado TSA de la evidencia, o `null`.
 * @returns La sección de la constancia.
 *
 * @example
 * ```tsx
 * <ConservationRecordSection
 *   conservationRecord={data.conservationRecord}
 *   sealingPending={data.sealingPending}
 *   integrityTsaCertificate={data.integrityTsaCertificate}
 * />
 * ```
 */
export function ConservationRecordSection({
  conservationRecord,
  sealingPending,
  integrityTsaCertificate,
}: {
  conservationRecord: ConservationRecord | null;
  sealingPending: boolean;
  integrityTsaCertificate: IntegrityTsaCertificate | null;
}) {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <VerificationSection title={t(CONSERVATION_RECORD_TITLE)}>
      {conservationRecord ? (
        <div className="flex flex-col">
          <InfoRow
            label={t('verification.conservation.tsaCertificate')}
            value={conservationRecord.tsaCertificate}
            mono
          />
          <InfoRow
            label={t('verification.conservation.serialNumber')}
            value={conservationRecord.serialNumber}
            mono
          />
          <InfoRow
            label={t('verification.conservation.issued')}
            value={
              conservationRecord.issuedAt
                ? formatLongDateTime(conservationRecord.issuedAt, locale)
                : null
            }
          />
        </div>
      ) : sealingPending ? (
        <p className="text-sm text-muted-foreground">
          {t(CONSERVATION_PENDING_MESSAGE)}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t(CONSERVATION_NOT_ISSUED_MESSAGE)}
        </p>
      )}

      {integrityTsaCertificate && (
        <div className="mt-3 flex flex-col border-t border-border pt-3">
          <InfoRow
            label={t('verification.conservation.tsaSerial')}
            value={integrityTsaCertificate.serialNumber}
            mono
          />
          <InfoRow
            label={t('verification.conservation.tsaIssued')}
            value={formatLongDateTime(integrityTsaCertificate.issuedAt, locale)}
          />
        </div>
      )}
    </VerificationSection>
  );
}
