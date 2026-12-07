import { AlertCircle } from 'lucide-react';

/** Estado general del documento, independiente del estado del participante. */
export default function PendingDocumentNotice() {
  return <div role="status" className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><p>El proceso de firma aún sigue en curso.</p></div>;
}
