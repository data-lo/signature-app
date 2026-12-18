import { useState } from 'react';
import { useForm } from 'react-hook-form';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test-utils';
import RemindersEnabledField from './RemindersEnabledField';
import {
  CREATE_DOCUMENT_DEFAULT_VALUES,
  type CreateDocumentSignaturesFormValues,
} from '../_schemas';

const LABEL = 'Enviar recordatorios diarios a los firmantes';
const HELP =
  'Cada firmante recibirá un correo cada 24 horas mientras le corresponda firmar. Los avisos se detendrán cuando firme o se cierre la solicitud.';

let currentValue: () => boolean;

function Harness() {
  const { control, getValues } = useForm<CreateDocumentSignaturesFormValues>({
    defaultValues: CREATE_DOCUMENT_DEFAULT_VALUES,
  });
  currentValue = () => getValues('remindersEnabled');

  return (
    <>
      <button type="button">Antes</button>
      <RemindersEnabledField control={control} />
    </>
  );
}

/** Monta y desmonta la casilla sobre el mismo formulario, como al cambiar de paso. */
function NavigationHarness() {
  const { control } = useForm<CreateDocumentSignaturesFormValues>({
    defaultValues: CREATE_DOCUMENT_DEFAULT_VALUES,
  });
  const [visible, setVisible] = useState(true);

  return (
    <>
      <button type="button" onClick={() => setVisible((v) => !v)}>
        Cambiar paso
      </button>
      {visible && <RemindersEnabledField control={control} />}
    </>
  );
}

const checkbox = () => screen.getByRole('checkbox', { name: LABEL });

describe('RemindersEnabledField', () => {
  it('arranca desmarcada y muestra la ayuda enlazada al control', () => {
    renderWithProviders(<Harness />);

    expect(checkbox()).not.toBeChecked();
    expect(checkbox()).toHaveAccessibleDescription(HELP);
    expect(screen.getByText(HELP)).toBeVisible();
    expect(currentValue()).toBe(false);
  });

  it('se marca y desmarca con el teclado', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness />);

    await user.click(screen.getByRole('button', { name: 'Antes' }));
    await user.tab();
    expect(checkbox()).toHaveFocus();

    await user.keyboard(' ');
    expect(checkbox()).toBeChecked();
    expect(checkbox()).toHaveAttribute('aria-checked', 'true');
    expect(currentValue()).toBe(true);

    await user.keyboard(' ');
    expect(checkbox()).not.toBeChecked();
    expect(checkbox()).toHaveAttribute('aria-checked', 'false');
    expect(currentValue()).toBe(false);
  });

  it('se marca y desmarca al pulsar la etiqueta', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness />);

    await user.click(screen.getByText(LABEL));
    expect(checkbox()).toBeChecked();
    expect(currentValue()).toBe(true);

    await user.click(screen.getByText(LABEL));
    expect(checkbox()).not.toBeChecked();
    expect(currentValue()).toBe(false);
  });

  it('conserva la selección al salir del paso y volver', async () => {
    const user = userEvent.setup();
    renderWithProviders(<NavigationHarness />);

    await user.click(checkbox());
    await user.click(screen.getByRole('button', { name: 'Cambiar paso' }));
    expect(screen.queryByRole('checkbox', { name: LABEL })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cambiar paso' }));
    expect(checkbox()).toBeChecked();
  });
});
