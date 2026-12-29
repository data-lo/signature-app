import { renderWithProviders, screen, within } from '@/test-utils';
import userEvent from '@testing-library/user-event';
import { DocumentStatus, ParticipantRole, ParticipantStatus, SignatureType } from '@/lib/enums/document';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { getDocumentsRequest } from '../../_requests';
import type { DocumentDetail } from '../_requests';
import PendingParticipantDocumentView from './PendingParticipantDocumentView';
import { copyTextToClipboard } from '@/lib/clipboard';

jest.mock('../../_requests', () => ({ getDocumentsRequest: jest.fn() }));
jest.mock('@/lib/clipboard', () => ({ copyTextToClipboard: jest.fn() }));
jest.mock('./DocumentPreviewPanel', () => function Preview() { return <div>PDF</div>; });
jest.mock('./DocumentApprovalActions', () => function Approval() { return <div>Aprobación</div>; });
jest.mock('../../_hooks/useDownloadDocument', () => ({ useDownloadDocument: () => ({ isPending: false, mutate: jest.fn() }) }));

it('muestra estado, creador, tipo de firma, páginas y fecha', async () => {
  useAuthStore.setState({ activeAccount: { id: 'account-1' } } as never);
  (getDocumentsRequest as jest.Mock).mockResolvedValue({ items: [{ id: 'doc-1', signatureType: SignatureType.Simple, createdAt: '2026-01-15T12:00:00Z' }] });
  const document = { id: 'doc-1', fileName: 'contrato.pdf', creator: 'Ana', creatorEmail: 'ana@example.com', totalPages: 2, status: DocumentStatus.PendingApproval, myRole: ParticipantRole.Reviewer, myStatus: ParticipantStatus.Pending, participants: [] } as unknown as DocumentDetail;
  renderWithProviders(<PendingParticipantDocumentView document={document} file={{ url: null, isLoading: false, isError: false, isRetrying: false, onRetry: jest.fn() }} />);
  expect(screen.queryByText('Por aprobar')).not.toBeInTheDocument();
  expect(screen.getByText('2 páginas')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Información del documento' })).not.toBeInTheDocument();
  expect(screen.queryByText('(ana@example.com)')).not.toBeInTheDocument();
  expect(await screen.findByText('Firma simple')).toBeInTheDocument();
  const created = new Date('2026-01-15T12:00:00Z');
  const date = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).format(created);
  const time = new Intl.DateTimeFormat('es-MX', { hour: 'numeric', minute: '2-digit' }).format(created);
  expect(screen.getByText(`${date} · ${time}`)).toBeInTheDocument();
  expect(screen.queryByText('Tipo de firma no disponible')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Más información' })).not.toBeInTheDocument();
});

it('abre el modal de compartir y muestra el visor antes de los participantes', async () => {
  const user = userEvent.setup();
  const document = { id: 'doc-1', fileName: 'contrato.pdf', creator: 'Ana', hash: 'hash-disponible', totalPages: 1, status: DocumentStatus.PendingApproval, myRole: ParticipantRole.Reviewer, myStatus: ParticipantStatus.Pending, participants: [] } as unknown as DocumentDetail;
  renderWithProviders(<PendingParticipantDocumentView document={document} file={{ url: 'https://example.test/doc.pdf', isLoading: false, isError: false, isRetrying: false, onRetry: jest.fn() }} />);
  expect(screen.getByText('PDF').compareDocumentPosition(screen.getByRole('complementary')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.queryByText('La evidencia de firma estará disponible al finalizar el proceso.')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Copiar hash' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Compartir' }));
  const dialog = screen.getByRole('dialog', { name: 'Compartir documento' });
  expect(within(dialog).getByDisplayValue(/\/public\/documents\/doc-1$/)).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: /copiar enlace/i })).toBeInTheDocument();
});

it('muestra el ID abreviado y copia el valor completo', async () => {
  const user = userEvent.setup();
  const id = '601bb7f0-b3f0-4eb6-b280-832123456789';
  (copyTextToClipboard as jest.Mock).mockResolvedValue(true);
  const document = { id, fileName: 'contrato.pdf', creator: 'Ana', totalPages: 1, status: DocumentStatus.PendingApproval, myRole: ParticipantRole.Reviewer, myStatus: ParticipantStatus.Pending, participants: [] } as unknown as DocumentDetail;
  renderWithProviders(<PendingParticipantDocumentView document={document} file={{ url: null, isLoading: false, isError: false, isRetrying: false, onRetry: jest.fn() }} />);
  expect(screen.getByText('601bb7f0…')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Copiar ID' }));
  expect(copyTextToClipboard).toHaveBeenCalledWith(id);
});
