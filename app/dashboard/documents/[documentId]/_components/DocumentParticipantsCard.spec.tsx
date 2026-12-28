import { renderWithProviders, screen, within } from '@/test-utils';
import DocumentParticipantsCard from './DocumentParticipantsCard';
import type { DocumentParticipant } from '../_requests';
import { ParticipantRole, ParticipantStatus } from '@/lib/enums/document';

function buildParticipant(
  overrides: Partial<DocumentParticipant> = {},
): DocumentParticipant {
  return {
    id: 'part-1',
    userId: null,
    email: 'persona@correo.com',
    name: 'Persona Uno',
    role: ParticipantRole.Signer,
    status: ParticipantStatus.Pending,
    cancellationReason: null,
    ...overrides,
  };
}

/** Fila del participante con ese nombre: su estatus y su rol viven dentro de ella. */
function participantRow(name: string): HTMLElement {
  return screen
    .getByText(name)
    .closest('[data-slot="participant"]') as HTMLElement;
}

/**
 * Historia "Actualizar estado de testigo a 'Notificado' al consultar el documento": la tarjeta
 * pinta el estatus que manda el backend, sin deducirlo.
 */
describe('DocumentParticipantsCard', () => {
  it('muestra el conteo, el rol y el estado en la tarjeta', () => {
    renderWithProviders(<DocumentParticipantsCard participants={[buildParticipant()]} />);
    expect(screen.queryByRole('heading', { name: /participantes/i })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Firmantes (1)' })).toBeInTheDocument();
    expect(participantRow('Persona Uno')).toHaveTextContent('persona@correo.com');
    expect(participantRow('Persona Uno').querySelector('[aria-hidden="true"]')).toHaveTextContent('PU');
    expect(within(participantRow('Persona Uno')).getByText('Pendiente')).toBeInTheDocument();
  });
  it('muestra el RFC registrado del firmante cuando el backend lo manda', () => {
    renderWithProviders(
      <DocumentParticipantsCard
        participants={[
          buildParticipant({ name: 'Firmante Uno', taxId: 'PEAJ800101ABC' }),
        ]}
      />,
    );

    expect(participantRow('Firmante Uno')).toHaveTextContent(
      'RFC: PEAJ800101ABC',
    );
  });

  it('no muestra RFC cuando el firmante no lo tiene', () => {
    renderWithProviders(
      <DocumentParticipantsCard
        participants={[buildParticipant({ name: 'Firmante Uno', taxId: null })]}
      />,
    );

    expect(participantRow('Firmante Uno')).not.toHaveTextContent('RFC');
  });

  it('muestra "Pendiente" para un testigo que todavía no fue notificado', () => {
    renderWithProviders(
      <DocumentParticipantsCard
        participants={[
          buildParticipant({
            name: 'Testigo Uno',
            role: ParticipantRole.Witness,
            status: ParticipantStatus.Pending,
          }),
        ]}
      />,
    );

    const row = participantRow('Testigo Uno');
    expect(within(row).getByText('Pendiente')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Testigos (1)' })).toBeInTheDocument();
  });

  it('muestra "Notificado" para un testigo al que ya se le envió el aviso', () => {
    renderWithProviders(
      <DocumentParticipantsCard
        participants={[
          buildParticipant({
            name: 'Testigo Uno',
            role: ParticipantRole.Witness,
            status: ParticipantStatus.Notified,
          }),
        ]}
      />,
    );

    const row = participantRow('Testigo Uno');
    expect(within(row).getByText('Notificado')).toBeInTheDocument();
    expect(within(row).queryByText('Pendiente')).not.toBeInTheDocument();
  });

  it('agrupa primero firmantes, luego testigos y conserva revisores', () => {
    renderWithProviders(<DocumentParticipantsCard participants={[
      buildParticipant({ id: 'w', name: 'Ana María López', email: 'ana@example.com', role: ParticipantRole.Witness }),
      buildParticipant({ id: 'r', name: 'Revisor Uno', role: ParticipantRole.Reviewer }),
      buildParticipant({ id: 's', name: 'Isaay Sosa', email: 'isaay@example.com', role: ParticipantRole.Signer }),
    ]} />);
    const groups = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
    expect(groups).toEqual(['Firmantes (1)', 'Testigos (1)', 'Aprobadores (1)']);
    expect(participantRow('Ana María López')).toHaveTextContent('ana@example.com');
    expect(participantRow('Ana María López').querySelector('[aria-hidden="true"]')).toHaveTextContent('AL');
    expect(participantRow('Isaay Sosa').querySelector('[aria-hidden="true"]')).toHaveTextContent('IS');
  });

  it('no cambia el estatus de firmantes ni aprobadores junto al testigo notificado', () => {
    renderWithProviders(
      <DocumentParticipantsCard
        participants={[
          buildParticipant({
            id: 'signer-1',
            name: 'Firmante Uno',
            role: ParticipantRole.Signer,
            status: ParticipantStatus.Pending,
          }),
          buildParticipant({
            id: 'reviewer-1',
            name: 'Aprobador Uno',
            role: ParticipantRole.Reviewer,
            status: ParticipantStatus.Approved,
          }),
          buildParticipant({
            id: 'witness-1',
            name: 'Testigo Uno',
            role: ParticipantRole.Witness,
            status: ParticipantStatus.Notified,
          }),
        ]}
      />,
    );

    expect(
      within(participantRow('Firmante Uno')).getByText('Pendiente'),
    ).toBeInTheDocument();
    expect(
      within(participantRow('Aprobador Uno')).getByText('Aprobado'),
    ).toBeInTheDocument();
    expect(
      within(participantRow('Testigo Uno')).getByText('Notificado'),
    ).toBeInTheDocument();
  });
});
