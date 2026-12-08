'use client';

import type { ReactNode } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDownloadDocument } from '../../_hooks/useDownloadDocument';

interface Props {
  documentId: string;
  fileName: string;
  creator: string;
  shareAction: ReactNode;
}

/** Mantiene las acciones en una fila propia aunque el nombre del documento sea largo. */
export default function DocumentDetailHeader({ documentId, fileName, creator, shareAction }: Props) {
  const download = useDownloadDocument();
  return <header className="flex min-w-0 flex-col gap-4">
    <div className="flex min-w-0 flex-wrap items-start justify-end gap-3">
      <Button type="button" className="h-11 gap-2 px-4 font-semibold" disabled={download.isPending} onClick={() => download.mutate(documentId)}>
        {download.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}
        {download.isPending ? 'Preparando descarga...' : 'Descargar documento'}
      </Button>
      {shareAction}
    </div>
    <div className="min-w-0"><h1 className="text-3xl font-bold tracking-tight [overflow-wrap:anywhere]">{fileName}</h1><p className="mt-2 text-muted-foreground">Solicitado por {creator}</p></div>
  </header>;
}
