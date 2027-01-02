import { useForm } from 'react-hook-form';
import { renderWithProviders, screen } from '@/test-utils';
import DocumentReviewSummary from './DocumentReviewSummary';
import { CREATE_DOCUMENT_DEFAULT_VALUES, type CreateDocumentSignaturesFormValues } from '../_schemas';

jest.mock('../_hooks/useDocumentApprovers', () => ({
  useDocumentApprovers: () => ({ data: [{ value: 'reviewer', label: 'Ana Martínez (ana@example.com)' }] }),
}));

const signature = (page: number) => ({ id: `sig-${page}`, page, xRatio: 0.1, yRatio: 0.1, widthRatio: 0.2, heightRatio: 0.1 });

function Harness({ biometric = false }: { biometric?: boolean }) {
  const { control } = useForm<CreateDocumentSignaturesFormValues>({ defaultValues: {
    ...CREATE_DOCUMENT_DEFAULT_VALUES,
    signatureType: biometric ? 'BIOMETRIC' : 'ADVANCED',
    requiresTwoFactorAuth: !biometric,
    requiresApproval: biometric,
    reviewerUserId: biometric ? 'reviewer' : null,
    remindersEnabled: true,
    requiresOrder: true,
    collaborators: [
      { collaboratorType: 'SIGNER', firstName: 'Isaay', lastName: 'Sosa', email: 'isaay@example.com', isSelf: true, signatures: [signature(1), signature(100)] },
      { collaboratorType: 'WITNESS', firstName: 'Juan', lastName: 'Pérez', email: 'juan@example.com' },
      { collaboratorType: 'SIGNER', firstName: 'María', lastName: 'López', email: 'maria@example.com', isSelf: false, signerTaxId: 'LOMA900412AB1', signatures: [signature(100)] },
    ],
  } });
  return <DocumentReviewSummary control={control} file={new File(['pdf'], 'contrato.pdf')} pageCount={100} />;
}

it('resume el documento, la e.firma, las ubicaciones y los testigos', () => {
  renderWithProviders(<Harness />);
  expect(screen.getByText('contrato.pdf')).toBeVisible();
  expect(screen.getByText('100 páginas · 3 firmas ubicadas')).toBeVisible();
  expect(screen.getByText('Firma Electrónica Avanzada (e.firma)')).toBeVisible();
  expect(screen.getByText('Código de seguridad por correo · Recordatorios diarios')).toBeVisible();
  expect(screen.getByText('2 firmas · Págs. 1, 100')).toBeVisible();
  expect(screen.getByText(/RFC: LOMA900412AB1/)).toBeVisible();
  const witnessName = screen.getByText('Juan Pérez');
  expect(screen.getByText('juan@example.com')).toBeVisible();
  const witnessRow = witnessName.parentElement?.parentElement;
  expect(witnessRow).toHaveTextContent('JP');
  expect(witnessRow?.querySelector('[aria-hidden="true"]')).toHaveTextContent('JP');
  expect(witnessName.parentElement).toContainElement(screen.getByText('juan@example.com'));
});

it('muestra aprobación y créditos biométricos sin incluir el RFC', () => {
  renderWithProviders(<Harness biometric />);
  expect(screen.getByText('Firma Biométrica')).toBeVisible();
  expect(screen.getByText(/Aprobación previa \(Ana Martínez/)).toHaveTextContent('2 créditos biométricos');
  expect(screen.queryByText(/RFC:/)).not.toBeInTheDocument();
});
