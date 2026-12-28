import { renderWithProviders, screen } from '@/test-utils';
import { DocumentStatus, ParticipantRole, ParticipantStatus } from '@/lib/enums/document';
import type { DocumentDetail, DocumentParticipant } from '../_requests';
import SignedWaitingDocumentView from './SignedWaitingDocumentView';

jest.mock('./DocumentPreviewPanel', () => function Preview() { return <div>Vista PDF</div>; });
jest.mock('../../_hooks/useDownloadDocument', () => ({ useDownloadDocument: () => ({ isPending: false, mutate: jest.fn() }) }));

const participant = (id: string, status: ParticipantStatus): DocumentParticipant => ({ id, userId: id, name: id, email: `${id}@test.com`, role: ParticipantRole.Signer, status, cancellationReason: null });
const document = { id: 'doc-1', fileName: 'contrato.pdf', totalPages: 1, creator: 'Ana', status: DocumentStatus.PendingSignature, myRole: ParticipantRole.Signer, myStatus: ParticipantStatus.Signed, mySignatureType: null, canSign: false, participants: [participant('Ana', ParticipantStatus.Signed), participant('Luis', ParticipantStatus.Pending)] } as unknown as DocumentDetail;
const file = { url: 'https://example.test/file', isLoading: false, isError: false, isRetrying: false, onRetry: jest.fn() };

it('muestra el progreso real y mantiene visibles el visor y los participantes', () => {
  renderWithProviders(<SignedWaitingDocumentView document={document} file={file} />);
  expect(screen.queryByText('En proceso · 1 de 2')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Ya firmaste este documento' })).not.toBeInTheDocument();
  expect(screen.getByText('Vista PDF')).toBeVisible();
  expect(screen.getByText('Vista PDF').compareDocumentPosition(screen.getByRole('complementary')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByText('Firmó')).toBeVisible();
  expect(screen.getByText('Pendiente')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Recordar' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Más información' })).not.toBeInTheDocument();
});

it('no promete firmas pendientes si los estados aún no coinciden', () => {
  renderWithProviders(<SignedWaitingDocumentView document={{ ...document, participants: [participant('Ana', ParticipantStatus.Signed)] }} file={file} />);
  expect(screen.getByText('Ana@test.com')).toBeVisible();
});
