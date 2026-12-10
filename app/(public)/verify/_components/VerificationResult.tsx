import Link from 'next/link';

import { formatLongDateTime } from '@/lib/format-datetime';

import {
  InfoRow,
  VerificationAlert,
} from '@/app/(public)/_components/VerificationLayout';
import type {
  DocumentVerificationResult,
  VerificationStatus,
  VerifiedArtifactType,
} from '../_schemas';
import { VerifiedDocumentDetails } from './VerifiedDocumentDetails';

/**
 * Aviso de cada estado: variante del `VerificationAlert`, título y explicación.
 *
 * `hideBackendDetail` evita repetir el mensaje del servidor cuando la pantalla ya comunica
 * el resultado con un texto propio. Hoy todos lo ocultan: cada estado tiene un texto propio que
 * explica qué pasa con el archivo y qué hacer.
 */
const STATUS_COPY: Record<
  VerificationStatus,
  {
    variant: 'success' | 'warning' | 'error';
    title: string;
    message: string;
    hideBackendDetail?: boolean;
  }
> = {
  VALID: {
    variant: 'success',
    title: 'Documento verificado',
    message:
      'El archivo corresponde a un documento firmado en Firmalo que no ha sufrido alteraciones y cuenta con evidencia verificable.',
    hideBackendDetail: true,
  },
  COMPROMISED: {
    variant: 'error',
    title: 'El archivo fue modificado',
    message:
      'Este XML de auditoría corresponde a un documento de Firmalo, pero no coincide con la evidencia registrada: se alteró después de emitirse. Descarga de nuevo el XML desde la página pública del documento.',
    hideBackendDetail: true,
  },
  NOT_FOUND: {
    variant: 'warning',
    title: 'Sin evidencia registrada',
    message:
      'No se encontró evidencia en nuestra plataforma que permita verificar la autenticidad de este archivo. Revisa que sea el XML de auditoría o el PDF final original, sin cambios.',
    hideBackendDetail: true,
  },
  UNSUPPORTED_FILE: {
    variant: 'error',
    title: 'Formato no admitido',
    message:
      'Solo se puede verificar el XML de auditoría (.xml) o el PDF final firmado (.pdf).',
    hideBackendDetail: true,
  },
  INVALID_FILE: {
    variant: 'error',
    title: 'No se pudo procesar el archivo',
    message:
      'El archivo está dañado, vacío o no es un XML de auditoría ni un PDF final de Firmalo. Descárgalo de nuevo y vuelve a intentarlo.',
    hideBackendDetail: true,
  },
};

const ARTIFACT_TYPE_LABELS: Record<VerifiedArtifactType, string> = {
  AUDIT_XML: 'XML de auditoría',
  FINAL_DOCUMENT: 'PDF final',
};

/**
 * Resultado de la verificación, en la misma página: aviso del estado y, si llegó, el documento
 * vinculado.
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
 * @throws Nada.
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
  const copy = STATUS_COPY[result.status];
  const { document } = result;
  const isValidWithDocument = result.status === 'VALID' && !!document;

  return (
    <section
      aria-label="Resultado de la verificación"
      data-status={result.status}
      className="flex flex-col gap-4"
    >
      <VerificationAlert variant={copy.variant}>
        <span className="block font-medium">{copy.title}</span>
        <span className="block">{copy.message}</span>
        {result.message && !copy.hideBackendDetail && (
          <span className="mt-1 block opacity-90">{result.message}</span>
        )}
      </VerificationAlert>

      {isValidWithDocument && <VerifiedDocumentDetails document={document} />}

      {isValidWithDocument && (
        <section aria-labelledby="verification-details-title" className="space-y-4 border-t border-border pt-5">
          <h2 id="verification-details-title" className="text-base font-semibold">Detalle de la verificación</h2>
          <div className="flex flex-col">
            <InfoRow
              label="Archivo analizado"
              value={
                result.artifactType
                  ? ARTIFACT_TYPE_LABELS[result.artifactType]
                  : null
              }
            />
            <InfoRow
              label="Firmado el"
              value={
                document.signedAt ? formatLongDateTime(document.signedAt) : null
              }
            />
          </div>
          <Link
            href={`/public/documents/${document.id}`}
            className="mt-3 inline-block text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Ver la información pública del documento
          </Link>
        </section>
      )}

    </section>
  );
}
