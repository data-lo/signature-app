import { render, screen } from '@testing-library/react';
import {
  DocumentStatus,
  ParticipantRole,
  ParticipantStatus,
} from '@/lib/enums/document';
import DocumentStatusSummary, {
  certificationNotice,
  documentParticipationLabel,
} from './DocumentStatusSummary';

const signer = {
  status: DocumentStatus.PendingSignature,
  myRole: ParticipantRole.Signer,
  myStatus: ParticipantStatus.Pending,
  canSign: false,
};

describe('documentParticipationLabel', () => {
  it.each([
    ['ya firmó', { myStatus: ParticipantStatus.Signed }, 'Ya firmaste'],
    ['le toca', { canSign: true }, 'Requiere tu firma'],
    ['no es su turno', {}, 'Aún no es tu turno'],
    [
      'aprobador con el documento en aprobación',
      {
        myRole: ParticipantRole.Reviewer,
        status: DocumentStatus.PendingApproval,
      },
      'Requiere tu aprobación',
    ],
    [
      'aprobador que ya aprobó',
      { myRole: ParticipantRole.Reviewer, myStatus: ParticipantStatus.Approved },
      'Ya aprobaste',
    ],
    ['rechazó', { myStatus: ParticipantStatus.Rejected }, 'Rechazaste el documento'],
  ])('%s', (_case, overrides, expected) => {
    expect(documentParticipationLabel({ ...signer, ...overrides })).toBe(
      expected,
    );
  });

  it('sin participación no muestra nada', () => {
    expect(
      documentParticipationLabel({ ...signer, myRole: null, myStatus: null }),
    ).toBeNull();
  });
});

describe('certificationNotice', () => {
  it('sólo aplica a los documentos firmados por todos', () => {
    expect(certificationNotice(DocumentStatus.PendingSignature)).toBeNull();
    expect(certificationNotice(DocumentStatus.Completed)?.tone).toBe('success');
    expect(certificationNotice(DocumentStatus.CertificationPending)?.tone).toBe(
      'info',
    );
    expect(certificationNotice(DocumentStatus.CertificationFailed)?.tone).toBe(
      'warning',
    );
  });
});

describe('DocumentStatusSummary', () => {
  /** El ejemplo de la historia: el documento sigue pendiente, pero quien mira ya firmó. */
  it('muestra por separado el estado del documento y la participación', () => {
    render(
      <DocumentStatusSummary
        document={{ ...signer, myStatus: ParticipantStatus.Signed }}
      />,
    );

    expect(screen.getByText('Documento:').nextSibling).toHaveTextContent(
      'Pendiente de firma',
    );
    expect(screen.getByText('Tu participación:').nextSibling).toHaveTextContent(
      'Ya firmaste',
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('con la certificación en proceso sigue diciendo que todas las partes firmaron', () => {
    render(
      <DocumentStatusSummary
        document={{
          ...signer,
          status: DocumentStatus.CertificationPending,
          myStatus: ParticipantStatus.Signed,
        }}
      />,
    );

    expect(screen.getByText('Certificación en proceso')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Todas las partes han completado su firma. El documento se encuentra en proceso de certificación y no requiere acciones adicionales.',
    );
    expect(screen.getByRole('status').querySelector('.lucide-info')).toBeInTheDocument();
  });

  it('muestra el aviso y el icono cuando la certificación falla', () => {
    render(
      <DocumentStatusSummary document={{ ...signer, status: DocumentStatus.CertificationFailed }} />,
    );

    const notice = screen.getByRole('status');
    expect(notice).toHaveTextContent('Todas las partes han firmado, pero hubo una pausa en la certificación. El documento firmado sigue disponible y nuestro equipo ya está revisando el caso.');
    expect(notice.querySelector('.lucide-triangle-alert')).toBeInTheDocument();
  });
});
