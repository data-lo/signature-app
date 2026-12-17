import { translate } from '@/lib/i18n/global-translator';
import { render, screen } from '@/test-utils';
import { DocumentParticipation, DocumentStatus } from '@/lib/enums/document';
import DocumentStatusBadge, {
  resolveDocumentStatusBadge,
} from './DocumentStatusBadge';
import { DOCUMENT_STATUS_LABELS } from '../_config/filters';

describe('resolveDocumentStatusBadge', () => {
  /**
   * La única etiqueta que mira la participación: la firma pendiente del usuario se distingue de
   * la de otros, porque la columna "Participación" está oculta por omisión.
   */
  it('en espera de firmas distingue si la que falta es la del usuario', () => {
    expect(
      resolveDocumentStatusBadge(
        DocumentStatus.PendingSignature,
        DocumentParticipation.RequiresMySignature,
      ),
    ).toEqual({ label: 'Por firmar', tone: 'action', icon: 'sign' });
    expect(
      resolveDocumentStatusBadge(
        DocumentStatus.PendingSignature,
        DocumentParticipation.CreatedByMe,
      ),
    ).toEqual({ label: 'Pendiente de firma', tone: 'waiting', icon: 'process' });
  });

  /** Sin participación (respuesta antigua) nunca se le atribuye una firma pendiente. */
  it('sin participación no afirma que falte la firma del usuario', () => {
    expect(
      resolveDocumentStatusBadge(DocumentStatus.PendingSignature).label,
    ).toBe('Pendiente de firma');
  });

  /** Fuera de `PendingSignature` la participación no cambia la etiqueta. */
  it('la participación no cambia la etiqueta de los demás estados', () => {
    expect(
      resolveDocumentStatusBadge(
        DocumentStatus.CertificationPending,
        DocumentParticipation.RequiresMySignature,
      ).label,
    ).toBe('Certificación en proceso');
  });

  it.each([
    [DocumentStatus.Created, 'Creado', 'neutral'],
    [DocumentStatus.PendingApproval, 'Pendiente de aprobación', 'waiting'],
    [DocumentStatus.PendingSignature, 'Pendiente de firma', 'waiting'],
    [DocumentStatus.CertificationPending, 'Certificación en proceso', 'action'],
    [
      DocumentStatus.CertificationFailed,
      'Observación en certificado',
      'danger',
    ],
    [DocumentStatus.Completed, 'Completado', 'success'],
    [DocumentStatus.Rejected, 'Rechazado', 'danger'],
    [DocumentStatus.Expired, 'Expirado', 'neutral'],
    [DocumentStatus.CancellationPending, 'Cancelación pendiente', 'action'],
    [DocumentStatus.Cancelled, 'Cancelado', 'neutral'],
  ])('%s se rotula "%s" con tono %s', (status, label, tone) => {
    expect(resolveDocumentStatusBadge(status)).toMatchObject({ label, tone });
  });

  /** Sin la excepción de arriba, la bandeja dice lo mismo que el filtro y el detalle. */
  it('usa las etiquetas de DOCUMENT_STATUS_LABELS para todos los estados', () => {
    for (const status of Object.values(DocumentStatus)) {
      expect(resolveDocumentStatusBadge(status).label).toBe(
        translate(DOCUMENT_STATUS_LABELS[status]),
      );
    }
  });

  it.each([
    [DocumentStatus.Created, 'draft'],
    [DocumentStatus.PendingApproval, 'approval'],
    [DocumentStatus.CertificationPending, 'process'],
    [DocumentStatus.CertificationFailed, 'attention'],
    [DocumentStatus.Completed, 'check'],
    [DocumentStatus.Rejected, 'rejected'],
    [DocumentStatus.Expired, 'expired'],
    [DocumentStatus.CancellationPending, 'cancellation'],
    [DocumentStatus.Cancelled, 'cancelled'],
  ])('%s usa el icono %s', (status, icon) => {
    expect(resolveDocumentStatusBadge(status).icon).toBe(icon);
  });

  /** Cada etiqueta tiene texto propio: el significado no depende del color. */
  it('ningún par de estados con distinto significado comparte texto', () => {
    const labels = Object.values(DocumentStatus).map(
      (status) => resolveDocumentStatusBadge(status).label,
    );
    expect(new Set(labels).size).toBe(labels.length);
  });

  /** Un estado que la app todavía no conoce no rompe la fila. */
  it('pinta un estado desconocido como borrador', () => {
    expect(
      resolveDocumentStatusBadge('SIGNED' as DocumentStatus),
    ).toMatchObject({ label: 'Creado', tone: 'neutral' });
  });
});

describe('DocumentStatusBadge', () => {
  it('muestra el texto y oculta el ícono a los lectores de pantalla', () => {
    render(<DocumentStatusBadge status={DocumentStatus.Completed} />);

    const badge = screen
      .getByText('Completado')
      .closest('[data-slot="document-status-badge"]');
    expect(badge).toHaveAttribute('data-tone', 'success');
    expect(badge?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
