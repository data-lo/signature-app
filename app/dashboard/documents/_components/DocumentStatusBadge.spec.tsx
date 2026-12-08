import { render, screen } from '@/test-utils';
import { DocumentParticipation, DocumentStatus } from '@/lib/enums/document';
import DocumentStatusBadge, {
  resolveDocumentStatusBadge,
} from './DocumentStatusBadge';

describe('resolveDocumentStatusBadge', () => {
  /**
   * La misma espera de firmas se dice distinto según a quién le falte firmar: es la distinción
   * que separa la pestaña "Pendientes de mi firma" del resto.
   */
  it('en espera de firmas distingue si la que falta es la del usuario', () => {
    expect(
      resolveDocumentStatusBadge(
        DocumentStatus.PendingSignature,
        DocumentParticipation.RequiresMySignature,
      ),
    ).toEqual({ label: 'Pendiente de tu firma', tone: 'action', icon: 'dot' });
    expect(
      resolveDocumentStatusBadge(
        DocumentStatus.PendingSignature,
        DocumentParticipation.CreatedByMe,
      ),
    ).toEqual({ label: 'En espera de otros', tone: 'waiting', icon: 'dot' });
  });

  /** Sin participación (respuesta antigua) nunca se le atribuye una firma pendiente. */
  it('sin participación no afirma que falte la firma del usuario', () => {
    expect(
      resolveDocumentStatusBadge(DocumentStatus.PendingSignature).label,
    ).toBe('En espera de otros');
  });

  it.each([
    [DocumentStatus.Created, 'Borrador'],
    [DocumentStatus.PendingApproval, 'En espera de aprobación'],
    [DocumentStatus.Signed, 'Completado'],
    [DocumentStatus.Rejected, 'Rechazado'],
    [DocumentStatus.Expired, 'Expirado'],
    [DocumentStatus.CancellationPending, 'Cancelación pendiente'],
    [DocumentStatus.Cancelled, 'Cancelado'],
  ])('%s se rotula "%s"', (status, label) => {
    expect(resolveDocumentStatusBadge(status).label).toBe(label);
  });

  /** Cada etiqueta tiene texto propio: el significado no depende del color. */
  it('ningún par de estados con distinto significado comparte texto', () => {
    const labels = Object.values(DocumentStatus).map(
      (status) => resolveDocumentStatusBadge(status).label,
    );
    expect(new Set(labels).size).toBe(labels.length);
  });
});

describe('DocumentStatusBadge', () => {
  it('muestra el texto y oculta el ícono a los lectores de pantalla', () => {
    render(<DocumentStatusBadge status={DocumentStatus.Signed} />);

    const badge = screen
      .getByText('Completado')
      .closest('[data-slot="document-status-badge"]');
    expect(badge).toHaveAttribute('data-tone', 'success');
    expect(badge?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
