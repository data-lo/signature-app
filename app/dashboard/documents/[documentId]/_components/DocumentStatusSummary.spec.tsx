import { render, screen } from '@testing-library/react';
import { DocumentStatus } from '@/lib/enums/document';
import DocumentStatusSummary, {
  certificationNotice,
} from './DocumentStatusSummary';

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
  it('no muestra el resumen del documento ni de la participación', () => {
    render(
      <DocumentStatusSummary
        document={{ status: DocumentStatus.PendingSignature }}
      />,
    );

    expect(screen.queryByText('Documento:')).not.toBeInTheDocument();
    expect(screen.queryByText('Tu participación:')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('con la certificación en proceso sigue diciendo que todas las partes firmaron', () => {
    render(
      <DocumentStatusSummary
        document={{
          status: DocumentStatus.CertificationPending,
        }}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(
      'Todas las partes han completado su firma. El documento se encuentra en proceso de certificación y no requiere acciones adicionales.',
    );
    expect(screen.getByRole('status').querySelector('.lucide-info')).toBeInTheDocument();
  });

  it('muestra el aviso y el icono cuando la certificación falla', () => {
    render(
      <DocumentStatusSummary document={{ status: DocumentStatus.CertificationFailed }} />,
    );

    const notice = screen.getByRole('status');
    expect(notice).toHaveTextContent('Todas las partes han firmado, pero hubo una pausa en la certificación. El documento firmado sigue disponible y nuestro equipo ya está revisando el caso.');
    expect(notice.querySelector('.lucide-triangle-alert')).toBeInTheDocument();
  });
});
