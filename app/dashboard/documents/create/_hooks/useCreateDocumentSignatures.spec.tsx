import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createDocumentSignaturesRequest } from '../_requests';
import { emptySigner } from '../_schemas';
import { useCreateDocumentSignatures } from './useCreateDocumentSignatures';

jest.mock('../_requests', () => ({
  ...jest.requireActual('../_requests'),
  createDocumentSignaturesRequest: jest.fn(),
}));

const mockedRequest = createDocumentSignaturesRequest as jest.Mock;

function renderMutation() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useCreateDocumentSignatures(), { wrapper });
}

const input = {
  file: new File(['%PDF'], 'contrato.pdf', { type: 'application/pdf' }),
  fileName: 'contrato.pdf',
  requiresApproval: false,
  reviewerUserId: null,
  requiresOrder: true,
  signatureType: 'SIMPLE' as const,
  requiresTwoFactorAuth: true,
  collaborators: [
    {
      ...emptySigner(),
      firstName: 'Ana',
      lastName: 'Ruiz',
      email: 'ana@correo.com',
    },
  ],
  isIndexable: true,
};

describe('useCreateDocumentSignatures', () => {
  beforeEach(() => {
    mockedRequest.mockReset();
    mockedRequest.mockResolvedValue({ id: 'doc-1' });
  });

  it.each([true, false])(
    'lleva remindersEnabled=%s a documentData de la solicitud',
    async (remindersEnabled) => {
      const { result } = renderMutation();

      act(() => {
        result.current.mutate({ ...input, remindersEnabled });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockedRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          documentData: expect.objectContaining({
            remindersEnabled,
            isIndexable: true,
          }),
        }),
      );
    },
  );
});
