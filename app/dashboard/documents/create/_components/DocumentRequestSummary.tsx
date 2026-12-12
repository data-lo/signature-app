'use client';

import type { CreateDocumentSummary } from '../_section-progress';

interface DocumentRequestSummaryProps {
  summary: CreateDocumentSummary;
}

/**
 * Resumen visible durante la preparación. Los datos que todavía no se conocen se muestran como
 * "Pendiente" (ver `_section-progress.ts`).
 */
export default function DocumentRequestSummary({
  summary,
}: DocumentRequestSummaryProps) {
  const rows: { label: string; value: string }[] = [
    { label: 'Documento', value: summary.documentName },
    { label: 'Páginas', value: summary.pageCount },
    { label: 'Tipo de firma', value: summary.signatureType },
    { label: 'Firmantes', value: summary.signerCount },
    { label: 'Testigos', value: summary.witnessCount },
  ];

  return (
    <section
      aria-labelledby="document-request-summary-title"
      className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6"
    >
      <h2
        id="document-request-summary-title"
        className="text-base font-semibold tracking-tight text-foreground"
      >
        Resumen de la solicitud
      </h2>

      <p className="mt-1 text-sm text-muted-foreground">
        Consulta los detalles de tu solicitud mientras la preparas.
      </p>

      <dl className="mt-4 divide-y divide-border border-t">
        {rows.map(({ label, value }) => (
          <div
            key={label}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] items-start gap-4 py-3 text-sm"
          >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words text-right font-medium text-foreground">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
