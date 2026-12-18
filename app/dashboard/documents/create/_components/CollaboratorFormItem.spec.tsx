import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test-utils';
import CollaboratorFormItem from './CollaboratorFormItem';
import {
  createDocumentSignaturesSchema,
  emptySigner,
  emptyWitness,
  type CollaboratorFormValues,
  type CreateDocumentSignaturesFormValues,
  type DocumentSignatureType,
} from '../_schemas';

const RFC_HELP =
  'Si ingresas el RFC del firmante, debe coincidir con el de su certificado de e.firma. Si no coincide, no podrá firmar.';

const signer = (n: number): CollaboratorFormValues => ({
  ...emptySigner(),
  firstName: `Firmante${n}`,
  lastName: 'Apellido',
  email: `firmante${n}@correo.com`,
});

/**
 * Monta las tarjetas con el esquema real de la pantalla: el formato del RFC se valida en
 * `createDocumentSignaturesSchema`, que es el que conoce el tipo de firma.
 */
function Harness({
  signatureType,
  collaborators,
}: {
  signatureType: DocumentSignatureType;
  collaborators: CollaboratorFormValues[];
}) {
  const { control } = useForm<CreateDocumentSignaturesFormValues>({
    resolver: zodResolver(createDocumentSignaturesSchema),
    mode: 'onChange',
    defaultValues: {
      signatureType,
      requiresTwoFactorAuth: true,
      requiresApproval: false,
      reviewerUserId: null,
      requiresOrder: false,
      includeMeAsSigner: false,
      isIndexable: true,
      remindersEnabled: false,
      collaborators,
    },
  });

  return (
    <>
      {collaborators.map((_, index) => (
        <CollaboratorFormItem
          key={index}
          index={index}
          control={control}
          onRemove={jest.fn()}
        />
      ))}
    </>
  );
}

const rfcInputs = () => screen.queryAllByLabelText(/^rfc \(opcional\)/i);

describe('CollaboratorFormItem: ayuda del RFC del firmante', () => {
  it('con firma avanzada, cada firmante muestra la ayuda sin clic y enlazada a su propio campo', () => {
    renderWithProviders(
      <Harness signatureType="ADVANCED" collaborators={[signer(1), signer(2)]} />,
    );

    const inputs = rfcInputs();
    const helps = screen.getAllByText(RFC_HELP);
    expect(inputs).toHaveLength(2);
    expect(helps).toHaveLength(2);
    expect(helps[0].id).not.toBe(helps[1].id);

    inputs.forEach((input, index) => {
      expect(input).toHaveAccessibleDescription(RFC_HELP);
      expect(input).toHaveAttribute('aria-describedby', helps[index].id);
    });
  });

  it('con formato inválido muestra el error junto con la ayuda y el campo describe ambos', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Harness signatureType="ADVANCED" collaborators={[signer(1)]} />,
    );

    const [input] = rfcInputs();
    await user.type(input, 'ABC');

    const error = await screen.findByText(/ingresa un rfc válido/i);
    expect(screen.getByText(RFC_HELP)).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(
      `${RFC_HELP} ${error.textContent}`,
    );
  });

  it('con un RFC válido no muestra error y la ayuda sigue visible', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Harness signatureType="ADVANCED" collaborators={[signer(1)]} />,
    );

    const [input] = rfcInputs();
    await user.type(input, 'PEAJ800101ABC');

    expect(screen.queryByText(/ingresa un rfc válido/i)).not.toBeInTheDocument();
    expect(input).toHaveAccessibleDescription(RFC_HELP);
  });

  it.each<[string, DocumentSignatureType]>([
    ['Firma Grafo', 'SIMPLE'],
    ['Firma Biométrica', 'BIOMETRIC'],
  ])('con %s el firmante no muestra el RFC ni la ayuda', (_name, signatureType) => {
    renderWithProviders(
      <Harness signatureType={signatureType} collaborators={[signer(1)]} />,
    );

    expect(rfcInputs()).toHaveLength(0);
    expect(screen.queryByText(RFC_HELP)).not.toBeInTheDocument();
  });

  it('con firma avanzada el testigo no muestra el RFC ni la ayuda', () => {
    renderWithProviders(
      <Harness
        signatureType="ADVANCED"
        collaborators={[
          {
            ...emptyWitness(),
            firstName: 'Testigo',
            lastName: 'Uno',
            email: 'testigo@correo.com',
          },
        ]}
      />,
    );

    expect(screen.getByLabelText(/^email/i)).toBeInTheDocument();
    expect(rfcInputs()).toHaveLength(0);
    expect(screen.queryByText(RFC_HELP)).not.toBeInTheDocument();
  });
});
