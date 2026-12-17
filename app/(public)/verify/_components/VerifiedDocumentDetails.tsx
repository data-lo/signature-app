'use client';

import type { MessageKey } from '@/lib/i18n/global-translator';
import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';

import {
  CONSERVATION_RECORD_TITLE,
  ConservationRecordSection,
} from '@/app/(public)/_components/ConservationRecordSection';
import { DocumentInfoSection } from '@/app/(public)/_components/DocumentInfoSection';
import { VerificationSection } from '@/app/(public)/_components/VerificationLayout';

import { useVerifiedDocumentDetails } from '../_hooks/useVerifiedDocumentDetails';

/** Aviso si no se pudo consultar la constancia: no dice que la verificación falló, porque no falló. */
export const CONSERVATION_UNAVAILABLE_MESSAGE: MessageKey =
  'verification.conservation.unavailable';

/**
 * «Información del documento» y «Constancia de conservación» de un archivo verificado, con las
 * mismas secciones compartidas que la vista pública del documento.
 *
 * Esta pantalla obtiene los datos (`useVerifiedDocumentDetails`, el mismo recurso público que la
 * vista del documento) y los pasa a las secciones. Mientras llegan, o si la consulta falla, la
 * información del documento se pinta con lo que ya trajo la verificación (identificador y nombre)
 * y la constancia muestra su estado —consultando o no disponible— sin presentar la verificación
 * como fallida.
 *
 * @param props.document - Documento vinculado que devolvió la verificación.
 * @returns Las dos secciones.
 *
 * @example
 * ```tsx
 * <VerifiedDocumentDetails document={{ id: 'doc-1', fileName: 'contrato.pdf' }} />
 * ```
 */
export function VerifiedDocumentDetails({
  document,
}: {
  document: { id: string; fileName?: string | null };
}) {
  const t = useTranslations();
  const { data, isPending, isError } = useVerifiedDocumentDetails(document.id);

  if (data) {
    return (
      <>
        <DocumentInfoSection document={data} unboxed />
        <ConservationRecordSection
          conservationRecord={data.conservationRecord}
          sealingPending={data.sealingPending}
          integrityTsaCertificate={data.integrityTsaCertificate}
        />
      </>
    );
  }

  return (
    <>
      <DocumentInfoSection
        document={{ id: document.id, fileName: document.fileName ?? null }}
        unboxed
      />
      <VerificationSection title={t(CONSERVATION_RECORD_TITLE)}>
        {isPending && !isError ? (
          <p
            role="status"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {t('verification.conservation.loading')}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t(CONSERVATION_UNAVAILABLE_MESSAGE)}
          </p>
        )}
      </VerificationSection>
    </>
  );
}
