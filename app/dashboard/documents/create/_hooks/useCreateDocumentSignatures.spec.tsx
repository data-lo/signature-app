import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { createDocumentSignaturesRequest } from '../_requests';
import { emptySigner } from '../_schemas';
import { useCreateDocumentSignatures } from './useCreateDocumentSignatures';
import toast from 'react-hot-toast';

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { error: jest.fn() },
}));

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

  it('conserva el error para mostrarlo en la pantalla sin emitir un toast', async () => {
    const error = new Error('No se pudo enviar');
    mockedRequest.mockRejectedValue(error);
    const { result } = renderMutation();

    act(() => {
      result.current.mutate({ ...input, remindersEnabled: false });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBe(error);
    expect(toast.error).not.toHaveBeenCalled();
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
