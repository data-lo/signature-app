import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import GuidedFielSigning from './GuidedFielSigning';

jest.mock('./EfirmaFilePicker', () => function Picker({ extension, onFileSelected }: { extension: string; onFileSelected: (file: File) => void }) {
  return <button type="button" onClick={() => onFileSelected(new File(['data'], `test.${extension}`))}>Seleccionar {extension}</button>;
});

it('elimina el error cuando el último dato agregado es un archivo', async () => {
  const user = userEvent.setup();
  render(<GuidedFielSigning step={2} onStepChange={jest.fn()} fileName="contrato.pdf" busy={false} locationError={null} onSubmit={jest.fn()} onReject={jest.fn()} canReject />);
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  await user.type(screen.getByLabelText('Contraseña de la llave privada'), 'secreto');
  await user.click(screen.getByRole('button', { name: 'Seleccionar cer' }));
  expect(screen.getByRole('alert')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Seleccionar key' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('pide los archivos antes de confirmar y firma sólo al confirmar', async () => {
  const user = userEvent.setup();
  const submit = jest.fn();
  function Harness() {
    const [step, setStep] = useState<1 | 2 | 3>(1);
    return <GuidedFielSigning step={step} onStepChange={setStep} fileName="contrato.pdf" busy={false} locationError={null} onSubmit={submit} onReject={jest.fn()} canReject />;
  }
  render(<Harness />);
  expect(screen.getByText('Revisa que el contenido sea correcto y continúa para preparar tu e.firma. Asegúrate de tener tu certificado vigente antes de avanzar.')).toBeVisible();
  expect(screen.queryByText(/pediremos tu ubicación/i)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Firmar' }).querySelector('.lucide-signature')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Firmar' }));
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Adjunta tu certificado, llave privada y contraseña.');
  expect(submit).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Seleccionar cer' }));
  await user.click(screen.getByRole('button', { name: 'Seleccionar key' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Adjunta tu certificado, llave privada y contraseña.');
  await user.type(screen.getByLabelText('Contraseña de la llave privada'), 'secreto');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
  expect(screen.getByLabelText('Contraseña de la llave privada')).toHaveAttribute('type', 'text');
  await user.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  expect(screen.getByText('Al confirmar, pediremos tu ubicación como evidencia para completar la firma.')).toBeInTheDocument();
  expect(submit).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Firmar' }));
  expect(submit).toHaveBeenCalledWith(expect.objectContaining({ password: 'secreto', cerFile: expect.any(File), keyFile: expect.any(File) }));
});
