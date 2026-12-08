'use client';

import { useQuery } from '@tanstack/react-query';
import { getPublicDocumentRequest } from '../_requests';

export function usePublicDocument(documentId: string, options?: { staleTime?: number }) {
  return useQuery({
    queryKey: ['publicDocument', documentId],
    queryFn: () => getPublicDocumentRequest(documentId),
    retry: false,
    ...(options?.staleTime !== undefined ? { staleTime: options.staleTime } : {}),
  });
}
