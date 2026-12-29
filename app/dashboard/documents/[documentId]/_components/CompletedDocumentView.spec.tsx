import { screen, within } from '@testing-library/react';
import { renderWithProviders as render } from '@/test-utils';
import userEvent from '@testing-library/user-event';
import { DocumentStatus, ParticipantRole, ParticipantStatus, SignatureType } from '@/lib/enums/document';
import type { DocumentDetail } from '../_requests';
import type { PublicDocumentView } from '@/app/(public)/public/documents/[id]/_requests';
import { usePublicDocument } from '@/app/(public)/public/documents/[id]/_hooks/usePublicDocument';
import { useDownloadDocument } from '../../_hooks/useDownloadDocument';
import CompletedDocumentView from './CompletedDocumentView';

jest.mock('@/app/(public)/public/documents/[id]/_hooks/usePublicDocument');
jest.mock('../../_hooks/useDownloadDocument');
jest.mock('./DocumentPreviewPanel', () => function Preview() { return <div>Vista del PDF</div>; });
jest.mock('@/app/(public)/public/documents/[id]/_components/AuditXmlDownload', () => ({ AuditXmlDownload: ({ disabled }: { disabled?: boolean }) => <button disabled={disabled}>Descargar XML de auditoría</button> }));
jest.mock('@/app/(public)/public/documents/[id]/_components/SealDownloads', () => ({ SealDownloads: () => <button>Descargar constancia</button> }));

const document: DocumentDetail = {
  id: 'doc-1', fileName: 'contrato.pdf', fileType: 'application/pdf', totalPages: 3,
  status: DocumentStatus.Completed, creator: 'Isaay Sosa', secureUrl: '', expiresIn: 0,
  participants: [{ id: 'signer-1', userId: null, name: 'Ana Cepeda', email: 'ana@example.com', role: ParticipantRole.Signer, status: ParticipantStatus.Signed, cancellationReason: null }], myRole: ParticipantRole.Signer, myStatus: ParticipantStatus.Signed,
  mySignatureType: SignatureType.Fiel, canSign: false, canReject: false,
  canRequestCancellation: false, canConfirmCancellation: false, requiresVerification: false, verificationConfirmed: false,
};
const evidence: PublicDocumentView = {
  id: 'doc-1', fileName: 'contrato.pdf', status: DocumentStatus.Completed, isCompleted: true,
  secureUrl: null, expiresIn: null, hash: 'hash-del-documento', totalPages: 3, createdBy: 'Isaay Sosa',
  sealingPending: false, conservationRecord: { issuedAt: '2026-12-03T12:00:00Z', tsaCertificate: null, serialNumber: null },
  signers: [{ id: 'signer-1', name: 'Ana Cepeda', signatureType: SignatureType.Fiel, signatureTypeLabel: 'Firma electrónica avanzada', legalBacking: 'Fundamento disponible', ipAddress: '192.0.2.1', signedAt: '2026-12-03T12:00:00Z', otpCode: null, certificateSerialNumber: 'serie-123', electronicSignature: null }],
  downloads: { nom151: true, timestamp: false, canonical: false },
  sealEvidence: { integrityFileBase64: 'abc', timestampFileBase64: null }, integrityTsaCertificate: null,
};
const file = { url: 'https://example.test/document.pdf', isLoading: false, isError: false, isRetrying: false, onRetry: jest.fn() };
const mockEvidence = usePublicDocument as jest.Mock;
const mockDownload = useDownloadDocument as jest.Mock;

beforeEach(() => {
  mockEvidence.mockReset();
  mockDownload.mockReset();
  mockDownload.mockReturnValue({ isPending: false, mutate: jest.fn() });
});

