import { INTL_LOCALE, type AppLocale } from '@/i18n/config';
import { useLocale, useTranslations } from 'next-intl';
import type { CurrentIdentityVerification } from '../_requests';

interface IdentityDetailDialogProps {
  data: CurrentIdentityVerification;
}

/**
 * Detalle de la validación, visible directamente dentro de la tarjeta: cuándo se validó y con qué
 * verificación.
 *
 * Ya no muestra el desglose de comprobaciones de Didit (lectura de la identificación, comparación
 * del rostro y prueba de vida): la historia "Ocultar información de tipo de validación DIDI en
 * Identidad y Firma" lo retiró de la pantalla. El backend lo sigue mandando en
 * `verification.checks`; este componente simplemente no lo lee, así que se ve igual con o sin ese
 * dato.
 */
export default function IdentityVerificationDetails({
  data,
}: IdentityDetailDialogProps) {
  const t = useTranslations('identity.details');
  const locale = useLocale();
  const notAvailable = t('notAvailable');
  return (
    <section aria-label={t('label')}>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <DetailRow
          label={t('verifiedAt')}
          value={formatDateTime(data.identityVerifiedAt, locale) ?? notAvailable}
        />
        <DetailRow
          label={t('verification')}
          value={data.verification?.id ?? notAvailable}
        />
      </dl>
    </section>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="break-all font-medium">{value}</dd>
    </>
  );
}

function formatDateTime(value: string | null, locale: AppLocale): string | null {
  if (!value) return null;

  return new Date(value).toLocaleString(INTL_LOCALE[locale], {
    dateStyle: 'long',
    timeStyle: 'short',
  });
}
