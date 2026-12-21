import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor } from '@/test-utils';
import CollaboratorFormItem from './CollaboratorFormItem';
import { emptySigner, emptyWitness, type CollaboratorFormValues, type DocumentSignatureType } from '../_schemas';

const RFC_HELP = 'Solo podrá firmar quien use la e.firma de este RFC.';
const RFC_LENGTH = '12 o 13 caracteres';
const signer = (number: number) => ({
  ...emptySigner(),
  firstName: `Firmante${number}`,
  lastName: 'Apellido',
  email: `firmante${number}@correo.com`,
});

function Harness({ signatureType, participant = signer(1), onSave = jest.fn() }: {
  signatureType: DocumentSignatureType;
  participant?: CollaboratorFormValues;
  onSave?: (participant: CollaboratorFormValues) => void;
}) {
  return <CollaboratorFormItem participant={participant} isNew={false} signatureType={signatureType} onSave={onSave} onCancel={jest.fn()} />;
}

const restriction = () => screen.getByRole('checkbox', { name: 'Restringir' });
const rfcInput = () => screen.getByLabelText(/^rfc del firmante/i);

describe('CollaboratorFormItem: restricción por RFC del firmante', () => {
  it('con e.firma muestra la opción desmarcada y solo pide el RFC al activarla', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness signatureType="ADVANCED" />);
    expect(restriction()).not.toBeChecked();
    expect(restriction()).toHaveAccessibleDescription(RFC_HELP);
    expect(screen.queryByLabelText(/^rfc del firmante/i)).not.toBeInTheDocument();

    await user.click(restriction());
    expect(rfcInput()).toBeVisible();
    expect(rfcInput()).toBeRequired();
    expect(screen.getByText(RFC_LENGTH)).toBeVisible();
    expect(rfcInput()).toHaveAccessibleDescription(`${RFC_LENGTH} ${RFC_HELP}`);
  });

  it('al restringir exige un RFC y muestra el mensaje de formato si el valor es inválido', async () => {
    const user = userEvent.setup();
    const onSave = jest.fn();
    renderWithProviders(<Harness signatureType="ADVANCED" onSave={onSave} />);
    await user.click(restriction());
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Ingresa el RFC del firmante para aplicar la restricción.')).toBeVisible();
    await user.type(rfcInput(), 'ABC');
    const error = await screen.findByText(/ingresa un rfc válido/i);
    expect(rfcInput()).toHaveAttribute('aria-invalid', 'true');
    expect(rfcInput()).toHaveAccessibleDescription(`${RFC_LENGTH} ${RFC_HELP} ${error.textContent}`);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('guarda el RFC válido normalizado', async () => {
    const user = userEvent.setup();
    const onSave = jest.fn();
    renderWithProviders(<Harness signatureType="ADVANCED" onSave={onSave} />);
    await user.click(restriction());
    await user.type(rfcInput(), 'peaj800101abc');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ signerTaxId: 'PEAJ800101ABC' })));
  });

  it('al editar una restricción existente permite desactivarla y elimina el RFC del borrador', async () => {
    const user = userEvent.setup();
    const onSave = jest.fn();
    renderWithProviders(<Harness signatureType="ADVANCED" participant={{ ...signer(1), signerTaxId: 'PEAJ800101ABC' }} onSave={onSave} />);
    expect(restriction()).toBeChecked();
    expect(rfcInput()).toHaveValue('PEAJ800101ABC');
    await user.click(restriction());
    expect(screen.queryByLabelText(/^rfc del firmante/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ signerTaxId: '' })));
  });

  it.each<DocumentSignatureType>(['SIMPLE', 'BIOMETRIC'])('con %s el firmante no muestra la restricción', (signatureType) => {
    renderWithProviders(<Harness signatureType={signatureType} />);
    expect(screen.queryByRole('checkbox', { name: 'Restringir' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^rfc del firmante/i)).not.toBeInTheDocument();
  });

  it('con firma avanzada el testigo no muestra el RFC ni la restricción', () => {
    renderWithProviders(<Harness signatureType="ADVANCED" participant={{ ...emptyWitness(), firstName: 'Testigo', lastName: 'Uno', email: 'testigo@correo.com' }} />);
    expect(screen.getByLabelText(/correo electrónico/i)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Restringir' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^rfc del firmante/i)).not.toBeInTheDocument();
  });
});