it('muestra un esqueleto de la constancia mientras consulta la evidencia', () => {
  mockEvidence.mockReturnValue({ data: undefined, isLoading: true, isError: false });
  render(<CompletedDocumentView document={document} file={file} />);
  const skeleton = screen.getByRole('status', { name: 'Cargando' });
  expect(skeleton.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(1);
  expect(skeleton).toHaveAttribute('aria-busy', 'true');
});

it('presenta la evidencia de cada firmante y permite descargar el documento', async () => {
  const user = userEvent.setup();
  const download = jest.fn();
  mockDownload.mockReturnValue({ isPending: false, mutate: download });
  mockEvidence.mockReturnValue({ data: evidence, isLoading: false, isError: false });
  render(<CompletedDocumentView document={document} file={file} />);
  expect(screen.queryByText('Todas las partes han firmado. El proceso ha finalizado.')).not.toBeInTheDocument();
  expect(screen.getByText('Vista del PDF')).toBeInTheDocument();
  expect(screen.getByText('Vista del PDF').compareDocumentPosition(screen.getByRole('complementary', { name: 'Expediente del documento' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByText(/^Emitida /)).toBeInTheDocument();
  expect(screen.getByText('NOM-151')).toHaveClass('border');
  expect(screen.queryByRole('heading', { name: 'Información del documento' })).not.toBeInTheDocument();
  expect(screen.getByText('hash-del…')).toHaveAttribute('title', 'hash-del-documento');
  expect(screen.getByRole('button', { name: 'Copiar hash' })).toBeInTheDocument();
  expect(screen.getAllByText('Ana Cepeda')).toHaveLength(1);
  expect(screen.queryByText('Firmó')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Detalles de Ana Cepeda' }));
  const dialog = screen.getByRole('dialog', { name: 'Información del firmante' });
  expect(within(dialog).getByText('Ana Cepeda')).toBeVisible();
  expect(within(dialog).getByText('serie-123')).toBeVisible();
  await user.click(within(dialog).getAllByRole('button', { name: 'Cerrar' })[0]);
  expect(screen.queryByRole('dialog', { name: 'Información del firmante' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Descargar' }));
  expect(download).toHaveBeenCalledWith('doc-1');
});

it('muestra la evidencia del firmante seleccionado', async () => {
  const user = userEvent.setup();
  const otherSigner = { ...evidence.signers[0], id: 'signer-2', name: 'Luis Sosa', certificateSerialNumber: 'serie-456' };
  mockEvidence.mockReturnValue({ data: { ...evidence, signers: [...evidence.signers, otherSigner] }, isLoading: false, isError: false });
  render(<CompletedDocumentView document={{ ...document, participants: [...document.participants, { ...document.participants[0], id: 'signer-2', name: 'Luis Sosa' }] }} file={file} />);
  await user.click(screen.getByRole('button', { name: 'Detalles de Luis Sosa' }));
  const dialog = screen.getByRole('dialog', { name: 'Información del firmante' });
  expect(within(dialog).getByText('Luis Sosa')).toBeVisible();
  expect(within(dialog).getByText('serie-456')).toBeVisible();
  expect(within(dialog).queryByText('serie-123')).not.toBeInTheDocument();
});

it('abrevia la firma biométrica sin ofrecer mostrarla completa', async () => {
  const user = userEvent.setup();
  const signature = 'a'.repeat(120);
  mockEvidence.mockReturnValue({ data: { ...evidence, signers: [{ ...evidence.signers[0], signatureType: SignatureType.BIOMETRIC, electronicSignature: signature }] }, isLoading: false, isError: false });
  render(<CompletedDocumentView document={document} file={file} />);
  await user.click(screen.getByRole('button', { name: 'Detalles de Ana Cepeda' }));
  const dialog = screen.getByRole('dialog', { name: 'Información del firmante' });
  expect(within(dialog).getByText(`${'a'.repeat(80)}…`)).toBeInTheDocument();
  expect(within(dialog).queryByRole('button', { name: 'Mostrar completa' })).not.toBeInTheDocument();
  expect(within(dialog).queryByText(signature)).not.toBeInTheDocument();
});

it('muestra completa la firma electrónica FIEL', async () => {
  const user = userEvent.setup();
  const signature = 'b'.repeat(120);
  mockEvidence.mockReturnValue({ data: { ...evidence, signers: [{ ...evidence.signers[0], electronicSignature: signature }] }, isLoading: false, isError: false });
  render(<CompletedDocumentView document={document} file={file} />);
  await user.click(screen.getByRole('button', { name: 'Detalles de Ana Cepeda' }));
  expect(within(screen.getByRole('dialog', { name: 'Información del firmante' })).getByText(signature)).toBeInTheDocument();
});

it('distingue la constancia pendiente y permite consultar si ya está disponible', async () => {
  const user = userEvent.setup();
  const refetch = jest.fn();
  mockEvidence.mockReturnValue({ data: { ...evidence, sealingPending: true, conservationRecord: null, sealEvidence: { integrityFileBase64: null, timestampFileBase64: null } }, isLoading: false, isError: false, refetch });
  render(<CompletedDocumentView document={document} file={file} />);
  expect(screen.queryByText('La constancia de conservación está pendiente de emitirse.')).not.toBeInTheDocument();
  expect(screen.queryByText('Constancia NOM-151 disponible.')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Actualizar constancia' }));
  expect(refetch).toHaveBeenCalledTimes(1);
});

it('en un documento completado sin constancia muestra el mensaje y oculta las descargas', () => {
  mockEvidence.mockReturnValue({ data: { ...evidence, conservationRecord: null }, isLoading: false, isError: false });
  render(<CompletedDocumentView document={document} file={file} />);
  expect(screen.getByText('Aún no se ha generado la constancia. Estará disponible cuando se completen todas las firmas.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Descargar XML de auditoría' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Más archivos' })).not.toBeInTheDocument();
});

it('no muestra evidencia como disponible si la respuesta pública aún no está completada', () => {
  mockEvidence.mockReturnValue({ data: { ...evidence, isCompleted: false }, isLoading: false, isError: false, refetch: jest.fn() });
  render(<CompletedDocumentView document={document} file={file} />);
  expect(screen.getByRole('button', { name: 'Actualizar información' })).toBeInTheDocument();
  expect(screen.queryByText('Constancia NOM-151 disponible.')).not.toBeInTheDocument();
  expect(screen.getByText('Vista del PDF')).toBeInTheDocument();
});

it('conserva el documento y permite reintentar si falla la consulta del expediente', async () => {
  const user = userEvent.setup();
  const refetch = jest.fn();
  mockEvidence.mockReturnValue({ data: undefined, isLoading: false, isError: true, refetch });
  render(<CompletedDocumentView document={document} file={file} />);
  expect(screen.getByText('Vista del PDF')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(refetch).toHaveBeenCalledTimes(1);
});
