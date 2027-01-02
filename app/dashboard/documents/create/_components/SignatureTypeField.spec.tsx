import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import SignatureTypeField from './SignatureTypeField';
import SecurityCodeField from './SecurityCodeField';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { SigningCredentialStatus } from '@/lib/enums/identity';
import type { CreateDocumentSignaturesFormValues } from '../_schemas';
import type { AuthUser } from '@/lib/store/types/auth-store.types';
import { buildBillingAccess } from '@/lib/api/billing.fixtures';
import type { DocumentSignatureType } from '../_schemas';

const ACCOUNT_ID = 'account-1';

/** Deja en el store la cuenta activa con su estado comercial, como lo hace `useBillingAccess`. */
function setBiometricPlan(graphSignatureBiometrics: boolean) {
  useAuthStore.setState({
    activeAccount: { id: ACCOUNT_ID } as never,
    billingByAccountId: {
      [ACCOUNT_ID]: buildBillingAccess({
        actions: { graphSignatureBiometrics },
      }),
    },
  });
}

const WARNING =
  'Para firmar documentos es necesario configurar tu identidad y firma.';

function buildUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: 'user-1',
    email: 'juan@empresa.com',
    identificationNumber: 'PELJ850101HDFRNN08',
    name: 'Juan',
    lastName: 'Pérez',
    signingCredentialStatus:
      SigningCredentialStatus.IdentityVerificationRequired,
    personalConfigured: false,
    ...overrides,
  };
}

function Harness({
  signatureType,
}: {
  signatureType?: DocumentSignatureType;
}) {
  const { control } = useForm<CreateDocumentSignaturesFormValues>({
    defaultValues: { signatureType, requiresTwoFactorAuth: false } as never,
  });

  return (
    <>
      <SignatureTypeField control={control} />
      <SecurityCodeField control={control} />
    </>
  );
}

describe('SignatureTypeField', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null,
      activeAccount: null,
      billingByAccountId: {},
    });
  });

  it('con firma Simple y credencial sin configurar, avisa y ofrece ir a configurarla', () => {
    useAuthStore.setState({ user: buildUser() });

    render(<Harness signatureType="SIMPLE" />);

    expect(screen.getByText(WARNING)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Configura aquí.' }),
    ).toHaveAttribute('href', '/dashboard/personal-documents/identity');
  });

  /**
   * El aviso informa, no bloquea: el selector sigue habilitado y el documento se puede seguir
   * creando con firma Simple aunque el creador todavía no pueda firmarlo él mismo.
   */
  it('el aviso no deshabilita el selector ni oculta las opciones', () => {
    useAuthStore.setState({ user: buildUser() });

    render(<Harness signatureType="SIMPLE" />);

    const select = screen.getByRole('radio', { name: 'Firma Grafo' });

    expect(select).not.toBeDisabled();
    expect(select).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('con la credencial en CONFIGURED no avisa nada', () => {
    useAuthStore.setState({
      user: buildUser({
        signingCredentialStatus: SigningCredentialStatus.Configured,
      }),
    });

    render(<Harness signatureType="SIMPLE" />);

    expect(screen.queryByText(WARNING)).not.toBeInTheDocument();
  });

  /** Firmar con e.firma acredita la identidad con el certificado del SAT: no aplica el aviso. */
  it('con firma avanzada no avisa, aunque falte la credencial', () => {
    useAuthStore.setState({ user: buildUser() });

    render(<Harness signatureType="ADVANCED" />);

    expect(screen.queryByText(WARNING)).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Solicitar código de seguridad' })).toHaveAccessibleDescription('Se enviará por correo antes de firmar.');
    expect(screen.getByText('Certificado y llave privada del SAT.')).toBeVisible();
  });

  it('sin tipo de firma elegido no avisa nada', () => {
    useAuthStore.setState({ user: buildUser() });

    render(<Harness />);

    expect(screen.queryByText(WARNING)).not.toBeInTheDocument();
  });

  /**
   * Mientras el perfil no llega, "no sé" se trata distinto de "sé que falta": mostrar el aviso
   * se lo pondría delante a usuarios que sí tienen su credencial lista.
   */
  it('mientras el perfil no esta hidratado no avisa nada', () => {
    render(<Harness signatureType="SIMPLE" />);

    expect(screen.queryByText(WARNING)).not.toBeInTheDocument();
  });

  describe('firma biométrica', () => {
    it('permite elegir la firma biométrica y configurar el código de seguridad', async () => {
      const user = userEvent.setup();
      setBiometricPlan(true);

      render(<Harness />);
      const biometricOption = screen.getByRole('radio', { name: 'Firma Biométrica' });
      expect(
        screen.getByRole('radio', { name: 'Firma Grafo' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('radio', {
          name: 'Firma Electrónica Avanzada (e.firma)',
        }),
      ).toBeInTheDocument();
      await user.click(biometricOption);
      const securityCode = screen.getByRole('checkbox', { name: 'Solicitar código de seguridad' });
      expect(securityCode).toBeVisible();
      expect(securityCode).toHaveAccessibleDescription('Se enviará por correo antes de firmar.');
      expect(screen.getByText('Se enviará por correo antes de firmar.')).toBeVisible();
      await user.click(securityCode);
      expect(securityCode).toBeChecked();
      expect(biometricOption).toHaveAccessibleDescription('Prueba de vida y reconocimiento facial. 1 crédito / firmante');
      expect(screen.getByText('1 crédito / firmante')).toBeVisible();

      await user.click(screen.getByRole('button', { name: 'Más información sobre Firma Biométrica' }));
      expect(await screen.findByText('Cada firmante deberá completar una prueba de vida y validar su identidad mediante reconocimiento facial; esta captura respaldará la validez de su firma.')).toBeVisible();
      await user.keyboard('{Escape}');

      await user.click(securityCode);
      expect(securityCode).not.toBeChecked();
      await user.click(screen.getByRole('radio', { name: 'Firma Grafo' }));
      expect(securityCode).toBeChecked();
      expect(securityCode).toHaveAttribute('aria-disabled', 'true');
      expect(securityCode).toHaveAccessibleDescription('Requerido en Firma Grafo. Se enviará por correo antes de firmar.');
      expect(screen.getByText('Obligatorio')).toBeVisible();

      await user.click(biometricOption);
      expect(securityCode).not.toBeChecked();
      expect(securityCode).not.toHaveAttribute('aria-disabled', 'true');
    });

  });
});
