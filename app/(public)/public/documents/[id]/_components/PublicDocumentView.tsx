'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';
import { PdfLoadingPlaceholder } from '@/components/pdf/PdfDocumentStatus';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DocumentStatus, ParticipantRole, ParticipantStatus } from '@/lib/enums/document';
import DocumentParticipantsCard from '@/app/dashboard/documents/[documentId]/_components/DocumentParticipantsCard';
import { usePublicDocument } from '../_hooks/usePublicDocument';
import { useHighlightedSigner } from '../_hooks/useHighlightedSigner';
import type { PublicDocumentView as PublicDocumentViewData } from '../_requests';
import ConservationCard from './ConservationCard';
import SignerEvidenceDialog from './SignerEvidenceDialog';
import PublicDocumentHeader from './PublicDocumentHeader';
import PendingDocumentPreview from './PendingDocumentPreview';

// react-pdf necesita el DOM (`DOMMatrix`), así que se carga solo en cliente igual que los demás
// visores del proyecto. Con un `import` estático, pdfjs se evaluaba durante el SSR de esta página
// —que ocurre aunque el componente sea 'use client'— y reventaba con `ReferenceError: DOMMatrix is
// not defined` ANTES de renderizar nada: la ruta devolvía 500 para cualquier documento, incluso
// para los estatus que ni siquiera llegan a montar el visor. Importa porque esta es la página a la
// que apunta el QR impreso en la hoja de firmas de cada documento firmado.
const PublicPdfViewer = dynamic(() => import('./PublicPdfViewer'), {
  ssr: false,
  loading: () => <PdfLoadingPlaceholder />,
});

interface PublicDocumentViewProps {
  documentId: string;
}

function StatusCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{description}</p>
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Contenedor con el visor y la información del documento, apilados en teléfonos.
 *
 * @param props.children - Secciones de la pantalla.
 * @returns La página con el visor y las secciones.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * <VerificationPage document={data}>…</VerificationPage>
 * ```
 */
function VerificationPage({
  document,
  children,
}: {
  document: PublicDocumentViewData;
  children: React.ReactNode;
}) {
  const t = useTranslations('publicDocument');
  return (
    <div className="min-h-screen bg-muted">
      <h1 className="sr-only">{document.fileName}</h1>
      <PublicDocumentHeader document={document} />
      <div className="grid min-w-0 grid-cols-1 gap-6 px-4 py-6 md:px-8 lg:grid-cols-[minmax(0,60fr)_minmax(0,40fr)] lg:items-start">
        <section aria-label={t(document.isCompleted ? 'completed.signedDocument' : 'document')} className="min-w-0">
          <div className="h-[75vh] overflow-hidden rounded-xl border border-border bg-card lg:h-[calc(100vh-3rem)]">
            {document.secureUrl ? <PublicPdfViewer file={document.secureUrl} fileName={document.fileName} /> : <p className="flex h-full items-center justify-center px-6 text-center text-sm text-muted-foreground">{t('viewerUnavailable')}</p>}
          </div>
        </section>
        <aside aria-label={t('title')} className="flex min-w-0 flex-col gap-4 lg:h-[calc(100vh-3rem)] lg:overflow-y-auto lg:pr-1">
        {children}
        </aside>
      </div>
    </div>
  );
}

/**
 * Documento todavía pendiente de firmas: tarjeta con los firmantes requeridos.
 *
 * Nada más, y es deliberado (ver historia "Actualizar vista pública de verificación de documentos
 * según estado y tipo de firma"): mientras la firma no se completa no hay evidencia que constatar,
 * y esta URL no pide sesión. El backend tampoco manda el resto — aquí no se está ocultando algo
 * que sí haya llegado.
 *
 * @param props.data - Respuesta pública del documento, con `isCompleted` en false.
 * @param props.highlightedSignerId - Firmante que señala el QR, o null.
 * @returns La pantalla de verificación pendiente.
 *
 * @throws Nada.
 *
 * @example
 * ```tsx
 * <PendingVerification data={data} highlightedSignerId={null} />
 * ```
 */
function PendingVerification({
  data,
  highlightedSignerId,
}: {
  data: PublicDocumentViewData;
  highlightedSignerId: string | null;
}) {
  return (
    <VerificationPage document={data}>
      <PublicSigners data={data} highlightedSignerId={highlightedSignerId} />
    </VerificationPage>
  );
}

/** La API pública solo publica nombres y evidencia, no correos ni estados individuales. */
function PublicSigners({ data, highlightedSignerId }: { data: PublicDocumentViewData; highlightedSignerId: string | null }) {
  const t = useTranslations('publicDocument');
  const [selectedSignerId, setSelectedSignerId] = useState<string | null>(null);
  const selectedSigner = data.signers.find((signer) => signer.id === selectedSignerId);
  const participants = data.signers.map((signer) => ({
    id: signer.id,
    userId: null,
    name: signer.name,
    email: '',
    role: ParticipantRole.Signer,
    status: ParticipantStatus.Signed,
    cancellationReason: null,
  }));

  return <>
    <DocumentParticipantsCard
      participants={participants}
      hideStatuses
      highlightedSignerId={highlightedSignerId}
      emptyMessage={t('noSigners')}
      signerDetailsIds={data.isCompleted ? new Set(data.signers.map((signer) => signer.id)) : undefined}
      onSignerDetails={data.isCompleted ? setSelectedSignerId : undefined}
    />
    <SignerEvidenceDialog signer={selectedSigner} onClose={() => setSelectedSignerId(null)} />
  </>;
}

/** Documento firmado por todos, con su evidencia y constancia de conservación. */
function CompletedVerification({
  data,
  highlightedSignerId,
}: {
  data: PublicDocumentViewData;
  highlightedSignerId: string | null;
}) {
  return (
    <VerificationPage document={data}>
      <PublicSigners data={data} highlightedSignerId={highlightedSignerId} />

      <ConservationCard document={data} />

    </VerificationPage>
  );
}

/**
 * Vista pública de verificación de un documento — el destino del código QR que se imprime en la
 * hoja de firmas, consultable sin sesión y sin cuenta.
 *
 * Qué se muestra depende ÚNICAMENTE de `isCompleted`, que resuelve el backend: la UI nunca decide
 * por su cuenta si hay evidencia que publicar, igual que nunca decidió por su cuenta si mostrar el
 * archivo (ver `GET /document/public/:id`, que filtra la respuesta según el estatus).
 */
export default function PublicDocumentView({
  documentId,
}: PublicDocumentViewProps) {
  const { data, isLoading, isError, isFetching, isRefetchError, refetch } = usePublicDocument(documentId);

  /**
   * Firma señalada por el QR que se escaneó. Se resuelve contra los firmantes que el backend ya
   * publicó, así que un parámetro ausente, inválido o de otro documento simplemente no resalta
   * nada y la página carga como siempre (ver `useHighlightedSigner`).
   *
   * El hook va antes de los returns tempranos porque es un hook: React exige que se llame en el
   * mismo orden en cada render, y mientras carga `data` es `undefined` —el hook lo contempla—.
   */
  const highlightedSignerId = useHighlightedSigner(data?.signers);
  const t = useTranslations('publicDocument');

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) {
    return (
      <StatusCard
        title={t('notFound.title')}
        description={t('notFound.description')}
      />
    );
  }

  const inProgress = !data.isCompleted && [DocumentStatus.Created, DocumentStatus.PendingApproval, DocumentStatus.PendingSignature].includes(data.status);
  if (inProgress && !data.secureUrl) {
    return <main className="min-h-dvh bg-background"><PendingDocumentPreview onRefresh={() => void refetch()} isRefreshing={isFetching} hasError={isRefetchError || isError} /></main>;
  }

  return data.isCompleted ? (
    <CompletedVerification
      data={data}
      highlightedSignerId={highlightedSignerId}
    />
  ) : (
    <PendingVerification
      data={data}
      highlightedSignerId={highlightedSignerId}
    />
  );
}
