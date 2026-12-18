import { act, renderHook } from '@testing-library/react';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { useDocumentIndexingEnabled } from '@/lib/hooks/useDocumentIndexingEnabled';
import {
  CREATE_DOCUMENT_DEFAULT_VALUES,
  emptySigner,
  type CreateDocumentSignaturesFormValues,
} from '../_schemas';
import { useCreateDocumentForm } from './useCreateDocumentForm';
import { useCreateDocumentSignatures } from './useCreateDocumentSignatures';

jest.mock('@/lib/hooks/useCurrentUser');
jest.mock('@/lib/hooks/useDocumentIndexingEnabled');
jest.mock('./useCreateDocumentSignatures', () => ({
  ...jest.requireActual('./useCreateDocumentSignatures'),
  useCreateDocumentSignatures: jest.fn(),
}));

const mockedUseCurrentUser = useCurrentUser as jest.Mock;
const mockedIndexingEnabled = useDocumentIndexingEnabled as jest.Mock;
const mockedUseMutation = useCreateDocumentSignatures as jest.Mock;

const file = new File(['%PDF'], 'contrato.pdf', { type: 'application/pdf' });

/** Un formulario que pasa el esquema: firma simple y un firmante con su firma colocada. */
const validValues = (
  overrides: Partial<CreateDocumentSignaturesFormValues> = {},
): CreateDocumentSignaturesFormValues => ({
  ...CREATE_DOCUMENT_DEFAULT_VALUES,
  signatureType: 'SIMPLE',
  collaborators: [
    {
      ...emptySigner(),
      firstName: 'Ana',
      lastName: 'Ruiz',
      email: 'ana@correo.com',
      signatures: [
        {
          id: 'sig-1',
          page: 1,
          xRatio: 0.1,
          yRatio: 0.1,
          widthRatio: 0.2,
          heightRatio: 0.08,
        },
      ],
    },
  ],
  ...overrides,
});

describe('useCreateDocumentForm: recordatorios', () => {
  let mutate: jest.Mock;

  beforeEach(() => {
    mutate = jest.fn();
    mockedUseCurrentUser.mockReturnValue({ data: undefined });
    mockedIndexingEnabled.mockReturnValue(true);
    mockedUseMutation.mockReturnValue({
      mutate,
      reset: jest.fn(),
      isError: false,
      isPending: false,
      error: null,
    });
  });

  const renderForm = () =>
    renderHook(() =>
      useCreateDocumentForm({ file, onSubmitted: jest.fn() }),
    );

  it('arranca en false', () => {
    const { result } = renderForm();

    expect(result.current.form.getValues('remindersEnabled')).toBe(false);
  });

  it('envía la selección aunque la organización tenga apagada la indexación', async () => {
    mockedIndexingEnabled.mockReturnValue(false);
    const { result } = renderForm();

    act(() => result.current.form.reset(validValues({ remindersEnabled: true })));
    await act(() => result.current.handleSubmit());

    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({ remindersEnabled: true, isIndexable: false }),
      expect.anything(),
    );
  });

  it('envía false cuando el autor no la marca', async () => {
    const { result } = renderForm();

    act(() => result.current.form.reset(validValues()));
    await act(() => result.current.handleSubmit());

    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({ remindersEnabled: false }),
      expect.anything(),
    );
  });

  it('se reinicia con el resto del formulario tras el éxito, y no antes', async () => {
    const { result } = renderForm();

    act(() => result.current.form.reset(validValues({ remindersEnabled: true })));
    await act(() => result.current.handleSubmit());
    expect(result.current.form.getValues('remindersEnabled')).toBe(true);

    const [, { onSuccess }] = mutate.mock.calls[0];
    act(() => onSuccess());

    expect(result.current.form.getValues()).toEqual(
      CREATE_DOCUMENT_DEFAULT_VALUES,
    );
    expect(result.current.form.getValues('remindersEnabled')).toBe(false);
  });
});
