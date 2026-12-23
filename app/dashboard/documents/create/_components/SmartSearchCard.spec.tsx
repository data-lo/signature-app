import { useForm, useWatch } from 'react-hook-form';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test-utils';
import { CREATE_DOCUMENT_DEFAULT_VALUES, type CreateDocumentSignaturesFormValues } from '../_schemas';
import SmartSearchCard from './SmartSearchCard';

function Harness({ available = true }: { available?: boolean }) {
  const { control } = useForm<CreateDocumentSignaturesFormValues>({ defaultValues: CREATE_DOCUMENT_DEFAULT_VALUES });
  const selected = useWatch({ control, name: 'isIndexable' });
  return <><SmartSearchCard control={control} isAvailable={available} /><output data-testid="selection">{String(selected)}</output></>;
}

it('permite cambiar la preferencia de búsqueda inteligente', async () => {
  const user = userEvent.setup();
  renderWithProviders(<Harness />);
  const toggle = screen.getByRole('switch', { name: 'Agregar este documento a la Búsqueda Inteligente' });
  expect(toggle).toBeChecked();
  await user.click(toggle);
  expect(screen.getByTestId('selection')).toHaveTextContent('false');
});

it('explica cuando la organización no permite indexar', () => {
  renderWithProviders(<Harness available={false} />);
  expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  expect(screen.getByText(/Tu organización desactivó la indexación/)).toBeVisible();
});
