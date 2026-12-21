'use client';

import { useTranslations } from 'next-intl';
import PdfDocumentViewer from '@/components/pdf/PdfDocumentViewer';
import SignaturePageDropZone from './SignaturePageDropZone';
import SignaturePlacementToolbar from './SignaturePlacementToolbar';
import SignaturePlacementBanner from './SignaturePlacementBanner';
import type { useSignaturePlacement } from './SignaturePlacementProvider';

interface SignaturePlacementPdfPreviewProps {
  file: File;
  placement: ReturnType<typeof useSignaturePlacement>;
  onPageCountChange?: (pageCount: number) => void;
  editable?: boolean;
}

/** El PDF conserva el mismo documento durante la colocación de todas las firmas. */
export default function SignaturePlacementPdfPreview({ file, placement, onPageCountChange, editable = true }: SignaturePlacementPdfPreviewProps) {
  const t = useTranslations('documentCreate.placement');
  const { signers, boxesByPage, activePlacement, isDragging, rejectedId, rejectionNonce, requestedPage, finishPlacement, placeAtPoint, deleteBox, recordPageSize } = placement;
  const allPlaced = signers.length > 0 && signers.every((signer) => signer.signatures.length > 0);

  return (
    <PdfDocumentViewer
      file={file}
      onLoaded={({ numPages, pageSizes }) => {
        onPageCountChange?.(numPages);
        pageSizes.forEach((size, index) => recordPageSize(index + 1, size));
      }}
      requestedPage={requestedPage}
      renderToolbar={editable ? (controls) => <SignaturePlacementToolbar {...controls} fileName={file.name} boxesByPage={boxesByPage} /> : undefined}
      abovePages={editable && (activePlacement || allPlaced) ? <SignaturePlacementBanner placement={activePlacement} onFinish={finishPlacement} /> : undefined}
      renderPage={({ pageNumber, pageCount, size, pageWidth, scrollRootRef }) => {
        const boxes = boxesByPage.get(pageNumber) ?? [];
        return (
          <div key={pageNumber} style={{ width: pageWidth }}>
            {editable && (
              <div className="mb-2 flex items-center justify-between gap-2 px-1 text-xs text-muted-foreground sm:text-sm">
                <span>{t('pageOf', { page: pageNumber, total: pageCount })}</span>
                <span>{t('signatureCount', { count: boxes.length })}</span>
              </div>
            )}
            <SignaturePageDropZone
              pageNumber={pageNumber}
              pageWidth={pageWidth}
              pageSize={size}
              scrollRootRef={scrollRootRef}
              boxes={boxes}
              rejectedId={rejectedId}
              rejectionNonce={rejectionNonce}
              onDeleteBox={deleteBox}
              editable={editable}
              activePlacement={isDragging ? null : activePlacement}
              onPlace={placeAtPoint}
            />
          </div>
        );
      }}
    />
  );
}
