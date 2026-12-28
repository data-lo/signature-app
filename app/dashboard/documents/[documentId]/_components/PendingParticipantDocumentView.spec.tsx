import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test-utils';
import { DocumentStatus, ParticipantRole, ParticipantStatus, SignatureType } from '@/lib/enums/document';
import { useAuthStore } from '@/lib/store/useAuthStore';
import { getDocumentsRequest } from '../../_requests';
import type { DocumentDetail } from '../_requests';
import PendingParticipantDocumentView from './PendingParticipantDocumentView';

jest.mock('../../_requests', () => ({ getDocumentsRequest: jest.fn() }));
jest.mock('./DocumentPreviewPanel', () => function Preview() { return <div>PDF</div>; });
jest.mock('./DocumentApprovalActions', () => function Approval() { return <div>Aprobación</div>; });
jest.mock('../../_hooks/useDownloadDocument', () => ({ useDownloadDocument: () => ({ isPending: false, mutate: jest.fn() }) }));

it('obtiene el tipo y la fecha del documento por su ID', async () => {
  useAuthStore.setState({ activeAccount: { id: 'account-1' } } as never);
  (getDocumentsRequest as jest.Mock).mockResolvedValue({ items: [{ id: 'doc-1', signatureType: SignatureType.Fiel, createdAt: '2026-01-15T12:00:00Z' }] });
  const document = { id: 'doc-1', fileName: 'contrato.pdf', creator: 'Ana', totalPages: 2, status: DocumentStatus.PendingApproval, myRole: ParticipantRole.Reviewer, myStatus: ParticipantStatus.Pending, participants: [] } as unknown as DocumentDetail;
  renderWithProviders(<PendingParticipantDocumentView document={document} file={{ url: null, isLoading: false, isError: false, isRetrying: false, onRetry: jest.fn() }} shareAction={null} />);
  expect(await screen.findByText('FIEL')).toBeInTheDocument();
  expect(getDocumentsRequest).toHaveBeenCalledWith({ id: 'doc-1', page: 1, limit: 1 });
  await userEvent.setup().click(screen.getByRole('button', { name: 'Más información' }));
  expect(screen.getByText('Creado')).toBeInTheDocument();
  expect(screen.getByText(new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date('2026-01-15T12:00:00Z')))).toBeVisible();
});
