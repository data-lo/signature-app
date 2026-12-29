import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor } from '@/test-utils';
import JoinView from './JoinView';
import { useInvitationPreview } from '../_hooks/useInvitationPreview';
import { useAcceptInvitation } from '../_hooks/useAcceptInvitation';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';
import { getAccountsCatalogRequest } from '@/lib/api/accounts';
import { switchActiveAccountAction } from '@/app/server-actions/accounts/switch-active-account.server-action';

jest.mock('../_hooks/useInvitationPreview');
jest.mock('../_hooks/useAcceptInvitation');
jest.mock('@/lib/hooks/useCurrentUser');
jest.mock('@/lib/api/accounts');
jest.mock('@/app/server-actions/accounts/switch-active-account.server-action');
const push = jest.fn();
const refresh = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));

const invitation = { organizationId: 'org-1', organizationName: 'Acme Corp', email: 'ana@example.com', status: 'PENDING' };
const mutate = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  jest.mocked(useInvitationPreview).mockReturnValue({ data: invitation, isLoading: false, isError: false } as ReturnType<typeof useInvitationPreview>);
  jest.mocked(useCurrentUser).mockReturnValue({ data: { email: 'personal@example.com', taxId: 'GOMA900101ABC' }, isLoading: false, isError: false } as ReturnType<typeof useCurrentUser>);
  jest.mocked(useAcceptInvitation).mockReturnValue({ mutate, isPending: false } as unknown as ReturnType<typeof useAcceptInvitation>);
});

it('muestra la organización y la cuenta antes de aceptar', () => {
  renderWithProviders(<JoinView token="invite-1" />);
  expect(screen.getByRole('heading', { name: 'Unirte a Acme Corp' })).toBeInTheDocument();
  expect(screen.getByText('Invitación enviada a · ana@example.com')).toBeInTheDocument();
  expect(screen.getByLabelText('RFC')).toHaveValue('GOMA900101ABC');
  expect(screen.getByLabelText('RFC')).toHaveAttribute('readonly');
  expect(screen.getByLabelText('RFC')).toHaveAccessibleDescription('12 caracteres (persona moral) o 13 (persona física)');
  expect(screen.getByRole('button', { name: 'Ir a mi panel' })).toHaveAttribute('data-variant', 'ghost');
  expect(screen.getByRole('button', { name: 'Unirse' })).toBeInTheDocument();
  expect(mutate).not.toHaveBeenCalled();
});

it('acepta solamente al confirmar y usa el RFC de la cuenta autenticada', async () => {
  const user = userEvent.setup();
  mutate.mockImplementation((_args, options) => options.onSuccess());
  jest.mocked(getAccountsCatalogRequest).mockResolvedValue([{ id: 'account-1', organizationId: 'org-1' }] as Awaited<ReturnType<typeof getAccountsCatalogRequest>>);
  jest.mocked(switchActiveAccountAction).mockResolvedValue({ ok: true } as Awaited<ReturnType<typeof switchActiveAccountAction>>);
  renderWithProviders(<JoinView token="invite-1" />);
  await user.click(screen.getByRole('button', { name: 'Unirse' }));
  expect(mutate).toHaveBeenCalledWith({ token: 'invite-1', taxId: 'GOMA900101ABC' }, expect.any(Object));
  await waitFor(() => expect(switchActiveAccountAction).toHaveBeenCalledWith('account-1'));
  await waitFor(() => expect(push).toHaveBeenCalledWith('/dashboard/documents'));
});

it('permite ir al panel sin aceptar', async () => {
  const user = userEvent.setup();
  renderWithProviders(<JoinView token="invite-1" />);
  await user.click(screen.getByRole('button', { name: 'Ir a mi panel' }));
  expect(mutate).not.toHaveBeenCalled();
  expect(push).toHaveBeenCalledWith('/dashboard/documents');
});

it('no permite aceptar si la cuenta no tiene RFC', () => {
  jest.mocked(useCurrentUser).mockReturnValue({ data: { email: 'ana@example.com', taxId: null }, isLoading: false, isError: false } as ReturnType<typeof useCurrentUser>);
  renderWithProviders(<JoinView token="invite-1" />);
  expect(screen.getByText(/no tiene un RFC/i)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Unirse' })).not.toBeInTheDocument();
});

it.each(['EXPIRED', 'ACCEPTED'] as const)('informa cuando la invitación está %s', (status) => {
  jest.mocked(useInvitationPreview).mockReturnValue({ data: { ...invitation, status }, isLoading: false, isError: false } as ReturnType<typeof useInvitationPreview>);
  renderWithProviders(<JoinView token="invite-1" />);
  expect(screen.queryByRole('button', { name: 'Unirse' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Ir a mi panel' })).toBeInTheDocument();
});
