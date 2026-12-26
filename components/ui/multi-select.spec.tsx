import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MultiSelect } from './multi-select';

const options = [
  { value: 'one', label: 'Primero' },
  { value: 'two', label: 'Segundo' },
  { value: 'three', label: 'Tercero', disabled: true },
];

describe('MultiSelect', () => {
  it('permite seleccionar y quitar varias opciones', async () => {
    const user = userEvent.setup();
    const onValueChange = jest.fn();
    render(<MultiSelect options={options} aria-label="Opciones" onValueChange={onValueChange} />);

    screen.getByRole('combobox', { name: 'Opciones' }).focus();
    await user.keyboard('{Enter}');
    await user.click(await screen.findByRole('option', { name: 'Primero' }));
    await user.click(await screen.findByRole('option', { name: 'Segundo' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['one', 'two']);
    expect(screen.getByRole('combobox', { name: 'Opciones' })).toHaveTextContent('PrimeroSegundo');
    await user.click(screen.getByRole('option', { name: 'Primero' }));
    expect(onValueChange).toHaveBeenLastCalledWith(['two']);
    expect(screen.getByRole('option', { name: 'Tercero' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('muestra los valores controlados y el texto inicial', () => {
    const { rerender } = render(<MultiSelect options={options} value={[]} placeholder="Elige" aria-label="Opciones" />);
    expect(screen.getByRole('combobox', { name: 'Opciones' })).toHaveTextContent('Elige');
    rerender(<MultiSelect options={options} value={['two']} aria-label="Opciones" />);
    expect(screen.getByRole('combobox', { name: 'Opciones' })).toHaveTextContent('Segundo');
  });

  it('muestra dos etiquetas y cuenta las demás sin botones para eliminarlas', () => {
    const manyOptions = [
      ...options,
      { value: 'four', label: 'Cuarto' },
    ];
    render(<MultiSelect options={manyOptions} value={['one', 'two', 'three', 'four']} aria-label="Opciones" />);
    const trigger = screen.getByRole('combobox', { name: 'Opciones' });
    expect(trigger).toHaveTextContent('PrimeroSegundo+2');
    expect(trigger).not.toHaveTextContent('Tercero');
    expect(trigger.querySelector('button')).not.toBeInTheDocument();
  });
});
