import { InfoRow, VerificationSection } from './VerificationLayout';

/** Datos que pinta «Información del documento». Los ausentes ocultan su renglón (ver `InfoRow`). */
export interface DocumentInfo {
  id: string;
  fileName: string | null;
  hash?: string | null;
  totalPages?: number | null;
  createdBy?: string | null;
}

/**
 * Sección «Información del documento» de las pantallas públicas: la vista pública de un documento
 * (`/public/documents/:id`) y la verificación por archivo (`/verify`).
 *
 * Sólo presenta: cada pantalla obtiene los datos y se los pasa. Las etiquetas y su orden son los
 * de la vista pública, para que el mismo documento se lea igual desde las dos.
 *
 * @param props.document - Datos del documento.
 * @returns La sección con sus renglones.
 *
 * @example
 * ```tsx
 * <DocumentInfoSection document={data} />
 * ```
 */
export function DocumentInfoSection({ document }: { document: DocumentInfo }) {
  return (
    <VerificationSection title="Información del documento">
      <div className="flex flex-col">
        <InfoRow label="ID" value={document.id} mono />
        <InfoRow label="Nombre del documento" value={document.fileName} />
        <InfoRow label="Hash" value={document.hash} mono />
        <InfoRow label="Número de páginas" value={document.totalPages} />
        <InfoRow label="Creado por" value={document.createdBy} />
      </div>
    </VerificationSection>
  );
}
