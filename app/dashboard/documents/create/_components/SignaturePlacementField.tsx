'use client';

import SignaturePlacementPdfPreview from './SignaturePlacementPdfPreview';
import { useSignaturePlacement } from './SignaturePlacementProvider';

interface SignaturePlacementFieldProps {
  file: File;
  onPageCountChange?: (pageCount: number) => void;
  editable?: boolean;
}

/** Visor conectado al mismo contexto de colocación que el panel de firmantes. */
export default function SignaturePlacementField({ file, onPageCountChange, editable = true }: SignaturePlacementFieldProps) {
  const placement = useSignaturePlacement();
  return (
    <SignaturePlacementPdfPreview
      file={file}
      placement={placement}
      onPageCountChange={onPageCountChange}
      editable={editable}
    />
  );
}
