import { useForm } from 'react-hook-form';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test-utils';
import RequiresOrderField from './RequiresOrderField';
import type { CreateDocumentSignaturesFormValues } from '../_schemas';

function Harness({
  defaultValue = false,
}: {
  defaultValue?: boolean;
}) {
  const { control } = useForm<CreateDocumentSignaturesFormValues>({
    defaultValues: {
      requiresApproval: false,
      includeMeAsSigner: false,
      requiresOrder: defaultValue,
      collaborators: [],
    },
  });

  return <RequiresOrderField control={control} />;
}

describe('RequiresOrderField', () => {
  it('muestra la pregunta y la descripción de entrega simultánea', () => {
    renderWithProviders(<Harness />);

    expect(
      screen.getByRole('switch', { name: '¿Quieres firmar en orden?' }),
    ).not.toHaveAttribute('aria-disabled');
    expect(
      screen.getByText('Todos pueden firmar al mismo tiempo, sin un orden específico.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: '¿Quieres firmar en orden?' })).toHaveAccessibleDescription('Todos pueden firmar al mismo tiempo, sin un orden específico.');
  });

  it('al activar el orden, explica la firma secuencial y muestra el aviso', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness />);
    const toggle = screen.getByRole('switch', { name: '¿Quieres firmar en orden?' });
    await user.click(toggle);
    expect(toggle).toBeChecked();
    expect(screen.getByText('Firmarán uno por uno, siguiendo el orden de la lista.')).toBeVisible();
    expect(screen.getByText(/Cada firmante recibe el documento solo cuando la persona anterior completa su firma/)).toBeVisible();
    await user.click(toggle);
    expect(screen.queryByText(/Cada firmante recibe el documento solo cuando la persona anterior completa su firma/)).not.toBeInTheDocument();
  });

  it('conserva la selección aunque todavía no haya suficientes firmantes para arrastrar', () => {
    renderWithProviders(<Harness defaultValue />);

    const toggle = screen.getByRole('switch', {
      name: '¿Quieres firmar en orden?',
    });
    expect(toggle).toHaveAttribute('data-checked');
  });
});
